// End-to-end core test against the REAL Supabase (and Gemini if configured). Run: pnpm e2e [--keep]
// Generates synthetic media with ffmpeg (photo, 4 s video, OGG/Opus voice), then:
// create → profile → upload → frames 1..N → analyse → edit → confirm → register → PDF → signed URLs
// → duplicate-media flag on a second report → (if NOTARY) verify ✅ → cleanup (unless --keep).
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import ffmpegPath from "ffmpeg-static";
import { lossTotal } from "../src/core/aid";
import { analyseReport } from "../src/core/analyzer";
import { listEvidence, saveMedia } from "../src/core/media";
import { verifyReport } from "../src/core/notary";
import { renderReportPdf } from "../src/core/pdf/ReportPdf";
import {
  confirmItems,
  createReport,
  editItems,
  getReport,
  getReportWithEvidence,
  listReports,
  registerReport,
  updateReport,
} from "../src/core/reports";
import { BUCKET, db } from "../src/core/supabase";
import type { Profile } from "../src/core/types";

const KEEP = process.argv.includes("--keep");
let failed = 0;
const check = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "✅" : "❌"} ${name}${extra ? " — " + extra : ""}`);
  if (!cond) failed++;
};

function makeMedia() {
  const dir = mkdtempSync(path.join(tmpdir(), "pk-e2e-"));
  const ff = (args: string[]) => execFileSync(ffmpegPath as unknown as string, ["-y", "-loglevel", "error", ...args]);
  ff(["-f", "lavfi", "-i", "testsrc2=size=1280x720:duration=1", "-frames:v", "1", path.join(dir, "photo.jpg")]);
  ff(["-f", "lavfi", "-i", "testsrc=size=640x360:rate=25:duration=4", "-c:v", "libx264", "-pix_fmt", "yuv420p", path.join(dir, "video.mp4")]);
  ff(["-f", "lavfi", "-i", "sine=frequency=440:duration=3", "-c:a", "libopus", "-b:a", "24k", path.join(dir, "voice.ogg")]);
  return {
    dir,
    photo: readFileSync(path.join(dir, "photo.jpg")),
    video: readFileSync(path.join(dir, "video.mp4")),
    voice: readFileSync(path.join(dir, "voice.ogg")),
  };
}

async function cleanup(ids: string[]) {
  for (const id of ids) {
    const paths = (await listEvidence(id)).map((e) => e.storagePath);
    if (paths.length) await db().storage.from(BUCKET).remove(paths);
    await db().from("reports").delete().eq("id", id); // cascades evidence rows
  }
}

const profile: Profile = {
  traderName: "Sample: E2E Mei",
  businessName: "Sample: Kedai E2E",
  businessType: "runcit",
  state: "Selangor",
  district: "Kuala Selangor",
  hasSsm: false,
  insured: true,
  hasLoan: false,
  salesDropped: true,
  floodDate: "2026-11-16",
};

async function main() {
  const media = makeMedia();
  const created: string[] = [];
  try {
    // 1. create + profile
    let r = await createReport({ channel: "web", lang: "ms" });
    created.push(r.id);
    check("createReport", /^PK-[0-9A-F]{5}$/.test(r.id) && r.status === "draft", r.id);
    r = await updateReport(r.id, { profile, description: "Air naik paras lutut, beras dan peti sejuk rosak" });
    check("updateReport profile", r.profile.district === "Kuala Selangor");

    // 2. media
    const p = await saveMedia(r.id, { buffer: media.photo, filename: "photo.jpg", mime: "image/jpeg" }, "photo");
    const v = await saveMedia(r.id, { buffer: media.video, filename: "video.mp4", mime: "video/mp4" }, "video");
    const a = await saveMedia(r.id, { buffer: media.voice, filename: "voice.ogg", mime: "audio/ogg" }, "voice");
    check("photo → original + 1 frame", p.length === 2 && p[1].frameIndex === 1);
    check("video → frames (1 fps)", v.length >= 4, `${v.length - 1} frames`);
    check("voice stored", a.length === 1 && a[0].kind === "voice");
    const frames = (await listEvidence(r.id)).filter((e) => e.kind === "frame").map((e) => e.frameIndex!).sort((x, y) => x - y);
    check("frames numbered 1..N", frames.every((f, i) => f === i + 1), frames.join(","));

    // 3. analyse
    const t0 = Date.now();
    r = await analyseReport(r.id);
    check("analyseReport", r.status === "analysed" && r.items.length > 0, `analyzer=${r.analyzer}, ${r.items.length} items, ${Date.now() - t0} ms`);
    if (r.analyzer === "mock" && process.env.GOOGLE_GENERATIVE_AI_API_KEY && process.env.ANALYZER !== "mock") {
      console.log("   ⚠️  Gemini key set but mock was used — check the [analyzer] log line above");
    }
    console.log("   items:", r.items.map((i) => `${i.name} x${i.qty} RM${i.estUnitRm} [${i.evidenceFrames}]`).join("; "));
    if (r.transcript) console.log("   transcript:", r.transcript.slice(0, 120));
    check("aid matched", r.aid.length === 7 && r.aid.find((x) => x.schemeId === "bwi")?.eligibility === "not_eligible");

    // 4. edit + confirm
    const first = r.items[0];
    r = await editItems(r.id, [{ itemId: first.id, confirmedUnitRm: 123 }]);
    check(
      "editItems one price",
      r.items[0].confirmedUnitRm === 123 && r.items.slice(1).every((i) => i.confirmedUnitRm === null) && r.status === "analysed",
    );
    r = await confirmItems(r.id, []);
    check("confirmItems", r.status === "confirmed" && r.items.every((i) => i.confirmedUnitRm != null), `total RM${lossTotal(r.items)}`);
    const ins = r.aid.find((x) => x.schemeId === "insurance");
    check("insurance amount = lossTotal", ins?.estAmountRm === lossTotal(r.items));

    // 5. register (needs consent)
    let threw = false;
    try {
      await registerReport(r.id);
    } catch {
      threw = true;
    }
    check("register without consent is refused", threw);
    await updateReport(r.id, { consentAt: new Date().toISOString() });
    r = await registerReport(r.id);
    check("registerReport", r.status === "registered" && !!r.registeredAt, `flags: ${r.flags.map((f) => f.kind).join(",") || "none"}`);
    check("no no_recorded_flood for Kuala Selangor 16 Nov", !r.flags.some((f) => f.kind === "no_recorded_flood"));
    check("listed for officer", (await listReports({ status: "registered" })).some((x) => x.id === r.id));

    // 6. read model + signed URLs
    const full = await getReportWithEvidence(r.id);
    const firstUrl = full.evidence.find((e) => e.kind === "frame")?.url;
    const res = firstUrl ? await fetch(firstUrl) : null;
    check("signed URL serves frame", !!res?.ok && res.headers.get("content-type")?.includes("image") === true);

    // 7. PDF
    const pdf = await renderReportPdf(r.id);
    mkdirSync("tmp", { recursive: true });
    writeFileSync("tmp/e2e.pdf", pdf);
    check("PDF", pdf.subarray(0, 4).toString() === "%PDF", `${Math.round(pdf.length / 1024)} KB → tmp/e2e.pdf`);

    // 8. notary
    if (process.env.NOTARY) {
      check("sealed on register", !!r.notarization, r.notarization?.method);
      if (r.notarization) {
        check("verify evidence (untouched)", (await verifyReport(r.id, r.notarization)).ok);
        // Acceptance test 7: tamper with a stored original → verify must fail.
        const photo = (await listEvidence(r.id)).find((e) => e.kind === "photo")!;
        const { error } = await db()
          .storage.from(BUCKET)
          .update(photo.storagePath, Buffer.concat([media.photo, Buffer.from("tampered")]), { contentType: "image/jpeg" });
        check("tamper stored photo", !error, error?.message);
        const v = await verifyReport(r.id, r.notarization);
        check("verify evidence (tampered) → ❌", !v.ok, `root ${v.rootHash.slice(0, 8)}… vs ${v.recomputed.slice(0, 8)}…`);
      }
    }

    // 9. duplicate media across reports
    const r2 = await createReport({ channel: "telegram", chatId: "e2e", lang: "en" });
    created.push(r2.id);
    await updateReport(r2.id, { profile: { ...profile, traderName: "Sample: E2E Copycat", district: "Petaling", floodDate: "2026-10-01" } });
    await saveMedia(r2.id, { buffer: media.photo, filename: "same.jpg", mime: "image/jpeg" }, "photo");
    const r2a = await analyseReport(r2.id);
    const dup = r2a.flags.find((f) => f.kind === "duplicate_media");
    check("duplicate_media flag", !!dup && dup.detail.includes(r.id), dup?.detail);
    check("no_recorded_flood flag (Petaling, Oct)", r2a.flags.some((f) => f.kind === "no_recorded_flood"));
    check("getReport after all", (await getReport(r2.id))?.status === "analysed");
  } finally {
    rmSync(media.dir, { recursive: true, force: true });
    if (KEEP) console.log(`\nKept reports: ${created.join(", ")} (open /report/<id>)`);
    else {
      await cleanup(created);
      console.log("\nCleaned up test reports + storage.");
    }
  }
  console.log(failed ? `\n${failed} check(s) failed` : "\nE2E passed.");
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
