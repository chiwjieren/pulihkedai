// Route-handler helpers: friendly JSON errors + officer passcode gate.
import "server-only";
import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { NotFoundError } from "@/core/reports";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Wrap every route handler body. Always request-time (never prerendered); maps errors to JSON. */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  await connection();
  try {
    return await fn();
  } catch (err) {
    unstable_rethrow(err); // let Next.js internal errors (prerender bailout, notFound...) through
    if (err instanceof HttpError) return Response.json({ error: err.message }, { status: err.status });
    if (err instanceof NotFoundError) return Response.json({ error: err.message }, { status: 404 });
    if (err instanceof z.ZodError) {
      return Response.json({ error: "Invalid request", issues: err.issues }, { status: 400 });
    }
    console.error("[api]", err);
    return Response.json({ error: err instanceof Error ? err.message : "Server error" }, { status: 500 });
  }
}

export function requireOfficer(req: Request) {
  const expected = process.env.OFFICER_PASSCODE;
  const given = req.headers.get("x-officer-passcode") ?? new URL(req.url).searchParams.get("p");
  if (!expected || given !== expected) throw new HttpError(401, "Officer passcode required");
}

export async function readJson<T>(req: Request, schema: z.ZodType<T>): Promise<T> {
  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    /* empty body */
  }
  return schema.parse(body);
}
