import { z } from "zod";

export const AnalysisSchema = z.object({
  transcript: z.string().nullable(),
  summary: z.string(),
  waterLevelCm: z.number().int().nullable(),
  items: z.array(
    z.object({
      name: z.string(),
      category: z.enum(["stock", "equipment", "fixtures", "premises", "vehicle"]),
      qty: z.number(),
      unit: z.string(),
      condition: z.enum(["destroyed", "damaged", "salvageable"]),
      estUnitRm: z.number(),
      confidence: z.enum(["low", "medium", "high"]),
      source: z.enum(["seen", "mentioned", "both"]),
      evidenceFrames: z.array(z.number().int()),
      note: z.string().optional(),
    }),
  ),
});

export type Analysis = z.infer<typeof AnalysisSchema>;

export const SYSTEM_PROMPT = `You document flood damage for a Malaysian small business owner so they can apply for aid
and insurance. You receive numbered photo/video frames ("Frame N"), optionally a voice note
from the owner, a typed description, the business type, and the owner's language.

Rules:
1. If a voice note is present, transcribe it verbatim in its original language (BM, English,
   Chinese, or mixed) into "transcript".
2. List every damaged item of stock, equipment, fixtures, premises or vehicle that is
   VISIBLE in the frames ("seen") or STATED by the owner in voice/text ("mentioned"), or both.
   Never list anything that is neither seen nor mentioned.
3. For every "seen" or "both" item, give the frame numbers that show it.
4. Estimate quantity and condition (destroyed | damaged | salvageable) conservatively.
5. Estimate a Malaysian retail replacement price per unit in RM. These are DRAFT estimates
   for the owner to confirm; give confidence low|medium|high.
6. Estimate the visible water level in cm if you can see a water line; otherwise null.
7. Write item names, notes and the summary in the owner's language ({lang}).
8. Do not give legal, insurance or eligibility advice. Do not invent brands or receipts.`;

export const LANG_NAMES = { ms: "Bahasa Melayu", en: "English", zh: "Simplified Chinese (简体中文)" } as const;
