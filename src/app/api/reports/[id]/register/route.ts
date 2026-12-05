import { z } from "zod";
import { registerReport, updateReport } from "@/core/reports";
import { handle, readJson } from "@/lib/api";

// POST /api/reports/:id/register { consent: true } → Report
export async function POST(req: Request, ctx: RouteContext<"/api/reports/[id]/register">) {
  return handle(async () => {
    const { id } = await ctx.params;
    await readJson(req, z.object({ consent: z.literal(true) }));
    await updateReport(id, { consentAt: new Date().toISOString() });
    return Response.json(await registerReport(id));
  });
}
