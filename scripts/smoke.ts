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
import { toFrameJpeg, toMp3, videoFrames } from "../src/core/media";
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
