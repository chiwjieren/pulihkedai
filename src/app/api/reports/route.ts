import { z } from "zod";
import { createReport, listReports } from "@/core/reports";
import { handle, readJson, requireOfficer } from "@/lib/api";

const CreateBody = z.object({
  channel: z.literal("web").default("web"),
  lang: z.enum(["ms", "en", "zh"]).default("ms"),
});

// POST /api/reports → Report
export async function POST(req: Request) {
  return handle(async () => {
    const body = await readJson(req, CreateBody);
    return Response.json(await createReport(body), { status: 201 });
  });
}

// GET /api/reports?status=registered (header x-officer-passcode) → Report[]
export async function GET(req: Request) {
  return handle(async () => {
    requireOfficer(req);
    const status = z
      .enum(["draft", "analysed", "confirmed", "registered"])
      .optional()
      .parse(new URL(req.url).searchParams.get("status") ?? undefined);
    return Response.json(await listReports({ status }));
  });
}
