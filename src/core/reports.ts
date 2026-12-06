// Report store (Supabase). snake_case rows ↔ camelCase types via toReport / toRow.
import { matchAid } from "./aid";
import { runEvidenceChecks } from "./evidence";
import { newReportId } from "./ids";
import { listEvidence, withSignedUrls } from "./media";
import { sealReport } from "./notary";
import { withProvenance } from "./provenance";
import { db, must } from "./supabase";
import {
  EMPTY_PROFILE,
  type Channel,
  type Evidence,
  type ItemEdit,
  type Lang,
  type Report,
  type ReportStatus,
} from "./types";

type ReportRow = {
  id: string;
  channel: string;
  chat_id: string | null;
  lang: string;
  status: string;
  profile: Report["profile"];
  description: string;
  transcript: string | null;
  summary: string | null;
  water_level_cm: number | null;
  analyzer: string | null;
  items: Report["items"];
  aid: Report["aid"];
  flags: Report["flags"];
  consent_at: string | null;
  registered_at: string | null;
  notarization: Report["notarization"] | null;
  created_at: string;
  updated_at: string;
};

export function toReport(r: ReportRow): Report {
  return {
    id: r.id,
    channel: r.channel as Channel,
    chatId: r.chat_id ?? undefined,
    lang: r.lang as Lang,
    status: r.status as ReportStatus,
    profile: { ...EMPTY_PROFILE, ...r.profile },
    description: r.description,
    transcript: r.transcript ?? undefined,
    summary: r.summary ?? undefined,
    waterLevelCm: r.water_level_cm ?? undefined,
    analyzer: (r.analyzer as Report["analyzer"]) ?? undefined,
    items: r.items ?? [],
    aid: r.aid ?? [],
    flags: r.flags ?? [],
    consentAt: r.consent_at ?? undefined,
    registeredAt: r.registered_at ?? undefined,
    notarization: r.notarization ?? undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

/** Only maps keys present in the patch, so it works for partial updates. */
export function toRow(p: Partial<Report>): Partial<ReportRow> {
  const row: Partial<ReportRow> = {};
  const set = <K extends keyof ReportRow>(k: K, v: ReportRow[K]) => (row[k] = v);
  if ("id" in p) set("id", p.id!);
  if ("channel" in p) set("channel", p.channel!);
  if ("chatId" in p) set("chat_id", p.chatId ?? null);
  if ("lang" in p) set("lang", p.lang!);
  if ("status" in p) set("status", p.status!);
  if ("profile" in p) set("profile", p.profile!);
  if ("description" in p) set("description", p.description ?? "");
  if ("transcript" in p) set("transcript", p.transcript ?? null);
  if ("summary" in p) set("summary", p.summary ?? null);
  if ("waterLevelCm" in p) set("water_level_cm", p.waterLevelCm ?? null);
  if ("analyzer" in p) set("analyzer", p.analyzer ?? null);
  if ("items" in p) set("items", p.items ?? []);
  if ("aid" in p) set("aid", p.aid ?? []);
  if ("flags" in p) set("flags", p.flags ?? []);
  if ("consentAt" in p) set("consent_at", p.consentAt ?? null);
  if ("registeredAt" in p) set("registered_at", p.registeredAt ?? null);
  if ("notarization" in p) set("notarization", p.notarization ?? null);
  if ("createdAt" in p) set("created_at", p.createdAt!);
  return row;
}

export async function createReport(input: { channel: Channel; chatId?: string; lang: Lang }): Promise<Report> {
  const now = new Date().toISOString();
  const report: Report = {
    id: newReportId(),
    channel: input.channel,
    chatId: input.chatId,
    lang: input.lang,
    status: "draft",
    profile: { ...EMPTY_PROFILE },
    description: "",
    items: [],
    aid: [],
    flags: [],
    createdAt: now,
    updatedAt: now,
  };
  const row = must(await db().from("reports").insert(toRow(report)).select().single(), "createReport");
  return toReport(row as unknown as ReportRow);
}

export async function getReport(id: string): Promise<Report | null> {
  const row = must(await db().from("reports").select("*").eq("id", id).maybeSingle(), "getReport");
  return row ? toReport(row as ReportRow) : null;
}

/** Evidence comes back with signed URLs (1 h). */
export async function getReportWithEvidence(id: string): Promise<{ report: Report; evidence: Evidence[] }> {
  const report = await getReport(id);
  if (!report) throw new NotFoundError(`Report ${id} not found`);
  const evidence = withProvenance(await withSignedUrls(await listEvidence(id)), report.profile);
  return { report, evidence };
}

export async function updateReport(id: string, patch: Partial<Report>): Promise<Report> {
  const row = { ...toRow(patch), updated_at: new Date().toISOString() };
  delete row.id;
  const res = must(await db().from("reports").update(row).eq("id", id).select().maybeSingle(), "updateReport");
  if (!res) throw new NotFoundError(`Report ${id} not found`);
  return toReport(res as ReportRow);
}

export async function listReports(filter?: { status?: ReportStatus }): Promise<Report[]> {
  let q = db().from("reports").select("*").order("created_at", { ascending: false });
  if (filter?.status) q = q.eq("status", filter.status);
  const rows = must(await q, "listReports") as ReportRow[];
  return rows.map(toReport);
}

/**
 * Apply owner edits (price / qty / remove) and re-run aid. Untouched items keep their state.
 * With confirmAll, every remaining item gets confirmedUnitRm (defaults to the estimate) and status → confirmed.
 */
export async function editItems(id: string, edits: ItemEdit[], opts: { confirmAll?: boolean } = {}): Promise<Report> {
  const report = await getReport(id);
  if (!report) throw new NotFoundError(`Report ${id} not found`);
  const byId = new Map(edits.map((e) => [e.itemId, e]));
  const items = report.items
    .filter((i) => !byId.get(i.id)?.remove)
    .map((i) => {
      const e = byId.get(i.id);
      const confirmed =
        e?.confirmedUnitRm != null
          ? Math.round(e.confirmedUnitRm)
          : opts.confirmAll
            ? (i.confirmedUnitRm ?? i.estUnitRm)
            : i.confirmedUnitRm;
      return { ...i, qty: e?.qty != null ? Math.max(1, Math.round(e.qty)) : i.qty, confirmedUnitRm: confirmed };
    });
  const status: ReportStatus =
    report.status === "registered" ? "registered" : opts.confirmAll ? "confirmed" : report.status;
  return updateReport(id, { items, aid: matchAid(report.profile, items, report.lang), status });
}

/** Contract (§6): apply edits and confirm all remaining items. Status → confirmed. */
export function confirmItems(id: string, edits: ItemEdit[]): Promise<Report> {
  return editItems(id, edits, { confirmAll: true });
}

/** Requires consentAt. Runs evidence checks; seals evidence if NOTARY is set. */
export async function registerReport(id: string): Promise<Report> {
  const report = await getReport(id);
  if (!report) throw new NotFoundError(`Report ${id} not found`);
  if (!report.consentAt) throw new Error("Consent required before registering");
  const flags = await runEvidenceChecks(report);
  let notarization = report.notarization;
  if (process.env.NOTARY && !notarization) {
    try {
      notarization = await sealReport(report.id);
    } catch (err) {
      console.error("[notary] sealing failed, registering without seal:", err);
    }
  }
  return updateReport(id, {
    flags,
    notarization,
    status: "registered",
    registeredAt: new Date().toISOString(),
  });
}

export class NotFoundError extends Error {}
