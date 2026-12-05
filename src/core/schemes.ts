// Hand-checked aid schemes (BUILD-SPEC §9). Status flags are shown to traders VERBATIM.
// Aid matching never uses the LLM — see aid.ts.
//
// TODO(B2): fill every `sourceUrl` with the exact article URL you checked. Do NOT invent URLs;
// leave "" until a human has opened the page. `sourceNote` is the citation shown meanwhile.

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
    sourceUrl: "",
    sourceNote: "NST, 19 Nov 2026",
    checkedOn: "2026-12-05",
  },
  {
    id: "kuskop_ef",
    name: { ms: "Dana Kecemasan KUSKOP (SME Corp)", en: "KUSKOP Emergency Fund (SME Corp)", zh: "KUSKOP 紧急基金 (SME Corp)" },
    statusFlag:
      "Last activated Dec 2025 (SMEs, informal businesses, individuals); 2026 status unconfirmed — check with SME Corp",
    sourceUrl: "",
    sourceNote: "The Sun / Bernama, Dec 2025",
    checkedOn: "2026-12-05",
  },
  {
    id: "smebank_raf",
    name: {
      ms: "SME Bank Relief & Adaptation Facility (RAFt)",
      en: "SME Bank Relief & Adaptation Facility (RAFt)",
      zh: "SME Bank 援助与适应融资 (RAFt)",
    },
    statusFlag: "Financing (loan); terms to confirm with SME Bank",
    sourceUrl: "",
    sourceNote: "The Sun / Bernama, Dec 2025",
    checkedOn: "2026-12-05",
  },
  {
    id: "sme_srf",
    name: {
      ms: "SME Stabilisation Relief Facility (RM5bn, 18 bank)",
      en: "SME Stabilisation Relief Facility (RM5bn, via 18 banks)",
      zh: "中小企业稳定援助融资 (RM50亿, 18家银行)",
    },
    statusFlag: "Open until 31 Dec 2026 or until fully used; general financing, not flood-specific",
    sourceUrl: "",
    sourceNote: "Business Today, 17 May 2026",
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
