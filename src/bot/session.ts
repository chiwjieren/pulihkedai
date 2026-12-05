// Bot sessions persisted in Supabase `sessions` (channel, chat_id) → state machine position.
import { db, must } from "../core/supabase";
import type { Lang } from "../core/types";

export type BotState =
  | "start"
  | "consent"
  | "name"
  | "business"
  | "location"
  | "flags"
  | "flood_date"
  | "media"
  | "analysing"
  | "review"
  | "aid"
  | "register"
  | "done";

export interface SessionData {
  lang?: Lang;
  flagIdx?: number;
  mediaCount?: number;
}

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
  ) as { state: BotState; report_id: string | null; data: SessionData } | null;
  return row
    ? { channel, chatId, state: row.state, reportId: row.report_id ?? undefined, data: row.data ?? {} }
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
