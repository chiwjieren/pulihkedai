import { z } from "zod";
import { matchAid } from "@/core/aid";
import { editItems, getReport, getReportWithEvidence, NotFoundError, updateReport } from "@/core/reports";
import type { Report } from "@/core/types";
import { handle, readJson } from "@/lib/api";

const ProfilePatch = z
  .object({
    traderName: z.string().max(120),
    phone: z.string().max(30),
    businessName: z.string().max(120),
    businessType: z.enum(["runcit", "hawker", "workshop", "salon", "other"]),
    state: z.string().max(60),
    district: z.string().max(60),
    lat: z.number(),
    lng: z.number(),
    hasSsm: z.boolean(),
    insured: z.boolean(),
    hasLoan: z.boolean(),
    salesDropped: z.boolean(),
    floodDate: z.string().max(10),
  })
  .partial();

const PatchBody = z.object({
  profile: ProfilePatch.optional(),
  description: z.string().max(4000).optional(),
  lang: z.enum(["ms", "en", "zh"]).optional(),
  itemEdits: z
    .array(
      z.object({
        itemId: z.string(),
        confirmedUnitRm: z.number().min(0).optional(),
        qty: z.number().min(1).optional(),
        remove: z.boolean().optional(),
      }),
    )
    .optional(),
  /** true = "Confirm all": every remaining item gets a confirmed price, status → confirmed */
  confirmAll: z.boolean().optional(),
  consent: z.literal(true).optional(),
});

// GET /api/reports/:id → { report, evidence } (evidence with signed url)
export async function GET(_req: Request, ctx: RouteContext<"/api/reports/[id]">) {
  return handle(async () => {
    const { id } = await ctx.params;
    return Response.json(await getReportWithEvidence(id));
  });
}

// PATCH /api/reports/:id { profile?, description?, lang?, itemEdits?, confirmAll?, consent? } → Report
export async function PATCH(req: Request, ctx: RouteContext<"/api/reports/[id]">) {
  return handle(async () => {
    const { id } = await ctx.params;
    const body = await readJson(req, PatchBody);
    const current = await getReport(id);
    if (!current) throw new NotFoundError(`Report ${id} not found`);

    const patch: Partial<Report> = {};
    if (body.profile) patch.profile = { ...current.profile, ...body.profile };
    if (body.description !== undefined) patch.description = body.description;
    if (body.lang) patch.lang = body.lang;
    if (body.consent) patch.consentAt = new Date().toISOString();
    if (patch.profile && current.items.length) {
      patch.aid = matchAid(patch.profile, current.items, patch.lang ?? current.lang);
    }
    let report = Object.keys(patch).length ? await updateReport(id, patch) : current;
    if (body.itemEdits || body.confirmAll) {
      report = await editItems(id, body.itemEdits ?? [], { confirmAll: body.confirmAll });
    }
    return Response.json(report);
  });
}
