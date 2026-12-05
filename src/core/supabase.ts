// Server-side Supabase client (service role key). Used by both Next route handlers and the bot.
// Deliberately does NOT import "server-only" so the bot (plain Node via tsx) can use it too.
// Never import this from a "use client" component.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

export const BUCKET = process.env.SUPABASE_BUCKET || "evidence";

export function db(): SupabaseClient {
  if (typeof window !== "undefined") {
    throw new Error("src/core/supabase.ts must only run on the server");
  }
  if (!client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) {
      throw new Error("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing — copy .env.example to .env.local");
    }
    client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

/** Throw a readable error from a Supabase response. */
export function must<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data as T;
}
