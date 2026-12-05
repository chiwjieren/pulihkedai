// Preflight: is this laptop ready? Run: pnpm doctor
// Checks env vars, Supabase tables + private bucket (write/read/delete), Gemini model, Telegram token,
// notary key, ffmpeg, fonts. Prints only key NAMES, never values.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { generateText } from "ai";
import { google } from "@ai-sdk/google";
import ffmpegPath from "ffmpeg-static";
import { BUCKET, db } from "../src/core/supabase";
import { signTimestamp, verifyTimestamp } from "../src/core/notary/timestamp";

let bad = 0;
const ok = (m: string) => console.log(`✅ ${m}`);
const fail = (m: string) => (bad++, console.log(`❌ ${m}`));
const warn = (m: string) => console.log(`⚠️  ${m}`);
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

async function main() {
  console.log("— env —");
  for (const k of ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "PUBLIC_BASE_URL", "OFFICER_PASSCODE"]) {
    if (process.env[k]) ok(k);
    else fail(`${k} missing`);
  }
  for (const k of ["GOOGLE_GENERATIVE_AI_API_KEY", "TELEGRAM_BOT_TOKEN"]) {
    if (process.env[k]) ok(k);
    else warn(`${k} missing`);
  }
  for (const k of Object.keys(process.env).filter((k) => k.startsWith("NEXT_PUBLIC_"))) {
    if (/KEY|TOKEN|SECRET|PASS/i.test(k)) fail(`${k} looks like a secret exposed to the browser`);
  }

  console.log("— supabase —");
  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    for (const table of ["reports", "evidence", "sessions"]) {
      const { error } = await db().from(table).select("*", { head: true, count: "exact" }).limit(1);
      if (error) fail(`table ${table}: ${error.message} — run supabase/schema.sql`);
      else ok(`table ${table}`);
    }
    const { data: bucket, error } = await db().storage.getBucket(BUCKET);
    if (error || !bucket) fail(`bucket "${BUCKET}": ${error?.message ?? "missing"} — run supabase/schema.sql`);
    else if (bucket.public) fail(`bucket "${BUCKET}" is PUBLIC — make it private`);
    else {
      ok(`bucket "${BUCKET}" (private)`);
      const p = `_doctor/${Date.now()}.txt`;
      try {
        const up = await db().storage.from(BUCKET).upload(p, Buffer.from("ok"), { contentType: "text/plain" });
        if (up.error) throw up.error;
        const signed = await db().storage.from(BUCKET).createSignedUrl(p, 60);
        if (signed.error) throw signed.error;
        const res = await fetch(signed.data.signedUrl);
        if (!res.ok || (await res.text()) !== "ok") throw new Error(`signed URL fetch ${res.status}`);
        ok("storage upload → signed URL → download");
      } catch (e) {
        fail(`storage round trip: ${msg(e)}`);
      } finally {
        await db().storage.from(BUCKET).remove([p]);
      }
    }
  }

  console.log("— ai —");
  const model = process.env.GEMINI_MODEL || "gemini-3.8-flash";
  if (process.env.ANALYZER === "mock") warn("ANALYZER=mock — real AI disabled");
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    try {
      const t0 = Date.now();
      const { text } = await generateText({
        model: google(model),
        prompt: "Reply with the single word OK.",
        abortSignal: AbortSignal.timeout(20_000),
      });
      ok(`${model} replied "${text.trim().slice(0, 20)}" in ${Date.now() - t0} ms`);
    } catch (e) {
      fail(`${model}: ${msg(e)}`);
    }
  } else warn("no Gemini key — analyzer will use mock");

  console.log("— telegram —");
  if (process.env.TELEGRAM_BOT_TOKEN) {
    try {
      const r = (await (await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/getMe`)).json()) as {
        ok: boolean;
        result?: { username: string };
        description?: string;
      };
      if (r.ok) ok(`bot @${r.result?.username}`);
      else fail(`Telegram: ${r.description}`);
    } catch (e) {
      fail(`Telegram: ${msg(e)}`);
    }
  }

  console.log("— notary / local —");
  if (process.env.NOTARY) {
    try {
      const at = new Date().toISOString();
      if (!verifyTimestamp("abc", at, signTimestamp("abc", at))) throw new Error("verify failed");
      ok(`NOTARY=${process.env.NOTARY}, signing key valid`);
    } catch (e) {
      fail(`NOTARY_SIGNING_KEY: ${msg(e)} — generate: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`);
    }
  } else warn("NOTARY empty — evidence sealing off");
  try {
    execFileSync(ffmpegPath as unknown as string, ["-version"]);
    ok("ffmpeg");
  } catch (e) {
    fail(`ffmpeg: ${msg(e)} — pnpm rebuild ffmpeg-static`);
  }
  for (const f of ["NotoSans-Regular.ttf", "NotoSans-Bold.ttf", "NotoSansSC-Regular.otf"]) {
    if (!existsSync(path.join("assets", "fonts", f))) fail(`font ${f} missing`);
  }
  ok("fonts checked");

  console.log(bad ? `\n${bad} problem(s) — fix before demo.` : "\nAll good.");
  process.exit(bad ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
