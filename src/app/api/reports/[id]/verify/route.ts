// S4 — Builder 3. GET → { ok, rootHash, recomputed, method, ref, at }
import { verifyReport } from "@/core/notary";
import { getReport, NotFoundError } from "@/core/reports";
import { handle, HttpError } from "@/lib/api";

export async function GET(_req: Request, ctx: RouteContext<"/api/reports/[id]/verify">) {
  return handle(async () => {
    const { id } = await ctx.params;
    const report = await getReport(id);
    if (!report) throw new NotFoundError(`Report ${id} not found`);
    if (!report.notarization) throw new HttpError(409, "Evidence not sealed");
    return Response.json(await verifyReport(id, report.notarization), {
      headers: { "Cache-Control": "no-store" },
    });
  });
}
