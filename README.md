# PulihKedai

A flood-hit trader sends photos, a short video and a voice note in BM, English or 中文, by Telegram or on the web.
PulihKedai produces an itemised, evidenced loss report and matches it to aid schemes. With the trader's consent,
it then adds them to a verified register that state officers can view and export.

**Read [`BUILD-SPEC.md`](BUILD-SPEC.md) first.** It is the single source of truth.

## Setup

```bash
# Node 22+, pnpm 10
pnpm install
# If registry.npmjs.org resets on this network:
#   npm_config_registry=https://registry.npmmirror.com/ pnpm install

cp .env.example .env.local     # fill in the keys (shared privately, never committed)
```

**Supabase (once, Builder 2):** create a project, run `supabase/schema.sql` in the SQL editor (it also creates
the private `evidence` bucket), then put `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`.

## Run

```bash
pnpm dev          # web app + API on http://localhost:3000 (also on your LAN IP)
pnpm bot          # Telegram bot (long polling), separate terminal
pnpm doctor:bot   # local bot checks; add --live --demo for read-only service checks
pnpm test:bot     # offline trader-flow, Telegram transport and evidence-seal regression tests
pnpm seed         # 8 Sample: reports for the officer dashboard
pnpm smoke:core   # offline (no keys): aid rules, mock analyzer, 中文 PDF, ffmpeg frames/audio
pnpm doctor       # is this laptop ready? env, Supabase tables + private bucket, Gemini, Telegram, notary
pnpm e2e          # full core pipeline against real Supabase (+ Gemini); add --keep to inspect results
pnpm check        # typegen + tsc + eslint + next build — must pass before merging to main
```

To let phones open report links, run `pnpm dev`, then `pnpm tunnel` (needs `winget install Cloudflare.cloudflared`).
It sets `PUBLIC_BASE_URL` in `.env.local` to the new tunnel URL; then (re)start `pnpm bot`. The URL changes on every tunnel restart.

Builder 3 setup, phone acceptance steps and recovery instructions are in
[`docs/builder-3-demo.md`](docs/builder-3-demo.md). Restart the bot after changing `.env.local`.

## Where things are
| Path | What | Owner |
|---|---|---|
| `src/core/` | Reports, media, analyzer, aid rules, evidence checks, PDF | B2 |
| `src/core/notary/`, `src/bot/` | Evidence sealing, Telegram bot | B3 |
| `src/app/` (not `api/`), `src/components/` | Web UI | B1 |
| `src/app/api/` | Route handlers | B2 (B3: verify) |
| `src/lib/client.ts` | Typed browser API client | B2 → B1 |
