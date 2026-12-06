// Real Supabase + sample media + analyzer. The Telegram transport is captured locally;
// an actual phone conversation remains a separate acceptance test.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { aidText, handleIncoming, reviewText, type ChannelAdapter, type Incoming } from "../src/bot/flow";
import { getSession } from "../src/bot/session";
import { lossTotal } from "../src/core/aid";
import { analyseReport } from "../src/core/analyzer";
import { runEvidenceChecks } from "../src/core/evidence";
import { downloadEvidence, listEvidence, saveMedia, sha256 } from "../src/core/media";
import { verifyReport } from "../src/core/notary";
import { createReport, getReport, listReports, registerReport, updateReport } from "../src/core/reports";
import { getScheme } from "../src/core/schemes";
import { BUCKET, db } from "../src/core/supabase";

const keep = process.argv.includes("--keep");
const chatId = "strict-test-" + Date.now();
const folder = path.resolve("sample-data");
const output = path.resolve("tmp/strict");
const created: string[] = [];
const checks: { name: string; pass: boolean; detail?: string }[] = [];
const messages: string[] = [];
const controls: { id: string; label: string }[][] = [];
let pdfCount = 0;
let mainId: string | undefined;
let actualAnalyzer: string | undefined;
const started = Date.now();
mkdirSync(output, { recursive: true });

function check(name: string, pass: boolean, detail?: string) {
  checks.push({ name, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"} ${name}${detail ? ": " + detail : ""}`);
}
const adapter: ChannelAdapter = {
  channel: "telegram",
  async sendText(_id, text) { messages.push(text); },
  async sendButtons(_id, text, buttons) { messages.push(text); controls.push(buttons); },
  async sendFile(_id, file) {
    assert.equal(file.subarray(0, 4).toString(), "%PDF");
    writeFileSync(path.join(output, "telegram-sample.pdf"), file);
    pdfCount++;
  },
  async downloadMedia(ref, metadata) {
    assert.ok(/^0[1-6]-(?:photo\.png|voice-ms\.m4a)$/.test(ref));
    return { buffer: readFileSync(path.join(folder, ref)), filename: ref, mime: metadata?.mime ?? "application/octet-stream" };
  },
};
const input = (message: Omit<Extract<Incoming, { type: "text" }>, "chatId">) =>
  handleIncoming(adapter, { ...message, chatId });
const say = (text: string) => input({ type: "text", text });
async function button(prefix: string) {
  const choice = controls.at(-1)?.find(b => b.id.startsWith(prefix));
  assert.ok(choice, `Expected button ${prefix}`);
  await handleIncoming(adapter, { type: "button", chatId, id: choice.id });
}
async function state(expected: string) {
  const session = await getSession("telegram", chatId);
  assert.equal(session.state, expected, `Expected state ${expected}, got ${session.state}`);
  return session;
}
async function report() {
  assert.ok(mainId);
  const value = await getReport(mainId);
  assert.ok(value);
  return value;
}
async function removeOwnReport(id: string) {
  assert.ok(created.includes(id));
  const evidence = await listEvidence(id);
  const paths = evidence.map(e => e.storagePath);
  assert.ok(paths.every(p => p.startsWith(id + "/")));
  if (paths.length) {
    const result = await db().storage.from(BUCKET).remove(paths);
    assert.equal(result.error, null, "Test storage cleanup failed");
  }
  const result = await db().from("reports").delete().eq("id", id);
  assert.equal(result.error, null, "Test report cleanup failed");
}

async function main() {
  try {
    await say("/start");
    await button("lang:ms");
    await state("consent");
    check("Language selection does not create a report", !(await getSession("telegram", chatId)).reportId);
    await button("consent:yes");
    const session = await state("name");
    mainId = session.reportId;
    assert.ok(mainId);
    created.push(mainId);
    await say("Sample: Ahmad Strict Test, Sample: Kedai Runcit Strict Test");
    await button("biz:runcit");
    await say("Kota Bharu, Kelantan");
    await button("flag:hasSsm:no");
    await button("flag:insured:yes");
    await button("flag:hasLoan:yes");
    await button("flag:salesDropped:yes");
    await say("2026-12-03");
    await state("media");
    await say(readFileSync(path.join(folder, "description.txt"), "utf8"));
    for (const ref of ["01-photo.png", "02-photo.png", "03-photo.png", "04-photo.png", "05-photo.png", "06-voice-ms.m4a"]) {
      await handleIncoming(adapter, {
        type: "media", chatId, ref, mediaId: "strict-" + ref,
        kind: ref.endsWith(".png") ? "photo" : "voice",
        mime: ref.endsWith(".png") ? "image/png" : "audio/mp4",
        filename: ref, fileSize: readFileSync(path.join(folder, ref)).length,
      });
      await state("media");
    }
    const evidence = await listEvidence(mainId);
    const originals = evidence.filter(e => e.kind !== "frame");
    const frames = evidence.filter(e => e.kind === "frame").sort((a,b) => (a.frameIndex ?? 0) - (b.frameIndex ?? 0));
    check("Six originals stored", originals.length === 6);
    check("Photo frames are exactly 1 through 5", frames.length === 5 && frames.every((f,i) => f.frameIndex === i + 1));
    check("Original hashes match supplied files", originals.every(e => {
      const filename = e.storagePath.match(/0[1-6]-(?:photo\.png|voice-ms\.m4a)$/)?.[0];
      return filename && e.sha256 === sha256(readFileSync(path.join(folder, filename)));
    }));
    const jpeg = await downloadEvidence(frames[0]);
    check("Stored frame is a downloadable JPEG", jpeg[0] === 0xff && jpeg[1] === 0xd8);
    const analysisStarted = Date.now();
    await button("media:done");
    await state("review");
    let current = await report();
    actualAnalyzer = current.analyzer;
    check("Analyzer returns draft items", current.status === "analysed" && current.items.length > 0 && current.items.every(i => i.confirmedUnitRm === null));
    check("Real Gemini ran, without mock fallback", current.analyzer === "gemini", `${current.analyzer}; ${Date.now() - analysisStarted} ms`);
    check("Seen items reference actual frames", current.items.every(i => i.evidenceFrames.every(f => Number.isInteger(f) && f >= 1 && f <= 5) && (i.source === "mentioned" || i.evidenceFrames.length > 0)));
    check("Voice transcript returned by real analyzer", current.analyzer === "gemini" && Boolean(current.transcript?.trim()));
    check("Aid flags and citations preserved", current.aid.length === 7 && current.aid.every(a => a.statusFlag === getScheme(a.schemeId)?.statusFlag) && aidText(current).includes(getScheme("bwi")!.sourceNote));
    check("BWI not eligible", current.aid.find(a => a.schemeId === "bwi")?.eligibility === "not_eligible");
    check("Mock disclosure is honest", current.analyzer !== "mock" || /Simulated|simulasi|模拟/i.test(reviewText(current)));
    writeFileSync(path.join(output, "sample-analysis.json"), JSON.stringify({ analyzer: current.analyzer, transcript: current.transcript, items: current.items, flags: current.flags }, null, 2));
    assert.ok(current.items.length);
    const staleConfirm = controls.at(-1)!.find(b => b.id.startsWith("review:confirm"))!;
    await say("1 250");
    current = await report();
    check("Price edit saved, other items remain drafts", current.items[0].confirmedUnitRm === 250 && current.items.slice(1).every(i => i.confirmedUnitRm === null));
    await handleIncoming(adapter, { type: "button", chatId, id: staleConfirm.id });
    await state("review");
    check("Old confirmation cannot approve newer values", (await report()).status === "analysed");
    await button("review:confirm");
    await state("register");
    current = await report();
    check("Owner confirms all before registration", current.status === "confirmed" && current.items.every(i => i.confirmedUnitRm !== null) && !current.consentAt);
    await assert.rejects(() => registerReport(mainId!), /Consent/);
    check("Core rejects registration without consent", true);
    await button("reg:yes");
    await state("done");
    current = await report();
    check("Explicit registration persisted", current.status === "registered" && Boolean(current.consentAt) && Boolean(current.registeredAt));
    check("PDF captured by transport boundary", pdfCount === 1);
    check("Report link emitted", messages.some(m => m.includes("/report/" + mainId)));
    check("Officer register contains test report", (await listReports({ status: "registered" })).some(r => r.id === mainId));
    check("Insurance amount equals confirmed total", current.aid.find(a => a.schemeId === "insurance")?.estAmountRm === lossTotal(current.items));
    if (process.env.NOTARY) {
      check("Evidence sealed", Boolean(current.notarization));
      if (current.notarization) check("Fresh evidence verifies", (await verifyReport(mainId, current.notarization)).ok);
    }
    const duplicate = await createReport({ channel: "telegram", chatId: chatId + "-duplicate", lang: "en" });
    created.push(duplicate.id);
    await updateReport(duplicate.id, { profile: { ...current.profile, traderName: "Sample: Strict Duplicate Test" }, description: "Sample: rice fridge" });
    await saveMedia(duplicate.id, { buffer: readFileSync(path.join(folder, "01-photo.png")), filename: "01-photo.png", mime: "image/png" }, "photo");
    const dup = await getReport(duplicate.id);
    assert.ok(dup);
    check("Duplicate sample photo flags the first report", (await runEvidenceChecks(dup)).some(f => f.kind === "duplicate_media" && f.detail.includes(mainId!)));
    const previousAnalyzer = process.env.ANALYZER;
    try {
      process.env.ANALYZER = "mock";
      const fallback = await analyseReport(duplicate.id);
      check("Forced mock explicitly recorded and disclosed", fallback.analyzer === "mock" && fallback.items.every(i => i.confidence === "low") && /Simulated|simulasi|模拟/i.test(reviewText(fallback)));
    } finally {
      if (previousAnalyzer === undefined) delete process.env.ANALYZER;
      else process.env.ANALYZER = previousAnalyzer;
    }
    console.log("Real Telegram delivery: NOT TESTED by this harness; use the phone acceptance run.");
  } catch {
    check("Live sequence completed without an unexpected exception", false, "See the last completed check; credentials are not printed.");
  } finally {
    for (const id of created) {
      if (keep && id === mainId) continue;
      try { await removeOwnReport(id); }
      catch { check("Cleanup test report " + id, false); }
    }
    if (!keep) await db().from("sessions").delete().eq("channel", "telegram").eq("chat_id", chatId);
    const summary = { checks, reportId: keep ? mainId : undefined, analyzer: actualAnalyzer, elapsedMs: Date.now() - started, transport: "captured locally; phone test required" };
    writeFileSync(path.join(output, "sample-live-results.json"), JSON.stringify(summary, null, 2));
    console.log(JSON.stringify({ pass: checks.filter(c => c.pass).length, fail: checks.filter(c => !c.pass).length, reportId: keep ? mainId : undefined, analyzer: actualAnalyzer }));
    process.exitCode = checks.some(c => !c.pass) ? 1 : 0;
  }
}

void main().catch(() => { console.error("Strict sample test could not finish; no credentials printed."); process.exitCode = 1; });
