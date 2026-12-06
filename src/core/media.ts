// Media pipeline: hash → capture metadata (time + GPS) → upload original → frames (photo: resized copy, video: ffmpeg 1 fps) → rows.
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import ffmpegPath from "ffmpeg-static";
import exifr from "exifr";
import { BUCKET, db, must } from "./supabase";
import { newId } from "./ids";
import type { Evidence, LiveFix, UploadKind } from "./types";

const run = promisify(execFile);

export const MAX_FRAMES = 8;
export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_FILES_PER_REPORT = 10;
const FRAME_WIDTH = 768;

// ---------- row mapping ----------
type EvidenceRow = {
  id: string;
  report_id: string;
  kind: Evidence["kind"];
  storage_path: string;
  sha256: string;
  size_kb: number | null;
  mime: string | null;
  captured_at: string | null;
  gps_lat: number | null;
  gps_lng: number | null;
  capture_source: Evidence["captureSource"] | null;
  received_at: string;
  frame_index: number | null;
  parent_id: string | null;
};

export function toEvidence(r: EvidenceRow): Evidence {
  return {
    id: r.id,
    reportId: r.report_id,
    kind: r.kind,
    storagePath: r.storage_path,
    sha256: r.sha256,
    sizeKb: r.size_kb ?? 0,
    mime: r.mime ?? "application/octet-stream",
    capturedAt: r.captured_at ?? undefined,
    gpsLat: r.gps_lat ?? undefined,
    gpsLng: r.gps_lng ?? undefined,
    captureSource: r.capture_source ?? undefined,
    receivedAt: r.received_at,
    frameIndex: r.frame_index ?? undefined,
    parentId: r.parent_id ?? undefined,
  };
}

function toEvidenceRow(e: Evidence): EvidenceRow {
  return {
    id: e.id,
    report_id: e.reportId,
    kind: e.kind,
    storage_path: e.storagePath,
    sha256: e.sha256,
    size_kb: e.sizeKb,
    mime: e.mime,
    captured_at: e.capturedAt ?? null,
    gps_lat: e.gpsLat ?? null,
    gps_lng: e.gpsLng ?? null,
    capture_source: e.captureSource ?? null,
    received_at: e.receivedAt,
    frame_index: e.frameIndex ?? null,
    parent_id: e.parentId ?? null,
  };
}

// ---------- helpers ----------
export function sha256(buf: Buffer): string {
  return createHash("sha256").update(buf).digest("hex");
}

function safeName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-60) || "file";
}

async function upload(storagePath: string, buffer: Buffer, mime: string) {
  const { error } = await db().storage.from(BUCKET).upload(storagePath, buffer, {
    contentType: mime,
    upsert: false,
  });
  if (error) throw new Error(`upload ${storagePath}: ${error.message}`);
}

export interface CaptureMeta {
  capturedAt?: string;
  gpsLat?: number;
  gpsLng?: number;
  captureSource?: Evidence["captureSource"];
}

/**
 * Pick the capture time + place for a photo/video. Complete file metadata (time AND GPS) wins.
 * Otherwise, if the upload came with a live location fix (Telegram "share current location" just before,
 * or the web in-app camera), stamp it with that fix and OUR clock. Otherwise keep whatever the file had.
 */
export function captureFor(file: CaptureMeta, kind: UploadKind, nowIso: string, live?: LiveFix): CaptureMeta {
  if (kind === "voice") return {};
  const complete = !!file.capturedAt && file.gpsLat !== undefined && file.gpsLng !== undefined;
  if (complete) return { ...file, captureSource: "exif" };
  if (live && validCoords(live.lat, live.lng)) {
    return { capturedAt: nowIso, gpsLat: live.lat, gpsLng: live.lng, captureSource: live.source };
  }
  return file.capturedAt || file.gpsLat !== undefined ? { ...file, captureSource: "exif" } : file;
}

const validCoords = (lat: unknown, lng: unknown): lat is number =>
  typeof lat === "number" && typeof lng === "number" && isFinite(lat) && isFinite(lng) &&
  Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);

/** Capture time must be a real date: cameras with an unset clock write 1970 / 2000-01-01. */
const validTime = (d: Date) => !isNaN(d.getTime()) && d.getUTCFullYear() >= 2005;

/** Photo EXIF: DateTimeOriginal (or CreateDate) and GPS latitude/longitude. */
export async function readPhotoMeta(buffer: Buffer): Promise<CaptureMeta> {
  const meta: CaptureMeta = {};
  try {
    const exif = await exifr.parse(buffer, ["DateTimeOriginal", "CreateDate"]);
    const d: unknown = exif?.DateTimeOriginal ?? exif?.CreateDate;
    if (d instanceof Date && validTime(d)) meta.capturedAt = d.toISOString();
  } catch {
    /* no EXIF */
  }
  try {
    const gps = await exifr.gps(buffer);
    if (gps && validCoords(gps.latitude, gps.longitude)) {
      meta.gpsLat = gps.latitude;
      meta.gpsLng = gps.longitude;
    }
  } catch {
    /* no GPS */
  }
  return meta;
}

/**
 * Video container metadata as printed by `ffmpeg -i`: creation_time and an ISO 6709 location
 * (Android "location", iPhone "com.apple.quicktime.location.ISO6709"), e.g. "+03.3412+101.2501/".
 */
export function parseVideoMeta(ffmpegInfo: string): CaptureMeta {
  const meta: CaptureMeta = {};
  const t = ffmpegInfo.match(/creation_time\s*:\s*(\S+)/);
  if (t) {
    const d = new Date(t[1]);
    if (validTime(d)) meta.capturedAt = d.toISOString();
  }
  const loc = ffmpegInfo.match(/location(?:\.ISO6709)?(?:-[a-z]{3})?\s*:\s*([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)/);
  if (loc) {
    const lat = Number(loc[1]);
    const lng = Number(loc[2]);
    if (validCoords(lat, lng)) {
      meta.gpsLat = lat;
      meta.gpsLng = lng;
    }
  }
  return meta;
}

async function readVideoMeta(buffer: Buffer, ext: string): Promise<CaptureMeta> {
  const dir = await mkdtemp(path.join(tmpdir(), "pk-meta-"));
  try {
    const inFile = path.join(dir, "in" + ext);
    await writeFile(inFile, buffer);
    // With no output file ffmpeg prints the input's metadata to stderr and exits non-zero.
    const info = await run(ffmpeg(), ["-hide_banner", "-i", inFile]).then(
      (r) => r.stderr,
      (e: { stderr?: string }) => e.stderr ?? "",
    );
    return parseVideoMeta(info);
  } catch {
    return {};
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

function ffmpeg(): string {
  if (!ffmpegPath) throw new Error("ffmpeg-static binary not found (pnpm rebuild ffmpeg-static)");
  return ffmpegPath as unknown as string;
}

/** Resize any image to a 768 px JPEG. Falls back to the original buffer if ffmpeg can't decode it. */
export async function toFrameJpeg(buffer: Buffer, ext: string): Promise<Buffer> {
  const dir = await mkdtemp(path.join(tmpdir(), "pk-img-"));
  try {
    const inFile = path.join(dir, "in" + ext);
    const outFile = path.join(dir, "out.jpg");
    await writeFile(inFile, buffer);
    await run(ffmpeg(), ["-y", "-i", inFile, "-vf", `scale='min(${FRAME_WIDTH},iw)':-2`, "-q:v", "4", outFile]);
    return await readFile(outFile);
  } catch {
    return buffer;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Extract up to `max` frames at 1 fps, 768 px wide JPEG. */
export async function videoFrames(buffer: Buffer, ext: string, max: number): Promise<Buffer[]> {
  if (max <= 0) return [];
  const dir = await mkdtemp(path.join(tmpdir(), "pk-vid-"));
  try {
    const inFile = path.join(dir, "in" + ext);
    await writeFile(inFile, buffer);
    await run(ffmpeg(), [
      "-y", "-i", inFile,
      "-vf", `fps=1,scale='min(${FRAME_WIDTH},iw)':-2`,
      "-frames:v", String(max), "-q:v", "4",
      path.join(dir, "f%02d.jpg"),
    ]);
    const files = (await readdir(dir)).filter((f) => /^f\d+\.jpg$/.test(f)).sort();
    return Promise.all(files.map((f) => readFile(path.join(dir, f))));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Convert audio (e.g. Telegram OGG/Opus) to MP3 — use if the model rejects the original. */
export async function toMp3(buffer: Buffer, ext = ".ogg"): Promise<Buffer> {
  const dir = await mkdtemp(path.join(tmpdir(), "pk-aud-"));
  try {
    const inFile = path.join(dir, "in" + ext);
    const outFile = path.join(dir, "out.mp3");
    await writeFile(inFile, buffer);
    await run(ffmpeg(), ["-y", "-i", inFile, "-ac", "1", "-b:a", "64k", outFile]);
    return await readFile(outFile);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function nextFrameIndex(reportId: string): Promise<number> {
  const rows = must(
    await db()
      .from("evidence")
      .select("frame_index")
      .eq("report_id", reportId)
      .eq("kind", "frame")
      .order("frame_index", { ascending: false })
      .limit(1),
    "nextFrameIndex",
  ) as { frame_index: number | null }[];
  return (rows[0]?.frame_index ?? 0) + 1;
}

// ---------- public API (BUILD-SPEC §6) ----------

const UNIQUE_VIOLATION = "23505";

/**
 * Claim the next free frame number by inserting the row. The unique index
 * evidence_frame_uidx (report_id, frame_index) makes concurrent uploads safe: on a clash, retry.
 * Returns null when the report already has MAX_FRAMES frames.
 */
async function insertFrameRow(frame: Omit<Evidence, "frameIndex">): Promise<Evidence | null> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const idx = await nextFrameIndex(frame.reportId);
    if (idx > MAX_FRAMES) return null;
    const row: Evidence = { ...frame, frameIndex: idx };
    const { error } = await db().from("evidence").insert(toEvidenceRow(row));
    if (!error) return row;
    if (error.code !== UNIQUE_VIOLATION) throw new Error(`insert frame: ${error.message}`);
  }
  throw new Error("insert frame: too many concurrent uploads, try again");
}

/**
 * hash → exif → upload + insert original → (photo: resized frame) (video: ffmpeg 1 fps frames) → upload + insert each.
 * Frames are numbered 1..8 per report ("Frame N"); extra frames beyond 8 are dropped.
 */
export async function saveMedia(
  reportId: string,
  file: { buffer: Buffer; filename: string; mime: string },
  kind: UploadKind,
  live?: LiveFix,
): Promise<Evidence[]> {
  if (file.buffer.byteLength > MAX_FILE_BYTES) throw new Error("File too large (max 20 MB)");

  const now = new Date().toISOString();
  const ext = path.extname(file.filename) || (kind === "photo" ? ".jpg" : kind === "video" ? ".mp4" : ".ogg");
  const meta = captureFor(
    kind === "photo" ? await readPhotoMeta(file.buffer) : kind === "video" ? await readVideoMeta(file.buffer, ext) : {},
    kind,
    now,
    live,
  );
  const original: Evidence = {
    id: newId("ev_"),
    reportId,
    kind,
    storagePath: `${reportId}/${Date.now()}-${safeName(file.filename)}`,
    sha256: sha256(file.buffer),
    sizeKb: Math.ceil(file.buffer.byteLength / 1024),
    mime: file.mime,
    ...meta,
    receivedAt: now,
  };
  await upload(original.storagePath, file.buffer, file.mime);
  must(await db().from("evidence").insert(toEvidenceRow(original)), "insert evidence");
  const created: Evidence[] = [original];

  if (kind === "photo" || kind === "video") {
    const room = MAX_FRAMES - ((await nextFrameIndex(reportId)) - 1);
    const jpegs =
      room <= 0
        ? []
        : kind === "photo"
          ? [await toFrameJpeg(file.buffer, ext)]
          : await videoFrames(file.buffer, ext, room);
    for (const jpg of jpegs) {
      const id = newId("fr_");
      const frame = await insertFrameRow({
        id,
        reportId,
        kind: "frame",
        storagePath: `${reportId}/frames/${id}.jpg`,
        sha256: sha256(jpg),
        sizeKb: Math.ceil(jpg.byteLength / 1024),
        mime: "image/jpeg",
        capturedAt: original.capturedAt,
        receivedAt: now,
        parentId: original.id,
      });
      if (!frame) break;
      try {
        await upload(frame.storagePath, jpg, "image/jpeg");
      } catch (err) {
        await db().from("evidence").delete().eq("id", frame.id);
        throw err;
      }
      created.push(frame);
    }
  }
  return created;
}

export async function listEvidence(reportId: string): Promise<Evidence[]> {
  const rows = must(
    await db().from("evidence").select("*").eq("report_id", reportId).order("received_at"),
    "listEvidence",
  ) as EvidenceRow[];
  return rows.map(toEvidence);
}

/** kind=frame, ordered by frame index, max 8. */
export async function listFrames(reportId: string): Promise<Evidence[]> {
  const rows = must(
    await db()
      .from("evidence")
      .select("*")
      .eq("report_id", reportId)
      .eq("kind", "frame")
      .order("frame_index")
      .limit(MAX_FRAMES),
    "listFrames",
  ) as EvidenceRow[];
  return rows.map(toEvidence);
}

/**
 * Always reads the CURRENT bytes. storage.download() can return a cached copy after an object
 * changes (measured: stale after update()), which would let a tampered file pass verify.
 * A fresh signed URL + no-store bypasses that cache.
 */
export async function downloadEvidence(e: Evidence): Promise<Buffer> {
  const url = await signedUrl(e.storagePath, 60);
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`download ${e.storagePath}: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

export async function signedUrl(storagePath: string, expiresInSec = 3600): Promise<string> {
  const { data, error } = await db().storage.from(BUCKET).createSignedUrl(storagePath, expiresInSec);
  if (error || !data) throw new Error(`signedUrl ${storagePath}: ${error?.message}`);
  return data.signedUrl;
}

export async function withSignedUrls(evidence: Evidence[]): Promise<Evidence[]> {
  if (evidence.length === 0) return evidence;
  const { data, error } = await db()
    .storage.from(BUCKET)
    .createSignedUrls(evidence.map((e) => e.storagePath), 3600);
  if (error || !data) return evidence;
  return evidence.map((e, i) => ({ ...e, url: data[i]?.signedUrl ?? undefined }));
}
