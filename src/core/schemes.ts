// Hand-checked aid schemes (BUILD-SPEC §9). Status flags are shown to traders VERBATIM.
// Aid matching never uses the LLM — see aid.ts.
//
// `sourceUrl` = the article each status flag was checked against (see the team's evidence list, 5 Dec 2026).
// Do NOT invent URLs; leave "" when there is no public page (own bank, own policy).

export interface Scheme {
  id: string;
  name: { ms: string; en: string; zh: string };
  statusFlag: string;
  sourceUrl: string;
  sourceNote: string;
  checkedOn: string; // ISO date
}

export const SCHEMES: Scheme[] = [
  {
    id: "bwi",
    name: { ms: "Bantuan Wang Ihsan (BWI)", en: "Bantuan Wang Ihsan (BWI)", zh: "Bantuan Wang Ihsan (BWI) 慰问金" },
    statusFlag: "Traders not eligible as of 5 Dec 2026; extension proposed 19 Nov 2026, not yet approved",
    sourceUrl: "https://www.nst.com.my/news/nation/2026/11/1581260/zahid-propose-flood-aid-affected-small-traders",
    sourceNote: "NST, 19 Nov 2026",
    checkedOn: "2026-12-05",
  },
  {
    id: "kuskop_ef",
    name: { ms: "Dana Kecemasan KUSKOP (SME Corp)", en: "KUSKOP Emergency Fund (SME Corp)", zh: "KUSKOP 紧急基金 (SME Corp)" },
    statusFlag:
      "Last activated Dec 2025 (SMEs, informal businesses, individuals); 2026 status unconfirmed — check with SME Corp",
    sourceUrl: "https://berita.rtm.gov.my/nasional/senarai-berita-nasional/senarai-artikel/kuskop-gerakkan-inisiatif-bantu-usahawan-dan-koperasi-terjejas-banjir",
    sourceNote: "RTM, Dec 2025",
    checkedOn: "2026-12-05",
  },
  {
    id: "smebank_raf",
    name: {
      ms: "SME Bank Relief & Adaptation Facility (RAFt)",
      en: "SME Bank Relief & Adaptation Facility (RAFt)",
      zh: "SME Bank 援助与适应融资 (RAFt)",
    },
    statusFlag:
      "Financing (loan) for businesses in NADMA-declared flood districts; apply within 12 months of the declaration; terms to confirm with SME Bank",
    sourceUrl: "https://www.thestar.com.my/business/business-news/2025/12/03/sme-bank-activates-flood-relief-support-for-msmes-nationwide",
    sourceNote: "The Star, 3 Dec 2025",
    checkedOn: "2026-12-05",
  },
  {
    id: "sme_srf",
    name: {
      ms: "SME Stabilisation Relief Facility (RM5bn, 20 bank)",
      en: "SME Stabilisation Relief Facility (RM5bn, via 20 banks)",
      zh: "中小企业稳定援助融资 (RM50亿, 20家银行)",
    },
    statusFlag: "Open until 31 Dec 2026 or until fully used; general financing (not flood-specific), via 20 banks",
    sourceUrl: "https://www.bnm.gov.my/-/sme-srf",
    sourceNote: "BNM; Bernama, 30 May 2026",
    checkedOn: "2026-12-05",
  },
  {
    id: "bank_relief",
    name: { ms: "Bantuan banjir bank anda", en: "Your bank's flood relief", zh: "您银行的水灾援助" },
    statusFlag: "Moratorium/restructuring at the bank's discretion",
    sourceUrl: "",
    sourceNote: "Your own bank",
    checkedOn: "2026-12-05",
  },
  {
    id: "insurance",
    name: { ms: "Tuntutan insurans kebakaran/banjir", en: "Fire/flood insurance claim", zh: "火灾/水灾保险索赔" },
    statusFlag: "Only if your policy covers flood",
    sourceUrl: "",
    sourceNote: "Your insurance policy",
    checkedOn: "2026-12-05",
  },
  {
    id: "state_sel",
    name: { ms: "Bantuan peniaga Selangor", en: "Selangor trader support", zh: "雪兰莪州商贩援助" },
    statusFlag: "Under consideration (16 Nov 2026); not finalised",
    sourceUrl:
      "https://www.businesstoday.com.my/2026/11/16/selangor-mulls-additional-aid-for-hawkers-and-traders-hit-by-floods/",
    sourceNote: "Business Today, 16 Nov 2026",
    checkedOn: "2026-12-05",
  },
];

export function getScheme(id: string): Scheme | undefined {
  return SCHEMES.find((s) => s.id === id);
}
