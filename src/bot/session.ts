// Bot sessions persisted in Supabase `sessions` (channel, chat_id) → state machine position.
import { z } from "zod";
import { db, must } from "../core/supabase";

export type BotState =
  | "start"
  | "consent"
  | "name"
  | "business"
  | "location"
  | "location_state"
  | "location_district"
  | "flags"
  | "flood_date"
  | "media"
  | "analysing"
  | "review"
  | "aid"
  | "register"
  | "deliver_pdf"
  | "deliver_link"
  | "done";

const SessionDataSchema = z.object({
  lang: z.enum(["ms", "en", "zh"]).optional().catch(undefined),
  callbackScope: z.string().optional().catch(undefined),
  flagIdx: z.number().int().min(0).max(3).optional().catch(undefined),
  mediaIds: z.array(z.string()).optional().catch(undefined),
  pendingMedia: z.object({
    id: z.string(),
    digest: z.string(),
    priorCopies: z.number().int().min(0),
    kind: z.enum(["photo", "video", "voice"]).optional(),
    requiresFrame: z.boolean().optional(),
    caption: z.string().optional(),
    description: z.string().optional(),
  }).optional().catch(undefined),
  registration: z.enum(["accepted", "declined"]).optional().catch(undefined),
  // Current location shared at the media step; photos sent soon after are stamped "on site".
  siteFix: z.object({ lat: z.number(), lng: z.number(), at: z.number() }).optional().catch(undefined),
}).catch({});

export type SessionData = z.infer<typeof SessionDataSchema>;

export interface Session {
  channel: string;
  chatId: string;
  state: BotState;
  reportId?: string;
  data: SessionData;
}

export async function getSession(channel: string, chatId: string): Promise<Session> {
  const row = must(
    await db().from("sessions").select("*").eq("channel", channel).eq("chat_id", chatId).maybeSingle(),
    "getSession",
  ) as { state: BotState; report_id: string | null; data: unknown } | null;
  return row
    ? { channel, chatId, state: row.state, reportId: row.report_id ?? undefined, data: SessionDataSchema.parse(row.data ?? {}) }
    : { channel, chatId, state: "start", data: {} };
}

export async function saveSession(s: Session): Promise<void> {
  must(
    await db().from("sessions").upsert({
      channel: s.channel,
      chat_id: s.chatId,
      state: s.state,
      report_id: s.reportId ?? null,
      data: s.data,
      updated_at: new Date().toISOString(),
    }),
    "saveSession",
  );
}

export async function clearSession(channel: string, chatId: string): Promise<void> {
  must(await db().from("sessions").delete().eq("channel", channel).eq("chat_id", chatId), "clearSession");
}
