import { analyseReport } from "@/core/analyzer";
import { handle } from "@/lib/api";

export const maxDuration = 90;

// POST /api/reports/:id/analyse → Report (falls back to mock; check report.analyzer)
export async function POST(_req: Request, ctx: RouteContext<"/api/reports/[id]/analyse">) {
  return handle(async () => {
    const { id } = await ctx.params;
    return Response.json(await analyseReport(id));
  });
}
