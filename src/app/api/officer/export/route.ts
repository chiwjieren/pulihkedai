import { lossTotal } from "@/core/aid";
import { listReports } from "@/core/reports";
import { handle, requireOfficer } from "@/lib/api";

const esc = (v: unknown) => {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

// GET /api/officer/export (passcode header or ?p=) → CSV of registered reports
export async function GET(req: Request) {
  return handle(async () => {
    requireOfficer(req);
    const reports = await listReports({ status: "registered" });
    const header = [
      "id", "trader", "phone", "business_name", "business_type", "state", "district", "flood_date",
      "total_loss_rm", "items", "has_ssm", "insured", "has_loan", "sales_dropped", "flags", "analyzer",
      "channel", "registered_at",
    ];
    const lines = reports.map((r) =>
      [
        r.id, r.profile.traderName, r.profile.phone, r.profile.businessName, r.profile.businessType,
        r.profile.state, r.profile.district, r.profile.floodDate, lossTotal(r.items), r.items.length,
        r.profile.hasSsm, r.profile.insured, r.profile.hasLoan, r.profile.salesDropped,
        r.flags.map((f) => f.kind).join("|"), r.analyzer, r.channel, r.registeredAt,
      ].map(esc).join(","),
    );
    const csv = "﻿" + [header.join(","), ...lines].join("\n"); // BOM so Sheets/Excel read 中文
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="pulihkedai-register-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  });
}
