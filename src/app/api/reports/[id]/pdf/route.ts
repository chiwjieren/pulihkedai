import { renderReportPdf } from "@/core/pdf/ReportPdf";
import { handle } from "@/lib/api";

// GET /api/reports/:id/pdf → application/pdf
export async function GET(_req: Request, ctx: RouteContext<"/api/reports/[id]/pdf">) {
  return handle(async () => {
    const { id } = await ctx.params;
    const pdf = await renderReportPdf(id);
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="PulihKedai-${id}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  });
}
