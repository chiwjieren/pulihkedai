// Read-only checks. Never prints credentials or writes Supabase records.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import ffmpegPath from "ffmpeg-static";
import { checkDemoConfig, fetchSupabase, type Check } from "./demo-config";

const args = new Set(process.argv.slice(2));
const live = args.has("--live");
const checks: Check[] = [];
const add = (status: Check["status"], name: string, detail: string) => checks.push({ status, name, detail });

async function probe(name: string, action: () => Promise<string | { status: "fail"; detail: string }>) {
  try {
    const result = await action();
    if (typeof result === "string") add("pass", name, result);
    else add(result.status, name, result.detail);
  }
  catch { add("fail", name, "Check failed. Check credentials, service availability and network; response details withheld."); }
}

async function main() {
  const major = Number(process.versions.node.split(".")[0]);
  add(major >= 22 ? "pass" : "fail", "Node.js", `Detected ${process.versions.node}; requires 22+.`);
  add(existsSync(".env.local") ? "pass" : "fail", ".env.local", "Keep credentials in this ignored file, never in chat or git.");
  checks.push(...checkDemoConfig(process.env, args.has("--demo")));
  for (const font of ["NotoSans-Regular.ttf", "NotoSans-Bold.ttf", "NotoSansSC-Regular.otf"]) {
    add(existsSync(path.join("assets", "fonts", font)) ? "pass" : "fail", `PDF font ${font}`, "Required for PDF rendering, including Chinese.");
  }
  try {
    if (!ffmpegPath) throw new Error("unavailable");
    execFileSync(ffmpegPath, ["-version"], { stdio: "pipe", timeout: 10_000 });
    add("pass", "FFmpeg", "Bundled binary runs.");
  } catch {
    add("fail", "FFmpeg", "Bundled binary unavailable. Run pnpm rebuild ffmpeg-static and retry.");
  }
  try {
    execFileSync("cloudflared", ["--version"], { stdio: "pipe", timeout: 10_000, windowsHide: true });
    add("pass", "cloudflared", "Installed. Start a tunnel separately and update PUBLIC_BASE_URL.");
  } catch {
    add(args.has("--demo") ? "fail" : "warn", "cloudflared", "Not found on PATH; required for the public demo tunnel.");
  }

  if (live && !checks.some(c => c.status === "fail" && c.name === "TELEGRAM_BOT_TOKEN")) {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    for (const method of ["getMe", "getWebhookInfo"]) {
      await probe(`Telegram ${method}`, async () => {
        const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, { redirect: "error", signal: AbortSignal.timeout(10_000) });
        const body: unknown = await response.json();
        if (!response.ok || !body || typeof body !== "object" || !("ok" in body) || body.ok !== true) throw new Error("failed");
        if (method === "getWebhookInfo" && "result" in body && body.result && typeof body.result === "object" && "url" in body.result && body.result.url) {
          return { status: "fail", detail: "An active webhook blocks long polling. Remove it deliberately before starting the bot." };
        }
        return method === "getMe" ? "Bot credentials accepted. No messages sent." : "No webhook is blocking long polling.";
      });
    }
  }
  if (live && !checks.some(c => c.status === "fail" && ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"].includes(c.name))) {
    const supabase = process.env.SUPABASE_URL!;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    for (const table of ["reports", "evidence", "sessions"]) {
      await probe(`Supabase ${table}`, async () => {
        const response = await fetchSupabase(new URL(`/rest/v1/${table}?select=*&limit=0`, supabase), { method: "HEAD", key });
        if (!response.ok) throw new Error("failed");
        return "Table accessible; no records fetched or changed.";
      });
    }
    await probe("Supabase evidence bucket", async () => {
      const bucket = encodeURIComponent(process.env.SUPABASE_BUCKET || "evidence");
      const response = await fetchSupabase(new URL(`/storage/v1/bucket/${bucket}`, supabase), { method: "GET", key });
      const body: unknown = await response.json();
      if (!response.ok || !body || typeof body !== "object" || !("public" in body) || body.public !== false) throw new Error("failed");
      return "Private bucket exists; no objects fetched or changed.";
    });
  }
  if (live && process.env.PUBLIC_BASE_URL && !checks.some(c => c.name === "PUBLIC_BASE_URL" && c.status === "fail")) {
    await probe("Public report host", async () => {
      const response = await fetch(process.env.PUBLIC_BASE_URL!, { signal: AbortSignal.timeout(10_000) });
      await response.body?.cancel();
      if (!response.ok) throw new Error("failed");
      return "App origin responds. Still test a real report link on a phone.";
    });
  }
  for (const check of checks) console.log(`[${check.status.toUpperCase()}] ${check.name}: ${check.detail}`);
  if (!live) console.log("Live services not checked. Use pnpm doctor --live --demo after configuring .env.local.");
  console.log("Phone conversation, PDF delivery and the officer's 5-second refresh still require the demo acceptance run.");
  if (checks.some(c => c.status === "fail")) process.exitCode = 1;
}

void main().catch(() => {
  console.error("Readiness check could not finish; no credentials have been printed.");
  process.exitCode = 1;
});
