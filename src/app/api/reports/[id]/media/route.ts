import { listEvidence, MAX_FILE_BYTES, MAX_FILES_PER_REPORT, saveMedia } from "@/core/media";
import { getReport, NotFoundError } from "@/core/reports";
import type { Evidence, LiveFix, UploadKind } from "@/core/types";
import { handle, HttpError } from "@/lib/api";

const KINDS: UploadKind[] = ["photo", "video", "voice"];

// POST /api/reports/:id/media  multipart: files[] + kind → Evidence[]
export async function POST(req: Request, ctx: RouteContext<"/api/reports/[id]/media">) {
  return handle(async () => {
    const { id } = await ctx.params;
    if (!(await getReport(id))) throw new NotFoundError(`Report ${id} not found`);

    const form = await req.formData();
    const kind = String(form.get("kind") ?? "") as UploadKind;
    if (!KINDS.includes(kind)) throw new HttpError(400, "kind must be photo | video | voice");
    const files = form.getAll("files").filter((f): f is File => f instanceof File);
    const liveLat = Number(form.get("liveLat"));
    const liveLng = Number(form.get("liveLng"));
    const live: LiveFix | undefined =
      kind !== "voice" && form.has("liveLat") && Number.isFinite(liveLat) && Number.isFinite(liveLng)
        ? { lat: liveLat, lng: liveLng, source: "camera" }
        : undefined;
    if (!files.length) throw new HttpError(400, "No files");

    const existing = (await listEvidence(id)).filter((e) => e.kind !== "frame").length;
    if (existing + files.length > MAX_FILES_PER_REPORT) {
      throw new HttpError(400, `Max ${MAX_FILES_PER_REPORT} files per report`);
    }
    for (const f of files) if (f.size > MAX_FILE_BYTES) throw new HttpError(413, `${f.name} is over 20 MB`);

    const out: Evidence[] = [];
    for (const f of files) {
      // sequential on purpose: frame numbering
      out.push(...(await saveMedia(id, { buffer: Buffer.from(await f.arrayBuffer()), filename: f.name, mime: f.type || "application/octet-stream" }, kind, live)));
    }
    return Response.json(out, { status: 201 });
  });
}
