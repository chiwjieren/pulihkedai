// Server-generated PDF report (@react-pdf/renderer). renderReportPdf(id) → Buffer.
import path from "node:path";
import { Document, Font, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { itemValue, lossTotal } from "../aid";
import { BUSINESS_LABELS, formatRm, t } from "../i18n";
import { downloadEvidence, listEvidence } from "../media";
import { provenanceSummary, withProvenance } from "../provenance";
import { getReport, NotFoundError } from "../reports";
import { getScheme } from "../schemes";
import type { Evidence, Report } from "../types";

const FONT_DIR = path.join(process.cwd(), "assets", "fonts");
let fontsRegistered = false;
function registerFonts() {
  if (fontsRegistered) return;
  Font.register({
    family: "NotoSans",
    fonts: [
      { src: path.join(FONT_DIR, "NotoSans-Regular.ttf") },
      { src: path.join(FONT_DIR, "NotoSans-Bold.ttf"), fontWeight: "bold" },
    ],
  });
  Font.register({ family: "NotoSansSC", src: path.join(FONT_DIR, "NotoSansSC-Regular.otf") });
  Font.registerHyphenationCallback((word) => [word]); // don't hyphenate BM / split CJK oddly
  fontsRegistered = true;
}

const GREEN = "#1f5f3f";
const s = StyleSheet.create({
  page: { padding: 32, fontSize: 9.5, color: "#1c1c1c", backgroundColor: "#fffdf7" },
  h1: { fontSize: 18, fontWeight: "bold", color: GREEN },
  h2: { fontSize: 12, fontWeight: "bold", color: GREEN, marginTop: 14, marginBottom: 6 },
  muted: { color: "#6b6b6b" },
  row: { flexDirection: "row" },
  badge: { padding: "3 6", borderRadius: 4, backgroundColor: "#fdecc8", color: "#7a4b00", marginTop: 6, alignSelf: "flex-start" },
  th: { flexDirection: "row", borderBottom: `1 solid ${GREEN}`, paddingBottom: 3, fontWeight: "bold" },
  tr: { flexDirection: "row", borderBottom: "0.5 solid #ddd", paddingVertical: 3 },
  thumb: { width: 82, height: 62, objectFit: "cover", marginRight: 6, marginBottom: 14 },
  card: { border: "0.5 solid #ccc", borderRadius: 4, padding: 6, marginBottom: 5 },
  footer: { position: "absolute", bottom: 18, left: 32, right: 32, fontSize: 8, color: "#6b6b6b", textAlign: "center" },
});

function ReportPdf({ report, frames, evidence }: { report: Report; frames: { idx: number; data: Buffer }[]; evidence: Evidence[] }) {
  const L = report.lang;
  const p = report.profile;
  const total = lossTotal(report.items);
  return (
    <Document title={`${report.id} — ${t(L, "pdf.title")}`} author="PulihKedai">
      <Page size="A4" style={{ ...s.page, fontFamily: ["NotoSans", "NotoSansSC"] }}>
        <View style={[s.row, { justifyContent: "space-between" }]}>
          <View>
            <Text style={s.h1}>{t(L, "pdf.title")}</Text>
            <Text style={s.muted}>PulihKedai · {report.id} · {report.createdAt.slice(0, 10)}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text>{p.traderName}{p.businessName ? ` — ${p.businessName}` : ""}</Text>
            <Text style={s.muted}>{BUSINESS_LABELS[p.businessType]?.[L]} · {p.district}, {p.state}</Text>
            <Text style={s.muted}>Flood: {p.floodDate || "-"} · {t(L, "label.status")}: {report.status}</Text>
          </View>
        </View>
        {report.analyzer === "mock" && <Text style={s.badge}>{t(L, "pdf.simulated")}</Text>}

        {report.summary && <Text style={{ marginTop: 10 }}>{report.summary}</Text>}
        {report.waterLevelCm != null && (
          <Text style={s.muted}>{t(L, "label.waterLevel")}: ~{report.waterLevelCm} cm</Text>
        )}

        {frames.length > 0 && (
          <View style={[s.row, { flexWrap: "wrap", marginTop: 10 }]}>
            {frames.map((f) => (
              <View key={f.idx}>
                {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt */}
                <Image style={s.thumb} src={{ data: f.data, format: "jpg" }} />
                <Text style={[s.muted, { fontSize: 7, marginTop: -12 }]}>{t(L, "label.frame")} {f.idx}</Text>
              </View>
            ))}
          </View>
        )}

        <Text style={s.h2}>{t(L, "label.items")}</Text>
        <View style={s.th}>
          <Text style={{ width: 18 }}>#</Text>
          <Text style={{ flex: 1 }}>Item</Text>
          <Text style={{ width: 50 }}>Qty</Text>
          <Text style={{ width: 62 }}>Condition</Text>
          <Text style={{ width: 50 }}>Frames</Text>
          <Text style={{ width: 60, textAlign: "right" }}>RM/unit</Text>
          <Text style={{ width: 64, textAlign: "right" }}>RM</Text>
        </View>
        {report.items.map((i, n) => (
          <View key={i.id} style={s.tr} wrap={false}>
            <Text style={{ width: 18 }}>{n + 1}</Text>
            <Text style={{ flex: 1 }}>{i.name}</Text>
            <Text style={{ width: 50 }}>{i.qty} {i.unit}</Text>
            <Text style={{ width: 62 }}>{i.condition}</Text>
            <Text style={{ width: 50 }}>{i.evidenceFrames.join(", ") || "-"}</Text>
            <Text style={{ width: 60, textAlign: "right" }}>
              {i.confirmedUnitRm ?? i.estUnitRm}{i.confirmedUnitRm == null ? "*" : ""}
            </Text>
            <Text style={{ width: 64, textAlign: "right" }}>{formatRm(itemValue(i))}</Text>
          </View>
        ))}
        <View style={[s.row, { justifyContent: "flex-end", marginTop: 6 }]}>
          <Text style={{ fontWeight: "bold" }}>{t(L, "label.total")}: {formatRm(total)}</Text>
        </View>
        <Text style={[s.muted, { fontSize: 7.5 }]}>* estimate not yet confirmed by owner · salvageable items counted at 30%</Text>

        <Text style={s.h2}>{t(L, "label.aid")}</Text>
        {report.aid.map((a) => (
          <View key={a.schemeId} style={s.card} wrap={false}>
            <Text style={{ fontWeight: "bold" }}>
              {getScheme(a.schemeId)?.name[L] ?? a.schemeId} — {t(L, `eligibility.${a.eligibility}`)}
              {a.estAmountRm != null ? ` · ~${formatRm(a.estAmountRm)}` : ""}
            </Text>
            <Text>{a.reason}</Text>
            <Text style={s.muted}>{t(L, "label.status")}: {a.statusFlag}</Text>
            {a.missingDocs.length > 0 && (
              <Text style={s.muted}>{t(L, "label.missingDocs")}: {a.missingDocs.join("; ")}</Text>
            )}
            <Text style={[s.muted, { fontSize: 7.5 }]}>
              {t(L, "label.source")}: {a.sourceUrl || getScheme(a.schemeId)?.sourceNote}
            </Text>
          </View>
        ))}

        {report.flags.length > 0 && (
          <>
            <Text style={s.h2}>{t(L, "label.flags")}</Text>
            {report.flags.map((f, n) => (
              <Text key={n} style={{ color: "#9b1c1c" }}>• {f.detail}</Text>
            ))}
          </>
        )}

        <Text style={s.h2}>{t(L, "label.evidence")}</Text>
        {(() => {
          const p = provenanceSummary(evidence, report.profile);
          return p.total > 0 ? (
            <Text style={{ fontSize: 8.5, marginBottom: 2 }}>
              {t(L, "label.provenance", { verified: String(p.verified), total: String(p.total) })}
            </Text>
          ) : null;
        })()}
        {withProvenance(evidence, report.profile).map((e) => (
          <Text key={e.id} style={[s.muted, { fontSize: 7.5 }]}>
            {e.trust ? `[${t(L, `trust.${e.trust}`)}] ` : ""}
            {e.kind} · sha256 {e.sha256.slice(0, 16)}… · {e.sizeKb} KB · {e.capturedAt?.slice(0, 16).replace("T", " ") ?? "no capture time"}
            {e.trust ? ` · ${e.gpsLat != null && e.gpsLng != null ? `GPS ${e.gpsLat.toFixed(4)}, ${e.gpsLng.toFixed(4)}` : "no GPS"}` : ""}
            {e.captureSource === "site" ? " · sent on site" : e.captureSource === "camera" ? " · in-app camera" : ""}
          </Text>
        ))}
        {report.notarization && (
          <Text style={[s.muted, { fontSize: 7.5, marginTop: 4 }]}>
            Evidence sealed {report.notarization.at.slice(0, 16).replace("T", " ")} · root {report.notarization.rootHash.slice(0, 16)}…
          </Text>
        )}

        <Text style={s.footer} fixed>{t(L, "pdf.footer")}</Text>
      </Page>
    </Document>
  );
}

export async function renderReportPdf(reportId: string): Promise<Buffer> {
  registerFonts();
  const report = await getReport(reportId);
  if (!report) throw new NotFoundError(`Report ${reportId} not found`);
  const all = await listEvidence(reportId);
  const frameEv = all.filter((e) => e.kind === "frame").sort((a, b) => (a.frameIndex ?? 0) - (b.frameIndex ?? 0));
  const frames = await Promise.all(
    frameEv.slice(0, 8).map(async (e) => ({ idx: e.frameIndex ?? 0, data: await downloadEvidence(e) })),
  );
  return renderToBuffer(<ReportPdf report={report} frames={frames} evidence={all.filter((e) => e.kind !== "frame")} />);
}

/** For local testing without Supabase (scripts/smoke.ts). */
export async function renderReportPdfFrom(report: Report): Promise<Buffer> {
  registerFonts();
  return renderToBuffer(<ReportPdf report={report} frames={[]} evidence={[]} />);
}
