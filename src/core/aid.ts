// Deterministic aid matching (BUILD-SPEC §9). NEVER call the LLM from here.
import { t, type StringKey } from "./i18n";
import { getScheme } from "./schemes";
import type { AidMatch, Eligibility, ItemCategory, Lang, LossItem, Profile } from "./types";

export function itemValue(i: LossItem): number {
  const unit = i.confirmedUnitRm ?? i.estUnitRm;
  return i.qty * unit * (i.condition === "salvageable" ? 0.3 : 1);
}

/** Σ qty × (confirmedUnitRm ?? estUnitRm) × (salvageable ? 0.3 : 1), rounded to whole ringgit. */
export function lossTotal(items: LossItem[]): number {
  return Math.round(items.reduce((sum, i) => sum + itemValue(i), 0));
}

// KUSKOP EF (Dec 2025) repair aid covers "premises, machinery or equipment", up to RM5,000 (RTM, Dec 2025).
// Fixtures (shop fittings) count as premises; stock and vehicles are excluded.
const REPAIR_CATEGORIES: ItemCategory[] = ["equipment", "fixtures", "premises"];

function match(
  schemeId: string,
  eligibility: Eligibility,
  reasonKey: StringKey,
  lang: Lang,
  opts: { missingDocKeys?: StringKey[]; estAmountRm?: number | null } = {},
): AidMatch {
  const s = getScheme(schemeId);
  if (!s) throw new Error(`Unknown scheme ${schemeId}`);
  return {
    schemeId,
    eligibility,
    reason: t(lang, reasonKey),
    reasonKey,
    missingDocs: (opts.missingDocKeys ?? []).map((k) => t(lang, k)),
    missingDocKeys: opts.missingDocKeys ?? [],
    estAmountRm: opts.estAmountRm ?? null,
    statusFlag: s.statusFlag,
    sourceUrl: s.sourceUrl,
  };
}

export function matchAid(profile: Profile, items: LossItem[], lang: Lang): AidMatch[] {
  const total = lossTotal(items);
  const repair = lossTotal(items.filter((i) => REPAIR_CATEGORIES.includes(i.category)));
  const out: AidMatch[] = [];

  // BWI — traders not eligible (as of 5 Dec 2026)
  out.push(match("bwi", "not_eligible", "aid.bwi.not_eligible", lang));

  // KUSKOP Emergency Fund
  if (total > 0) {
    out.push(
      match("kuskop_ef", "likely", "aid.kuskop_ef.likely", lang, {
        estAmountRm: Math.min(5000, repair) + (profile.salesDropped ? 5000 : 0),
        missingDocKeys: profile.hasSsm ? [] : ["doc.proof_of_business"],
      }),
    );
  } else {
    out.push(match("kuskop_ef", "not_eligible", "aid.kuskop_ef.not_eligible", lang));
  }

  // SME Bank RAFt + SME SRF — financing, SSM required
  for (const id of ["smebank_raf", "sme_srf"]) {
    out.push(
      profile.hasSsm
        ? match(id, "maybe", "aid.financing.maybe", lang)
        : match(id, "not_eligible", "aid.financing.not_eligible", lang, { missingDocKeys: ["doc.ssm"] }),
    );
  }

  // Own bank relief
  out.push(
    profile.hasLoan
      ? match("bank_relief", "likely", "aid.bank_relief.likely", lang)
      : match("bank_relief", "not_eligible", "aid.bank_relief.not_eligible", lang),
  );

  // Insurance
  out.push(
    profile.insured
      ? match("insurance", "likely", "aid.insurance.likely", lang, {
          estAmountRm: total,
          missingDocKeys: ["doc.policy"],
        })
      : match("insurance", "not_eligible", "aid.insurance.not_eligible", lang),
  );

  // Selangor state support
  out.push(
    profile.state.trim().toLowerCase() === "selangor"
      ? match("state_sel", "maybe", "aid.state_sel.maybe", lang)
      : match("state_sel", "not_eligible", "aid.state_sel.not_eligible", lang),
  );

  const rank: Record<Eligibility, number> = { likely: 0, maybe: 1, not_eligible: 2 };
  return out.sort((a, b) => rank[a.eligibility] - rank[b.eligibility]);
}
