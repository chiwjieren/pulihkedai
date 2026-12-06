// Offline smoke test for src/core — no Supabase or AI key needed. Run: pnpm smoke:core
// Checks: aid rules + totals, mock analyzer + post-processing, PDF (incl. 中文), ffmpeg binary.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import ffmpegPath from "ffmpeg-static";
import { lossTotal, matchAid } from "../src/core/aid";
import { postProcess } from "../src/core/analyzer";
import { analyseWithMock } from "../src/core/analyzer/mock";
import { hasRecordedFlood } from "../src/core/evidence";
import { renderReportPdfFrom } from "../src/core/pdf/ReportPdf";
import { captureFor, parseVideoMeta, readPhotoMeta, toFrameJpeg, toMp3, videoFrames } from "../src/core/media";
import { evidenceLeaf } from "../src/core/notary";
import { gradeCapture } from "../src/core/provenance";
import type { Profile, Report } from "../src/core/types";

let failed = 0;
const check = (name: string, ok: boolean, extra = "") => {
  console.log(`${ok ? "✅" : "❌"} ${name}${extra ? " — " + extra : ""}`);
  if (!ok) failed++;
};

const profile: Profile = {
  traderName: "Sample: Mei",
  businessName: "Sample: Kedai Runcit Mei",
  businessType: "runcit",
  state: "Selangor",
  district: "Kuala Selangor",
  hasSsm: false,
  insured: false,
  hasLoan: true,
  salesDropped: true,
  floodDate: "2026-11-16",
};

async function main() {
  // Mock analyzer
  for (const lang of ["ms", "zh"] as const) {
    const a = analyseWithMock({
      lang,
      profile,
      description: lang === "zh" ? "米和冰箱都坏了" : "Air naik paras lutut, beras dan peti sejuk rosak",
      frames: [{ frameIndex: 1, buffer: Buffer.alloc(0) }],
    });
    const items = postProcess(a, [1]);
    check(`mock analyzer (${lang})`, items.length === 2, items.map((i) => i.name).join(", "));
  }

  // Aid + totals
  const a = analyseWithMock({ lang: "ms", profile, description: "beras peti sejuk", frames: [] });
  const items = postProcess(a, []);
  const total = lossTotal(items);
  check("lossTotal", total === 10 * 40 + 1800, `RM${total}`);
  const aid = matchAid(profile, items, "ms");
  const kuskop = aid.find((x) => x.schemeId === "kuskop_ef")!;
  check("KUSKOP likely", kuskop.eligibility === "likely", `est RM${kuskop.estAmountRm}, docs: ${kuskop.missingDocs.length}`);
  check("KUSKOP amount = min(5000, equipment 1800) + 5000", kuskop.estAmountRm === 6800);
  check("BWI not eligible", aid.find((x) => x.schemeId === "bwi")!.eligibility === "not_eligible");
  check("bank relief likely (hasLoan)", aid.find((x) => x.schemeId === "bank_relief")!.eligibility === "likely");
  check("flood event Kuala Selangor 2026-11-16", hasRecordedFlood("Selangor", "Kuala Selangor", "2026-11-16"));
  check("no flood event Kuala Selangor 2026-10-01", !hasRecordedFlood("Selangor", "Kuala Selangor", "2026-10-01"));

  // PDF (中文)
  const zhItems = postProcess(analyseWithMock({ lang: "zh", profile, description: "米 冰箱 收银机", frames: [] }), []);
  const report: Report = {
    id: "PK-SMOKE",
    channel: "web",
    lang: "zh",
    status: "analysed",
    profile,
    description: "",
    summary: "模拟分析 — 店内水位约50公分。",
    analyzer: "mock",
    items: zhItems,
    aid: matchAid(profile, zhItems, "zh"),
    flags: [{ kind: "no_recorded_flood", detail: "此地区/日期无官方水灾记录——需官员核实" }],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  const pdf = await renderReportPdfFrom(report);
  mkdirSync("tmp", { recursive: true });
  writeFileSync("tmp/smoke.pdf", pdf);
  check("PDF renders (zh)", pdf.subarray(0, 4).toString() === "%PDF", `${Math.round(pdf.length / 1024)} KB → tmp/smoke.pdf`);

  // ffmpeg
  const v = execFileSync(ffmpegPath as unknown as string, ["-version"]).toString().split("\n")[0];
  check("ffmpeg binary", v.startsWith("ffmpeg version"), v.slice(0, 40));

  // media helpers (same ones saveMedia uses)
  const ff = (args: string[]) => execFileSync(ffmpegPath as unknown as string, ["-y", "-loglevel", "error", ...args]);
  ff(["-f", "lavfi", "-i", "testsrc2=size=1920x1080:duration=1", "-frames:v", "1", "tmp/big.png"]);
  ff(["-f", "lavfi", "-i", "testsrc=size=640x360:rate=25:duration=12", "-c:v", "libx264", "-pix_fmt", "yuv420p", "tmp/clip.mp4"]);
  ff(["-f", "lavfi", "-i", "sine=duration=2", "-c:a", "libopus", "tmp/voice.ogg"]);
  const jpg = await toFrameJpeg(readFileSync("tmp/big.png"), ".png");
  check("photo → JPEG frame", jpg[0] === 0xff && jpg[1] === 0xd8, `${Math.round(jpg.length / 1024)} KB`);
  const vf = await videoFrames(readFileSync("tmp/clip.mp4"), ".mp4", 8);
  check("12 s video → capped at 8 frames", vf.length === 8);
  const mp3 = await toMp3(readFileSync("tmp/voice.ogg"), ".ogg");
  check("OGG/Opus voice → MP3", mp3.length > 1000 && (mp3.subarray(0, 3).toString() === "ID3" || mp3[0] === 0xff));

  // capture provenance (time + GPS → verified / partial / unverified)
  const shop = { floodDate: "2026-11-16", lat: 3.3412, lng: 101.2501 };
  const at = (capturedAt?: string, gpsLat?: number, gpsLng?: number) =>
    gradeCapture({ kind: "photo", capturedAt, gpsLat, gpsLng, receivedAt: "2026-11-25T08:00:00Z" }, shop);
  check("provenance: time + GPS near shop → verified", at("2026-11-17T09:00:00Z", 3.345, 101.255)?.trust === "verified");
  check("provenance: time only → partial", at("2026-11-17T09:00:00Z")?.trust === "partial");
  check("provenance: no metadata (screenshot) → unverified", at()?.trust === "unverified");
  check("provenance: taken before flood → unverified", at("2026-10-01T09:00:00Z", 3.345, 101.255)?.reasons.includes("before_flood") === true);
  const far = at("2026-11-17T09:00:00Z", 1.4927, 103.7414); // Johor Bahru
  check("provenance: 300 km from shop → unverified", far?.trust === "unverified" && (far.distanceKm ?? 0) > 250, `${far?.distanceKm} km`);
  check("provenance: voice notes not graded", gradeCapture({ kind: "voice", receivedAt: "2026-11-25T08:00:00Z" }, shop) === null);

  // video capture metadata, read back from a real MP4 the way saveMedia does
  ff([
    "-f", "lavfi", "-i", "testsrc=size=320x240:rate=10:duration=1", "-c:v", "libx264", "-pix_fmt", "yuv420p",
    "-metadata", "creation_time=2026-11-17T09:30:00Z", "-metadata", "location=+03.3412+101.2501/", "tmp/meta.mp4",
  ]);
  let info = "";
  try {
    execFileSync(ffmpegPath as unknown as string, ["-hide_banner", "-i", "tmp/meta.mp4"], { stdio: "pipe" });
  } catch (e) {
    info = String((e as { stderr?: Buffer }).stderr ?? "");
  }
  const vm = parseVideoMeta(info);
  check("video meta: creation_time", vm.capturedAt === "2026-11-17T09:30:00.000Z", vm.capturedAt);
  check("video meta: GPS location", vm.gpsLat === 3.3412 && vm.gpsLng === 101.2501, `${vm.gpsLat}, ${vm.gpsLng}`);
  check("video meta: iPhone ISO6709 key", parseVideoMeta("com.apple.quicktime.location.ISO6709: +03.1390+101.6869+045.000/").gpsLat === 3.139);
  const gpsJpg = withExif(jpg, { lat: 3.3412, lng: 101.2501, time: "2026:11:17 09:30:00" });
  const pm = await readPhotoMeta(gpsJpg);
  check("photo meta: EXIF GPS + capture time", Math.abs((pm.gpsLat ?? 0) - 3.3412) < 1e-4 && Math.abs((pm.gpsLng ?? 0) - 101.2501) < 1e-4 && !!pm.capturedAt, `${pm.gpsLat?.toFixed(4)}, ${pm.gpsLng?.toFixed(4)} @ ${pm.capturedAt}`);
  const noExif = await readPhotoMeta(jpg);
  check("photo meta: generated JPEG has no time/GPS", !noExif.capturedAt && noExif.gpsLat === undefined);

  // live capture stamping (Telegram "share current location" / web "Take photo now")
  const now = "2026-11-25T08:00:00.000Z";
  const fix = { lat: 3.3412, lng: 101.2501, source: "site" as const };
  const fullExif = { capturedAt: "2026-11-17T09:00:00.000Z", gpsLat: 3.34, gpsLng: 101.25 };
  check("live: complete EXIF wins over a live fix", captureFor(fullExif, "photo", now, fix).captureSource === "exif");
  const stamped = captureFor({}, "photo", now, fix);
  check("live: stripped photo + live fix → stamped with our clock + GPS", stamped.captureSource === "site" && stamped.capturedAt === now && stamped.gpsLat === 3.3412);
  check("live: stamped photo grades verified", gradeCapture({ kind: "photo", ...stamped, receivedAt: now }, shop)?.trust === "verified");
  check("live: no fix → file data kept", captureFor({ capturedAt: fullExif.capturedAt }, "photo", now).captureSource === "exif");
  check("live: voice never stamped", Object.keys(captureFor({}, "voice", now, fix)).length === 0);
  check("seal leaf binds the live source", evidenceLeaf("ab".repeat(32), stamped) !== evidenceLeaf("ab".repeat(32), { ...stamped, captureSource: "exif" }));

  // seal v2: the leaf binds the file hash to its capture time and GPS
  const leaf = evidenceLeaf("ab".repeat(32), { capturedAt: "2026-11-17T09:00:00.000Z", gpsLat: 3.3412, gpsLng: 101.2501 });
  check("seal leaf changes when GPS is edited", leaf !== evidenceLeaf("ab".repeat(32), { capturedAt: "2026-11-17T09:00:00.000Z", gpsLat: 3.0, gpsLng: 101.2501 }));
  check("seal leaf changes when capture time is edited", leaf !== evidenceLeaf("ab".repeat(32), { capturedAt: "2026-11-18T09:00:00.000Z", gpsLat: 3.3412, gpsLng: 101.2501 }));

  if (failed) {
    console.error(`\n${failed} check(s) failed`);
    process.exit(1);
  }
  console.log("\nAll core smoke checks passed.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

/** Insert a minimal EXIF block (DateTimeOriginal + GPS) into a JPEG, like a phone camera writes. */
function withExif(jpeg: Buffer, o: { lat: number; lng: number; time: string }): Buffer {
  const entries = (n: number) => 2 + n * 12 + 4;
  const ifd0 = 8, exifIfd = ifd0 + entries(2), gpsIfd = exifIfd + entries(1);
  const timeOff = gpsIfd + entries(4), latOff = timeOff + 20, lngOff = latOff + 24;
  const t = Buffer.alloc(lngOff + 24);
  t.write("II", 0); t.writeUInt16LE(42, 2); t.writeUInt32LE(ifd0, 4);
  const ifd = (at: number, list: [number, number, number, number | string][]) => {
    t.writeUInt16LE(list.length, at);
    list.forEach(([tag, type, count, val], i) => {
      const p = at + 2 + i * 12;
      t.writeUInt16LE(tag, p); t.writeUInt16LE(type, p + 2); t.writeUInt32LE(count, p + 4);
      if (typeof val === "string") t.write(val, p + 8, "ascii"); else t.writeUInt32LE(val, p + 8);
    });
    t.writeUInt32LE(0, at + 2 + list.length * 12);
  };
  ifd(ifd0, [[0x8769, 4, 1, exifIfd], [0x8825, 4, 1, gpsIfd]]);
  ifd(exifIfd, [[0x9003, 2, 20, timeOff]]);
  ifd(gpsIfd, [[1, 2, 2, "N"], [2, 5, 3, latOff], [3, 2, 2, "E"], [4, 5, 3, lngOff]]);
  t.write(o.time + "\0", timeOff, "ascii");
  const dms = (at: number, v: number) => {
    const d = Math.floor(v), m = Math.floor((v - d) * 60), s = Math.round(((v - d) * 60 - m) * 60 * 10000);
    [[d, 1], [m, 1], [s, 10000]].forEach(([a, b], i) => { t.writeUInt32LE(a, at + i * 8); t.writeUInt32LE(b, at + i * 8 + 4); });
  };
  dms(latOff, o.lat); dms(lngOff, o.lng);
  const body = Buffer.concat([Buffer.from("Exif\0\0", "binary"), t]);
  const len = Buffer.alloc(2); len.writeUInt16BE(body.length + 2);
  return Buffer.concat([jpeg.subarray(0, 2), Buffer.from([0xff, 0xe1]), len, body, jpeg.subarray(2)]);
}
