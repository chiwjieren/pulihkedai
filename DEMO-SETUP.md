# PulihKedai — demo laptop setup and pre-demo checkup

**For Claude Code.** A teammate will ask you to "set up PulihKedai for the demo" on their laptop. **Detect the OS first** (`uname -s` → `Darwin` = macOS; otherwise Windows) and use the matching commands below. Shell commands are written for macOS zsh/bash; Windows (PowerShell) variants are given where they differ.
Work through every step in order, run each command yourself, and stop at the first failure: fix it if this
page says how, otherwise report the exact error to the human. At the end, print the **Demo readiness report** (step 9).

Before writing any code, also read `AGENTS.md` (project rules) and `BUILD-SPEC.md` "v2.1 scaffold notes".

## Hard rules (do not break these)

- **Secrets.** The human pastes them into `.env.local` themselves, or gives them to you in this chat.
  - Never print secret values, put them in command-line arguments, `git add` `.env.local`, or prefix them with `NEXT_PUBLIC_`.
  - When you check a secret, report only "set / not set" and its length or format.
- **One bot only.** Only one laptop may run `pnpm bot` for the shared Telegram token at a time; a second copy steals the updates.
  - Ask the human: "Is anyone else running the bot right now?" If yes, do not start it here.
- **Gemini quota is scarce.** The free tier allows about 20 requests per day, and each Gemini call can retry up to 3 times.
  - `pnpm doctor` and `pnpm e2e` each spend Gemini quota.
  - Run them with `ANALYZER=mock` (as shown below) unless the human says billing is enabled.
  - Never run `pnpm eval` without asking.
- **Shared database.** Do not run `pnpm seed` or delete reports; the database is shared with the team. `pnpm e2e` cleans up after itself.
- **Fictional data only.** Every demo trader name must start with `Sample:`.
- Do not change source code, push or commit unless the human asks. This is a setup task.

## 1. Tools

Check each tool and install it only if it is missing.

**macOS** (uses Homebrew; if `brew -v` fails, ask the human to install it from https://brew.sh, since it needs their password):

| Tool | Check | Install if missing |
|---|---|---|
| Xcode command-line tools (git) | `git --version` | `xcode-select --install` (a dialog asks the human to confirm) |
| Node.js **22 LTS** (>=22) | `node -v` | `brew install node@22 && brew link --overwrite --force node@22` |
| pnpm 10 | `pnpm -v` | `corepack enable && corepack prepare pnpm@10.18.3 --activate` (or `npm i -g pnpm@10`) |
| cloudflared | `cloudflared --version` | `brew install cloudflared` |

- If `node -v` shows a version below 22, or 25+ with problems, install node@22 as shown above and open a new terminal.
- On Apple Silicon, Homebrew lives in `/opt/homebrew/bin`. If `brew` is not found right after installing it, run `eval "$(/opt/homebrew/bin/brew shellenv)"`.

**Windows** (PowerShell):

| Tool | Install if missing |
|---|---|
| Git | `winget install --id Git.Git -e` |
| Node.js 22 LTS | `winget install --id OpenJS.NodeJS.LTS -e` |
| pnpm 10 | `corepack enable` then `corepack prepare pnpm@10.18.3 --activate` |
| cloudflared | `winget install --id Cloudflare.cloudflared -e` |

- After a winget install, open a new terminal so PATH updates.
- If `cloudflared` is still not on PATH, the binary is at `C:\Program Files (x86)\cloudflared\cloudflared.exe`; `pnpm tunnel` finds it there.

ffmpeg needs no separate install on either OS; it comes from the `ffmpeg-static` npm package.

## 2. Code

```bash
git clone https://github.com/chiwjieren/pulihkedai.git
cd pulihkedai
git checkout main
git pull origin main
```

- If the repo already exists, run `git status` first.
- If there are uncommitted changes, **ask** before pulling. Never `reset --hard` or `stash` without asking.

## 3. Dependencies

```bash
pnpm install --frozen-lockfile
```

- If it fails with `ECONNRESET` or another network error from registry.npmjs.org (this happens on campus Wi-Fi), retry with the mirror:
  `pnpm install --frozen-lockfile --registry=https://registry.npmmirror.com`
- If pnpm asks to approve build scripts, only `ffmpeg-static` is expected (see `pnpm-workspace.yaml`).
- Then confirm that ffmpeg exists: `node -e "console.log(require('ffmpeg-static'))"` prints a path. Check the file is there (`ffmpeg` on macOS, `ffmpeg.exe` on Windows).
- macOS: if that binary is missing, run `pnpm rebuild ffmpeg-static`.

## 4. `.env.local`

If `.env.local` does not exist, copy `.env.example` to `.env.local`. **Never overwrite an existing `.env.local`.**
The human gets the values privately from Builder 2. Required keys:

| Key | Expected | Notes |
|---|---|---|
| `SUPABASE_URL` | `https://<ref>.supabase.co` | shared team project |
| `SUPABASE_SERVICE_ROLE_KEY` | long JWT / `sb_secret_…` | server-only |
| `SUPABASE_BUCKET` | `evidence` | |
| `GOOGLE_GENERATIVE_AI_API_KEY` | non-empty | Gemini |
| `GEMINI_MODEL` | `gemini-3.8-flash` | |
| `ANALYZER` | `gemini` for the real demo, `mock` for rehearsal | |
| `TELEGRAM_BOT_TOKEN` | `<digits>:<chars>` | the shared @pulihkedai_bot token |
| `PUBLIC_BASE_URL` | set automatically by `pnpm tunnel` | |
| `OFFICER_PASSCODE` | team passcode | |
| `NOTARY` | `timestamp` | evidence sealing |
| `NOTARY_SIGNING_KEY` | 64 hex chars | **must be the team's shared key**, otherwise reports sealed on another laptop fail verification |

Check that every key is set without printing any values, for example:
```bash
node -e "const t=require('fs').readFileSync('.env.local','utf8');for(const k of ['SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','GOOGLE_GENERATIVE_AI_API_KEY','TELEGRAM_BOT_TOKEN','OFFICER_PASSCODE','NOTARY','NOTARY_SIGNING_KEY']){const m=t.match(new RegExp('^'+k+'=(.*)$','m'));const v=(m?m[1].replace(/\s+#.*$/,'').trim():'');console.log(k.padEnd(30),v?'set ('+v.length+' chars)':'MISSING')}"
```

## 5. Offline checks (no network, no quota)

```bash
pnpm check          # typecheck + lint + production build — must pass
pnpm smoke:core     # core logic: aid rules, totals, hashing, PDF
pnpm test:bot       # bot flow, notary and Telegram adapter tests
```

All three must pass. If `pnpm check` fails on a clean `main`, report it; do not "fix" teammates' code.

## 6. Live service checks (one Gemini call)

```bash
pnpm doctor                       # Supabase tables + bucket, Gemini, Telegram, notary
pnpm doctor:bot --live --demo     # bot readiness: token, no webhook, demo config, cloudflared
```

- **Gemini "quota exceeded".** Everything else still works, but analyses come out as "Simulated analysis — AI was not used".
  - Tell the human: the demo needs Gemini billing enabled on the key, or a different key from Builder 2.
  - Do not loop on retries.
- **Supabase "permission denied".** The service-role key is wrong, or it belongs to a different project.
- **Telegram "webhook is active".** Ask the human before removing the webhook.

Full pipeline, using the simulated analyzer so it costs no Gemini quota:

```bash
ANALYZER=mock pnpm e2e
```

Windows PowerShell: `$env:ANALYZER='mock'; pnpm e2e; Remove-Item Env:ANALYZER`.

It must pass end to end: upload, analyse, register, PDF, verify ✅, and a tampered file failing verification ❌.

## 7. Start the demo (three terminals, in this order)

Close heavy apps first, because low memory has killed these processes before. For the pitch, prefer the production
build: it uses far less memory than dev mode.

```bash
# Terminal 1 — web app
pnpm build && pnpm start       # or `pnpm dev` while rehearsing
```
```bash
# Terminal 2 — public link so phones can open report links (URL changes every restart)
pnpm tunnel
```
Wait for `Tunnel up: https://….trycloudflare.com`. It writes `PUBLIC_BASE_URL` into `.env.local`.
```bash
# Terminal 3 — Telegram bot (start AFTER the tunnel; only if nobody else runs it)
pnpm bot
```
Wait for `PulihKedai bot running (long polling)…`. The `punycode` deprecation warning is harmless.

- If port 3000 is already in use, find what holds it:
  - macOS: `lsof -nP -iTCP:3000 -sTCP:LISTEN`
  - Windows: `netstat -ano | findstr :3000`
  - If it is an old PulihKedai server, ask before stopping it (macOS `kill <pid>`; Windows `taskkill /PID <pid> /F /T`).
- macOS may show a firewall prompt ("accept incoming connections") for node; ask the human to click Allow.
- Keep the MacBook awake during the demo: run `caffeinate -dims` in a spare terminal, and keep it on power.
- After any tunnel restart, restart `pnpm bot` so it picks up the new link.

## 8. Smoke test the running demo

1. Open `http://localhost:3000` and the tunnel URL in a browser. Both should return the landing page.
2. Open `<tunnel>/officer`, enter the passcode, and confirm the dashboard and map load.
3. Ask the human to run the phone flow:
   - In Telegram, send `/start` to **@pulihkedai_bot**.
   - Choose a language, consent, and enter the name `Sample: …`.
   - Upload 2–3 photos (from `sample-data/`), a short video and a voice note.
   - Confirm the items, register, and receive the PDF.
   - Tap the report link on the phone. It must open through the tunnel.
4. Confirm that the new report appears on the officer dashboard within about 5 seconds.
5. On the report page, click **Verify evidence**. It should show ✅.
6. Check the analysis banner:
   - "Simulated analysis" means Gemini did not run. Report this to the human; it is not OK for the final demo.

## 9. Demo readiness report (print this at the end)

```
PulihKedai demo readiness — <date/time>
Tools:        node <v> · pnpm <v> · cloudflared <v>            ✅/❌
Code:         main @ <short sha>, clean                         ✅/❌
Env:          all keys set (values not shown)                   ✅/❌
pnpm check / smoke:core / test:bot                              ✅/❌
doctor:       Supabase ✅/❌ · Gemini ✅/⚠ quota · Telegram ✅/❌ · notary ✅/❌
e2e (mock):   pass / fail at <step>
Running:      web <url> · tunnel <url> · bot <yes/no — who runs it>
Phone test:   PDF ✅/❌ · link opens on phone ✅/❌ · officer sees it ✅/❌ · verify ✅/❌
Real AI:      Gemini ran ✅ / SIMULATED ⚠ (action: enable billing or new key)
Blockers:     <list, or "none">
```

## Troubleshooting quick list

| Symptom | Cause | Fix |
|---|---|---|
| "Simulated analysis — AI was not used" | Gemini failed (usually daily quota) or `ANALYZER=mock` | Check the bot or web log for `[analyzer] gemini failed`; enable billing or use a new key |
| Report link opens only on the laptop | `PUBLIC_BASE_URL` still `localhost`, or bot started before the tunnel | Run `pnpm tunnel`, then restart `pnpm bot` |
| Bot does not reply | Another laptop runs the bot, the bot is not running, or a webhook is set | Ask the team; run `pnpm doctor:bot --live --demo` |
| `ERR_CONNECTION_REFUSED` on localhost:3000 | Web server not running | Start terminal 1 |
| Verify shows ❌ on an untouched report | Different `NOTARY_SIGNING_KEY` from the laptop that sealed it | Use the team's shared key |
| Processes vanish mid-session | Laptop out of memory, or the Mac went to sleep | Close apps; use `pnpm build && pnpm start` instead of `pnpm dev`; run `caffeinate -dims` |
| `cloudflared: command not found` (macOS) | Homebrew not on PATH | `eval "$(/opt/homebrew/bin/brew shellenv)"`, or `brew install cloudflared` |
| `node: bad option: --env-file` | Node older than 22 | Install node@22 (step 1) |
| `pnpm install` ECONNRESET | registry.npmjs.org blocked or reset | Add `--registry=https://registry.npmmirror.com` |
