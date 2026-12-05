// Seed 8 fictional "Sample:" registered reports across districts for the officer dashboard. Run: pnpm seed
// Idempotent: deletes previous seed rows (ids PK-S0xx) first. No media is seeded.
import { matchAid } from "../src/core/aid";
import { postProcess } from "../src/core/analyzer";
import { analyseWithMock } from "../src/core/analyzer/mock";
import { hasRecordedFlood } from "../src/core/evidence";
import { toRow } from "../src/core/reports";
import { db } from "../src/core/supabase";
import type { BusinessType, Flag, Lang, Profile, Report } from "../src/core/types";

type Seed = [name: string, biz: BusinessType, district: string, state: string, lang: Lang, desc: string, lat: number, lng: number, ssm: boolean, floodDate: string];

const SEEDS: Seed[] = [
  ["Sample: Aminah", "runcit", "Kuala Selangor", "Selangor", "ms", "beras, peti sejuk dan mesin tunai rosak", 3.34, 101.25, false, "2026-11-16"],
  ["Sample: Ah Kow", "hawker", "Kuala Selangor", "Selangor", "zh", "炉 桌 椅 都泡水了", 3.35, 101.26, false, "2026-11-17"],
  ["Sample: Ravi", "workshop", "Kuala Selangor", "Selangor", "en", "motorcycle and tables flooded", 3.33, 101.24, true, "2026-11-16"],
  ["Sample: Siti", "salon", "Petaling", "Selangor", "ms", "kerusi dan meja salun rosak", 3.11, 101.6, true, "2026-11-18"],
  ["Sample: Mei Ling", "runcit", "Gombak", "Selangor", "zh", "米 冰箱 收银机", 3.25, 101.55, false, "2026-11-19"],
  ["Sample: Faizal", "hawker", "Klang", "Selangor", "ms", "dapur gas dan meja", 3.04, 101.45, false, "2026-11-15"],
  ["Sample: Kumar", "runcit", "Kuala Langat", "Selangor", "en", "rice stock and fridge", 2.83, 101.5, true, "2026-11-20"],
  ["Sample: Noraini", "other", "Hulu Langat", "Selangor", "ms", "meja dan kerusi kedai", 3.08, 101.8, false, "2026-11-21"],
];

async function main() {
  await db().from("reports").delete().like("id", "PK-S0%");
  const rows = SEEDS.map(([traderName, businessType, district, state, lang, description, lat, lng, hasSsm, floodDate], n) => {
    const profile: Profile = {
      traderName,
      businessName: `${traderName.replace("Sample: ", "Sample: Kedai ")}`,
      businessType,
      state,
      district,
      lat,
      lng,
      hasSsm,
      insured: n % 3 === 0,
      hasLoan: n % 2 === 0,
      salesDropped: true,
      floodDate,
    };
    const items = postProcess(analyseWithMock({ lang, profile, description, frames: [] }), []).map((i) => ({
      ...i,
      confirmedUnitRm: i.estUnitRm,
    }));
    const flags: Flag[] = hasRecordedFlood(state, district, floodDate)
      ? []
      : [{ kind: "no_recorded_flood", detail: "No official flood record found for this district/date — officer to verify" }];
    const at = new Date(Date.now() - (SEEDS.length - n) * 3600_000).toISOString();
    const report: Report = {
      id: `PK-S0${String(n + 1).padStart(2, "0")}`,
      channel: n % 3 === 0 ? "web" : "telegram",
      lang,
      status: "registered",
      profile,
      description,
      summary: "Sample report (seeded, simulated analysis).",
      analyzer: "mock",
      items,
      aid: matchAid(profile, items, lang),
      flags,
      consentAt: at,
      registeredAt: at,
      createdAt: at,
      updatedAt: at,
    };
    return { ...toRow(report), updated_at: at };
  });
  const { error } = await db().from("reports").insert(rows);
  if (error) throw error;
  console.log(`Seeded ${rows.length} Sample: reports.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
