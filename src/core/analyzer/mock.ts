// Keyword mock analyzer (fallback / ANALYZER=mock). Always reported as analyzer="mock".
import type { Analysis } from "./schema";
import type { AnalyzerInput } from "./gemini";
import type { BusinessType, ItemCategory, Lang } from "../types";

type MockItem = {
  key: string;
  re: RegExp;
  name: Record<Lang, string>;
  category: ItemCategory;
  unit: string;
  qty: number;
  priceRm: number;
};

const CATALOGUE: MockItem[] = [
  { key: "rice", re: /beras|rice|米/i, name: { ms: "Beras (karung 10kg)", en: "Rice (10kg sack)", zh: "白米（10公斤袋）" }, category: "stock", unit: "sack", qty: 10, priceRm: 40 },
  { key: "fridge", re: /peti sejuk|fridge|refrigerator|冰箱/i, name: { ms: "Peti sejuk", en: "Refrigerator", zh: "冰箱" }, category: "equipment", unit: "unit", qty: 1, priceRm: 1800 },
  { key: "pos", re: /mesin tunai|\bpos\b|cash register|收银机/i, name: { ms: "Mesin tunai", en: "Cash register", zh: "收银机" }, category: "equipment", unit: "unit", qty: 1, priceRm: 900 },
  { key: "stove", re: /dapur|stove|炉/i, name: { ms: "Dapur gas", en: "Gas stove", zh: "煤气炉" }, category: "equipment", unit: "unit", qty: 1, priceRm: 450 },
  { key: "chair", re: /kerusi|chair|椅/i, name: { ms: "Kerusi", en: "Chair", zh: "椅子" }, category: "fixtures", unit: "unit", qty: 6, priceRm: 35 },
  { key: "table", re: /meja|table|桌/i, name: { ms: "Meja", en: "Table", zh: "桌子" }, category: "fixtures", unit: "unit", qty: 2, priceRm: 150 },
  { key: "motorcycle", re: /motosikal|motorcycle|motorbike|摩托/i, name: { ms: "Motosikal", en: "Motorcycle", zh: "摩托车" }, category: "vehicle", unit: "unit", qty: 1, priceRm: 2500 },
];

const DEFAULTS: Record<BusinessType, string[]> = {
  runcit: ["rice", "fridge", "pos"],
  hawker: ["stove", "table", "chair"],
  workshop: ["motorcycle", "table"],
  salon: ["chair", "table"],
  other: ["table", "chair"],
};

const SUMMARY: Record<Lang, string> = {
  ms: "Analisis simulasi berdasarkan kata kunci dan jenis perniagaan. Sila semak dan sahkan setiap item.",
  en: "Simulated analysis based on keywords and business type. Please review and confirm every item.",
  zh: "基于关键词和生意类型的模拟分析。请检查并确认每一项。",
};

export function analyseWithMock(input: AnalyzerInput & { transcript?: string }): Analysis {
  const text = `${input.description} ${input.transcript ?? ""}`;
  const mentioned = CATALOGUE.filter((c) => c.re.test(text));
  const chosen = mentioned.length ? mentioned : CATALOGUE.filter((c) => DEFAULTS[input.profile.businessType].includes(c.key));
  const hasFrames = input.frames.length > 0;

  return {
    transcript: input.transcript ?? null,
    summary: SUMMARY[input.lang],
    waterLevelCm: null,
    items: chosen.map((c) => ({
      name: c.name[input.lang],
      category: c.category,
      qty: c.qty,
      unit: c.unit,
      condition: c.category === "stock" ? "destroyed" : "damaged",
      estUnitRm: c.priceRm,
      confidence: "low",
      source: mentioned.includes(c) ? "mentioned" : hasFrames ? "seen" : "mentioned",
      // Mock can't see — attach no frames for mentioned items, frame 1 as placeholder otherwise.
      evidenceFrames: !mentioned.includes(c) && hasFrames ? [input.frames[0].frameIndex] : [],
    })),
  };
}
