// Real analyzer: Gemini via Vercel AI SDK 7 (`generateText` + `Output.object`).
// AI SDK 7 image/audio parts are `{ type: "file", mediaType, data }` (see node_modules/ai/docs/02-foundations/03-prompts.mdx).
import { generateText, Output, type ModelMessage } from "ai";
import { google } from "@ai-sdk/google";
import { AnalysisSchema, LANG_NAMES, SYSTEM_PROMPT, type Analysis } from "./schema";
import type { Lang, Profile } from "../types";

export interface AnalyzerInput {
  lang: Lang;
  profile: Profile;
  description: string;
  frames: { frameIndex: number; buffer: Buffer }[];
  voice?: { buffer: Buffer; mime: string };
}

export const ANALYSIS_TIMEOUT_MS = 45_000;

export async function analyseWithGemini(input: AnalyzerInput): Promise<Analysis> {
  const { lang, profile, description, frames, voice } = input;
  const contextText = [
    `Business type: ${profile.businessType}`,
    `Business name: ${profile.businessName ?? "-"}`,
    `Location: ${profile.district}, ${profile.state}`,
    `Flood date: ${profile.floodDate || "unknown"}`,
    `Owner's language: ${LANG_NAMES[lang]}`,
    `Typed description: ${description || "(none)"}`,
    voice ? "A voice note from the owner is attached." : "No voice note.",
  ].join("\n");

  const content: Extract<ModelMessage, { role: "user" }>["content"] = [
    ...frames.flatMap((f) => [
      { type: "text" as const, text: `Frame ${f.frameIndex}` },
      { type: "file" as const, mediaType: "image/jpeg", data: f.buffer },
    ]),
    ...(voice ? [{ type: "file" as const, mediaType: voice.mime, data: voice.buffer }] : []),
    { type: "text" as const, text: contextText },
  ];

  const { output } = await generateText({
    model: google(process.env.GEMINI_MODEL || "gemini-3.8-flash"),
    system: SYSTEM_PROMPT.replace("{lang}", LANG_NAMES[lang]),
    messages: [{ role: "user", content }],
    output: Output.object({ schema: AnalysisSchema }),
    abortSignal: AbortSignal.timeout(ANALYSIS_TIMEOUT_MS),
  });
  return output;
}
