// Deterministic aid matching (BUILD-SPEC §9). NEVER call the LLM from here.
import { t } from "./i18n";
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

// TODO(B2): confirm with the KUSKOP EF terms which categories count as "repair-type" losses.
const REPAIR_CATEGORIES: ItemCategory[] = ["equipment", "fixtures", "premises"];

function match(
  schemeId: string,
  eligibility: Eligibility,
  reason: string,
  opts: { missingDocs?: string[]; estAmountRm?: number | null } = {},
): AidMatch {
  const s = getScheme(schemeId);
  if (!s) throw new Error(`Unknown scheme ${schemeId}`);
  return {
    schemeId,
    eligibility,
    reason,
    missingDocs: opts.missingDocs ?? [],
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
  out.push(match("bwi", "not_eligible", t(lang, "aid.bwi.not_eligible")));

  // KUSKOP Emergency Fund
  if (total > 0) {
    out.push(
      match("kuskop_ef", "likely", t(lang, "aid.kuskop_ef.likely"), {
        estAmountRm: Math.min(5000, repair) + (profile.salesDropped ? 5000 : 0),
        missingDocs: profile.hasSsm ? [] : [t(lang, "doc.proof_of_business")],
      }),
    );
  } else {
    out.push(match("kuskop_ef", "not_eligible", t(lang, "aid.kuskop_ef.not_eligible")));
  }

  // SME Bank RAFt + SME SRF — financing, SSM required
  for (const id of ["smebank_raf", "sme_srf"]) {
    out.push(
      profile.hasSsm
        ? match(id, "maybe", t(lang, "aid.financing.maybe"))
        : match(id, "not_eligible", t(lang, "aid.financing.not_eligible"), { missingDocs: [t(lang, "doc.ssm")] }),
    );
  }

  // Own bank relief
  out.push(
    profile.hasLoan
      ? match("bank_relief", "likely", t(lang, "aid.bank_relief.likely"))
      : match("bank_relief", "not_eligible", t(lang, "aid.bank_relief.not_eligible")),
  );

  // Insurance
  out.push(
    profile.insured
      ? match("insurance", "likely", t(lang, "aid.insurance.likely"), {
          estAmountRm: total,
          missingDocs: [t(lang, "doc.policy")],
        })
      : match("insurance", "not_eligible", t(lang, "aid.insurance.not_eligible")),
  );

  // Selangor state support
  out.push(
    profile.state.trim().toLowerCase() === "selangor"
      ? match("state_sel", "maybe", t(lang, "aid.state_sel.maybe"))
      : match("state_sel", "not_eligible", t(lang, "aid.state_sel.not_eligible")),
  );

  const rank: Record<Eligibility, number> = { likely: 0, maybe: 1, not_eligible: 2 };
  return out.sort((a, b) => rank[a.eligibility] - rank[b.eligibility]);
}
