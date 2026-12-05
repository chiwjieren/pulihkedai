// Media pipeline: hash → EXIF → upload original → frames (photo: resized copy, video: ffmpeg 1 fps) → rows.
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
import type { Evidence, UploadKind } from "./types";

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

async function readExifDate(buffer: Buffer): Promise<string | undefined> {
  try {
    const exif = await exifr.parse(buffer, ["DateTimeOriginal", "CreateDate"]);
    const d: unknown = exif?.DateTimeOriginal ?? exif?.CreateDate;
    return d instanceof Date && !isNaN(d.getTime()) ? d.toISOString() : undefined;
  } catch {
    return undefined;
  }
}

function ffmpeg(): string {
  if (!ffmpegPath) throw new Error("ffmpeg-static binary not found (pnpm rebuild ffmpeg-static)");
  return ffmpegPath as unknown as string;
}

/** Resize any image to a 768 px JPEG. Falls back to the original buffer if ffmpeg can't decode it. */
async function toFrameJpeg(buffer: Buffer, ext: string): Promise<Buffer> {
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
async function videoFrames(buffer: Buffer, ext: string, max: number): Promise<Buffer[]> {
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

/**
 * hash → exif → upload original → (photo: also a frame) (video: ffmpeg frames) → insert rows.
 * NOTE: frame numbering assumes uploads for one report are processed sequentially
 * (bot: debounce albums then await one by one; web: upload files one at a time).
 */
export async function saveMedia(
  reportId: string,
  file: { buffer: Buffer; filename: string; mime: string },
  kind: UploadKind,
): Promise<Evidence[]> {
  if (file.buffer.byteLength > MAX_FILE_BYTES) throw new Error("File too large (max 20 MB)");

  const now = new Date().toISOString();
  const ext = path.extname(file.filename) || (kind === "photo" ? ".jpg" : kind === "video" ? ".mp4" : ".ogg");
  const original: Evidence = {
    id: newId("ev_"),
    reportId,
    kind,
    storagePath: `${reportId}/${Date.now()}-${safeName(file.filename)}`,
    sha256: sha256(file.buffer),
    sizeKb: Math.ceil(file.buffer.byteLength / 1024),
    mime: file.mime,
    capturedAt: kind === "photo" ? await readExifDate(file.buffer) : undefined,
    receivedAt: now,
  };
  await upload(original.storagePath, file.buffer, file.mime);
  const created: Evidence[] = [original];

  if (kind === "photo" || kind === "video") {
    let idx = await nextFrameIndex(reportId);
    const room = MAX_FRAMES - (idx - 1);
    const jpegs =
      room <= 0
        ? []
        : kind === "photo"
          ? [await toFrameJpeg(file.buffer, ext)]
          : await videoFrames(file.buffer, ext, Math.min(room, MAX_FRAMES));
    for (const jpg of jpegs) {
      const frame: Evidence = {
        id: newId("fr_"),
        reportId,
        kind: "frame",
        storagePath: `${reportId}/frames/frame-${String(idx).padStart(2, "0")}-${original.id}.jpg`,
        sha256: sha256(jpg),
        sizeKb: Math.ceil(jpg.byteLength / 1024),
        mime: "image/jpeg",
        capturedAt: original.capturedAt,
        receivedAt: now,
        frameIndex: idx,
        parentId: original.id,
      };
      await upload(frame.storagePath, jpg, "image/jpeg");
      created.push(frame);
      idx++;
    }
  }

  must(await db().from("evidence").insert(created.map(toEvidenceRow)), "insert evidence");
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

export async function downloadEvidence(e: Evidence): Promise<Buffer> {
  const { data, error } = await db().storage.from(BUCKET).download(e.storagePath);
  if (error || !data) throw new Error(`download ${e.storagePath}: ${error?.message}`);
  return Buffer.from(await data.arrayBuffer());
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
