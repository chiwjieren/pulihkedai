// Evidence integrity checks (BUILD-SPEC §10). Wording: "officer to verify" — never "fraud".
import { FLOOD_EVENTS } from "./floodEvents";
import { t } from "./i18n";
import { listEvidence } from "./media";
import { provenanceSummary } from "./provenance";
import { db, must } from "./supabase";
import type { Flag, Report } from "./types";

const DAY = 24 * 60 * 60 * 1000;
const norm = (s: string) => s.trim().toLowerCase();

export function hasRecordedFlood(state: string, district: string, floodDate: string): boolean {
  const d = Date.parse(floodDate);
  if (isNaN(d)) return false;
  return FLOOD_EVENTS.some(
    (e) =>
      norm(e.state) === norm(state) &&
      norm(e.district) === norm(district) &&
      d >= Date.parse(e.from) - 3 * DAY &&
      d <= Date.parse(e.to) + 3 * DAY,
  );
}

export async function runEvidenceChecks(report: Report): Promise<Flag[]> {
  const flags: Flag[] = [];
  const evidence = await listEvidence(report.id);
  const rows = evidence.map((e) => ({ sha256: e.sha256, captured_at: e.capturedAt ?? null, kind: e.kind }));

  // 1. Duplicate media in another report
  const shas = [...new Set(rows.map((r) => r.sha256))];
  if (shas.length) {
    const dups = must(
      await db().from("evidence").select("report_id").in("sha256", shas).neq("report_id", report.id),
      "duplicate check",
    ) as { report_id: string }[];
    const others = [...new Set(dups.map((d) => d.report_id))];
    if (others.length) {
      const vars = { other: others.join(", ") };
      flags.push({ kind: "duplicate_media", detail: t(report.lang, "flag.duplicate_media", vars), vars });
    }
  }

  // 2. EXIF date earlier than floodDate − 1 day
  const flood = Date.parse(report.profile.floodDate);
  if (!isNaN(flood)) {
    const early = rows
      .map((r) => r.captured_at)
      .filter((c): c is string => !!c)
      .find((c) => Date.parse(c) < flood - DAY);
    if (early) {
      const vars = { captured: early.slice(0, 10), flood: report.profile.floodDate };
      flags.push({ kind: "date_mismatch", detail: t(report.lang, "flag.date_mismatch", vars), vars });
    }
  }

  // 3. No recorded flood for district/date (S3)
  const p = report.profile;
  if (p.state && p.district && p.floodDate && !hasRecordedFlood(p.state, p.district, p.floodDate)) {
    flags.push({ kind: "no_recorded_flood", detail: t(report.lang, "flag.no_recorded_flood") });
  }

  // 4. Low confidence: > 50% of items are low confidence
  const low = report.items.filter((i) => i.confidence === "low").length;
  if (report.items.length && low / report.items.length > 0.5) {
    flags.push({ kind: "low_confidence", detail: t(report.lang, "flag.low_confidence") });
  }

  // 5. Capture provenance: originals with no capture time/GPS, or time/place that contradicts the claim
  const prov = provenanceSummary(evidence, report.profile);
  if (prov.unverified > 0) {
    const vars = { n: String(prov.unverified), total: String(prov.total) };
    flags.push({ kind: "unverified_capture", detail: t(report.lang, "flag.unverified_capture", vars), vars });
  }

  return flags;
}
