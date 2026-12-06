// analyseReport(): pick analyzer, 60 s timeout, fall back to mock. Then matchAid + evidence checks.
import { matchAid } from "../aid";
import { runEvidenceChecks } from "../evidence";
import { newId } from "../ids";
import { downloadEvidence, listEvidence, listFrames, toMp3 } from "../media";
import { getReport, NotFoundError, updateReport } from "../reports";
import type { LossItem, Report } from "../types";
import { analyseWithGemini, type AnalyzerInput } from "./gemini";
import { analyseWithMock } from "./mock";
import type { Analysis } from "./schema";

/** Drop items with no real frames (unless "mentioned"), clamp qty, round RM, assign ids. */
export function postProcess(a: Analysis, frameIndexes: number[]): LossItem[] {
  const valid = new Set(frameIndexes);
  return a.items
    .map((i) => ({ ...i, evidenceFrames: i.evidenceFrames.filter((f) => valid.has(f)) }))
    .filter((i) => i.source === "mentioned" || i.evidenceFrames.length > 0)
    .map((i) => ({
      ...i,
      id: newId("it_"),
      qty: Math.max(1, Math.round(i.qty)),
      estUnitRm: Math.max(0, Math.round(i.estUnitRm)),
      confirmedUnitRm: null,
    }));
}

async function buildInput(report: Report): Promise<AnalyzerInput> {
  const frames = await listFrames(report.id);
  const voiceEv = (await listEvidence(report.id)).filter((e) => e.kind === "voice").at(-1);
  let voice: AnalyzerInput["voice"];
  if (voiceEv) {
    const raw = await downloadEvidence(voiceEv);
    try {
      voice = { buffer: await toMp3(raw), mime: "audio/mpeg" };
    } catch {
      voice = { buffer: raw, mime: voiceEv.mime.split(";")[0] };
    }
  }
  return {
    lang: report.lang,
    profile: report.profile,
    description: report.description,
    frames: await Promise.all(
      frames.map(async (f) => ({ frameIndex: f.frameIndex ?? 0, buffer: await downloadEvidence(f) })),
    ),
    voice,
  };
}

export async function analyseReport(reportId: string): Promise<Report> {
  const report = await getReport(reportId);
  if (!report) throw new NotFoundError(`Report ${reportId} not found`);
  const input = await buildInput(report);

  let analysis: Analysis;
  let analyzer: "gemini" | "mock" = "mock";
  if ((process.env.ANALYZER ?? "gemini") === "gemini" && process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    try {
      analysis = await analyseWithGemini(input);
      analyzer = "gemini";
    } catch (err) {
      console.error("[analyzer] gemini failed → mock:", err instanceof Error ? err.message : err);
      analysis = analyseWithMock(input);
    }
  } else {
    analysis = analyseWithMock(input);
  }

  const items = postProcess(
    analysis,
    input.frames.map((f) => f.frameIndex),
  );
  const draft: Report = {
    ...report,
    analyzer,
    items,
    transcript: analysis.transcript ?? undefined,
    summary: analysis.summary,
    waterLevelCm: analysis.waterLevelCm ?? undefined,
  };
  return updateReport(reportId, {
    analyzer,
    items,
    transcript: draft.transcript,
    summary: draft.summary,
    waterLevelCm: draft.waterLevelCm,
    aid: matchAid(report.profile, items, report.lang),
    flags: await runEvidenceChecks(draft),
    status: "analysed",
  });
}
