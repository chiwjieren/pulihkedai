// pnpm tunnel — public HTTPS link to the local web app, so report links in Telegram open on a phone.
// Starts a Cloudflare quick tunnel to http://localhost:3000, writes its URL into PUBLIC_BASE_URL in
// .env.local, and keeps running. Order: `pnpm dev` → `pnpm tunnel` → (re)start `pnpm bot`, because the
// bot reads PUBLIC_BASE_URL only when it starts. The URL changes every time the tunnel restarts.
import { spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const ENV = ".env.local";
const TARGET = process.env.TUNNEL_TARGET || "http://localhost:3000";
const CANDIDATES = [
  "C:/Program Files (x86)/cloudflared/cloudflared.exe",
  "C:/Program Files/cloudflared/cloudflared.exe",
  "/opt/homebrew/bin/cloudflared", // macOS Apple Silicon (Homebrew)
  "/usr/local/bin/cloudflared", // macOS Intel (Homebrew)
];
const bin = CANDIDATES.find((p) => existsSync(p)) ?? "cloudflared";

function setBaseUrl(url: string) {
  const text = existsSync(ENV) ? readFileSync(ENV, "utf8") : "";
  const line = `PUBLIC_BASE_URL=${url}`;
  const next = /^PUBLIC_BASE_URL=.*$/m.test(text)
    ? text.replace(/^PUBLIC_BASE_URL=.*$/m, line)
    : `${text.replace(/\s*$/, "")}\n${line}\n`;
  writeFileSync(ENV, next);
}

const child = spawn(bin, ["tunnel", "--no-autoupdate", "--url", TARGET], { stdio: ["ignore", "pipe", "pipe"] });
let found = false;

function scan(chunk: Buffer) {
  if (found) return;
  const url = chunk.toString().match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/)?.[0];
  if (!url) return;
  found = true;
  setBaseUrl(url);
  console.info(`Tunnel up: ${url}  →  ${TARGET}`);
  console.info(`PUBLIC_BASE_URL updated in ${ENV}. Restart \`pnpm bot\` so report links use it.`);
  console.info("Keep this running during the demo (Ctrl+C to stop).");
}

child.stdout.on("data", scan);
child.stderr.on("data", scan);
child.on("error", (err) => {
  console.error(`Could not start cloudflared (${err.message}). Install: winget install Cloudflare.cloudflared`);
  process.exitCode = 1;
});
child.on("exit", (code) => {
  console.error(`cloudflared exited (${code ?? "signal"}).`);
  process.exitCode = code ?? 1;
});
for (const sig of ["SIGINT", "SIGTERM"] as const) process.on(sig, () => child.kill());
