# PulihKedai — Build Spec v2 (for coding agents)

**ATOX × TAMAPUSC Malaysia AI Hackathon 2026 · APU KL · Submission deadline: Sun 6 Dec 2026, 12:00 noon MYT**
Track: Climate Resilience & Circular Cities (backup framing: SMEs & Cross-Border Commerce)
*v2 (Sat 5 Dec 15:20): Supabase replaces SQLite; stack updated to current versions (Next.js 16, AI SDK 7, Gemini 3.8 Flash, shadcn/ui CLI v4).*

> **One line:** A flood-hit trader sends photos, a short video and a voice note (Telegram/WhatsApp or web) in BM / English / 中文. PulihKedai uses AI to produce an itemised, evidenced loss report, matches aid schemes from a hand-checked rules file, generates a PDF, and — with consent — adds the trader to a verified register that state officers can view and export.

This document is the single source of truth. Read it fully before writing code.

---

## ⚠️ v2.1 scaffold notes (Sat 5 Dec) — read first

The repo is scaffolded and `pnpm check` passes. Differences from v2 found while scaffolding:

1. **Next.js 16.5 has `cacheComponents: true` on by default.** Consequences:
   - **Do NOT add `export const runtime = "nodejs"`** to route handlers — it is unsupported with Cache Components (Node is the default anyway). §7 updated.
   - Any page/component that reads `params`, `searchParams`, `useParams()`, `useSearchParams()`, cookies or headers must sit inside `<Suspense>` or the build fails. See `src/app/report/[id]/page.tsx`.
   - Every route handler body is wrapped in `handle()` (`src/lib/api.ts`), which calls `connection()` and `unstable_rethrow()`. Keep using it.
   - Read `node_modules/next/dist/docs/` before writing Next code (see `AGENTS.md`).
2. **AI SDK 7 image parts** are `{ type: "file", mediaType: "image/jpeg", data: buffer }` (not `type: "image"`). §8.2 updated. Docs: `node_modules/ai/docs/`.
3. **`gemini-3.8-flash`** is confirmed in `@ai-sdk/google`'s model list.
4. **PATCH `/api/reports/:id`** also takes `confirmAll?: boolean`. `itemEdits` alone edits only the named items. `confirmAll` confirms every remaining item (status → `confirmed`). Core has `editItems(id, edits, { confirmAll })`; `confirmItems(id, edits)` = confirm all.
5. **Route types:** use the global `RouteContext<"/api/reports/[id]">` / `PageProps<...>` helpers. `pnpm typecheck` runs `next typegen` first.
6. **Browser client:** B1 uses `api.*` in `src/lib/client.ts`. Never import runtime code from `src/core` into a `"use client"` file (types only).
7. **`src/core/supabase.ts` does not import `server-only`**, so the bot can use it. Never import it client-side.
8. **Network:** on venue WiFi `registry.npmjs.org` may reset. Use `npm_config_registry=https://registry.npmmirror.com/ pnpm install`.
9. **`schemes.ts` `sourceUrl`s are empty** except Selangor. Fill them only with URLs a human has opened; until then `sourceNote` is shown.
10. Offline core check: `pnpm smoke:core`. Live checks: `pnpm doctor`, then `pnpm e2e`.
11. Frame numbers are claimed per insert under the unique index `evidence_frame_uidx`, so concurrent uploads are safe. **Re-run `schema.sql`** if you created the DB before this change.

---

## 0. Ground rules for every agent / builder

1. **Honesty in the product.** Never claim AI ran if the mock analyzer was used. Every report stores `analyzer: "gemini" | "mock"`; UI shows a "Simulated analysis" badge when `mock`.
2. **AI values are drafts.** Every RM value starts as an estimate; the owner must confirm before registering.
3. **Aid matching never uses the LLM.** Deterministic code over `src/core/schemes.ts`. Every aid card shows the scheme's status flag and source.
4. **Consent before register.** Nothing goes on the officer register without an explicit consent action.
5. **Contracts first.** `src/core/types.ts` and core signatures (§6) are owned by Builder 2. Announce changes before merging.
6. **Commit early.** Branches `b1/*`, `b2/*`, `b3/*`; merge to `main` only when `pnpm check` passes.
7. **Secrets.** `SUPABASE_SERVICE_ROLE_KEY`, API keys and bot tokens live in `.env.local` only — never in git, never in browser code (no `NEXT_PUBLIC_` prefix on secrets).
8. **No real personal data in demos.** Fictional traders; prefix sample names with `Sample:`.
9. **Disclose.** Keep `DISCLOSURE.md` updated: models/APIs, data sources, built-at-event statement.

---

## 1. Scope

### Must have (by Sun 11:00 freeze)
| # | Feature | Owner |
|---|---|---|
| M1 | **Telegram bot** trader flow end-to-end: language → consent → profile → media (photos/video/voice) → AI analysis → confirm/edit → aid → register → PDF sent in chat | B3 (+B2 core) |
| M2 | **Web trader flow** (same steps; laptop demo + fallback) | B1 |
| M3 | **Real AI analyzer** (Gemini 3.8 Flash via AI SDK; frames + voice + text) with **mock fallback** | B2 |
| M4 | Server-side **media pipeline**: upload to Supabase Storage, SHA-256, EXIF, ffmpeg frames | B2 |
| M5 | **Aid matcher** (rules over `schemes.ts`) with status flags + missing docs | B2 |
| M6 | **PDF report** (server-generated; download on web, sent as file in bot) | B2 |
| M7 | **Officer dashboard**: KPIs, by-district totals, flags (duplicate, date mismatch, no recorded flood), table, CSV | B1 |
| M8 | **Shared Supabase DB + Storage** so bot, web and dashboard on any laptop see the same data | B2 |

### Should have (only after all Must haves work)
| # | Feature | Owner |
|---|---|---|
| S1 | **WhatsApp Cloud API** channel via the same adapter (Meta test number) | B3 |
| S2 | Officer **map** (react-leaflet + OpenStreetMap) | B1 |
| S3 | **Flood-event check** against hand-checked `floodEvents.ts` | B2 |
| S4 | **Evidence sealing** (tamper-evident root hash; IOTA Notarization or signed-timestamp fallback) + "Verify evidence" | B3 |
| S5 | BM / EN / 中文 web UI labels | B1 |
| S6 | Accuracy script on 5 test cases → "caught X of Y visible items" | B2 |

### Won't do
Real submission to agencies · payments · structural damage assessment · user accounts beyond an officer passcode · production WhatsApp Business verification · deploying to serverless (Vercel) this weekend.

---

## 2. Architecture

```
            Trader (phone)                                   Officer (laptop)
   ┌──────────────┬──────────────┐                           ┌──────────────┐
   │ Telegram bot │ WhatsApp (S1)│  Web trader flow (/new)   │ /officer     │
   └──────┬───────┴──────┬───────┘          │                └──────┬───────┘
          │ long polling │ webhook          │ fetch                 │ fetch (5 s poll)
          ▼              ▼                  ▼                       ▼
   ┌──────────────────────────┐   ┌──────────────────────────────────────────┐
   │ Bot process (B3)          │   │ Next.js 16 app (B1 UI, B2 route handlers)│
   │ src/bot/* (grammY)        │   │ /api/reports/..., /api/officer/...       │
   │ channel adapters          │   └───────────────┬──────────────────────────┘
   └─────────────┬────────────┘                   │
                 │   both import the same core     │
                 ▼                                 ▼
   ┌───────────────────────────────────────────────────────────────────────┐
   │ src/core (B2): reports · media (sha256, exif, ffmpeg frames) ·         │
   │ analyzer (AI SDK → gemini | mock) · aid rules · evidence checks ·      │
   │ pdf (@react-pdf) · notary (B3)                                         │
   └───────┬────────────────────────────┬──────────────────────┬───────────┘
           ▼                            ▼                      ▼
   Supabase Postgres            Supabase Storage        Gemini API (via AI SDK 7)
   (reports, evidence,          bucket "evidence"       vision + audio → JSON
    sessions)                   (private, signed URLs)  (Output.object + zod)
```

- **Two processes, one codebase:** `pnpm dev` (Next.js) and `pnpm bot` (bot via `tsx`). Both import `src/core` and talk to Supabase server-side with the service role key.
- **Telegram uses long polling** → no public URL needed.
- **Public URL** (report links in chat, WhatsApp webhook): `cloudflared tunnel --url http://localhost:3000` → `PUBLIC_BASE_URL`.
- **Run on the demo laptop** for the pitch (ffmpeg + 30–45 s AI calls don't suit serverless time limits). Supabase makes data shared across all builders' laptops while developing.

---

## 3. Tech stack (installed versions)

| Concern | Choice | Notes |
|---|---|---|
| Runtime | **Node.js 22+**, **pnpm 10** | AI SDK 7 requires Node 22+ |
| Web | **Next.js 16.5**, React 19.3, TypeScript, Turbopack | `cacheComponents` on — see v2.1 notes |
| UI kit | **shadcn/ui CLI v4**, Base UI primitives, **Luma** style | Installed: button card input label select switch tabs table badge dialog sheet sonner skeleton progress chart textarea separator alert |
| Styling / icons | Tailwind CSS v4 · `lucide-react` · `sonner` | Theme: ivory background, deep green primary (`globals.css`) |
| Charts | shadcn `chart` (Recharts 3) | By-district bars |
| Map (S2) | `react-leaflet` + OSM tiles | Not installed yet; load client-only |
| DB + files | **Supabase**, `@supabase/supabase-js` v2 | Server-side only with service role key; RLS on, no public policies |
| AI | **AI SDK 7** (`ai`) + `@ai-sdk/google` v4 | `generateText` + `Output.object({ schema })` |
| Model | **`gemini-3.8-flash`** | **Do not use `gemini-2.5-*`**. Upgrade option: `gemini-4-hydrogen` |
| Validation | **zod v4** | |
| Bot | **grammY** | Long polling; state machine persisted in Supabase |
| WhatsApp (S1) | Cloud API via `fetch` | Test number, webhook through cloudflared |
| Video/audio | `ffmpeg-static` (allowed in `pnpm-workspace.yaml` `onlyBuiltDependencies`) | Frames: 1 fps, max 8, 768 px JPEG; voice → mp3 |
| EXIF | `exifr` | |
| PDF | **`@react-pdf/renderer` v4** | Fonts in `assets/fonts/` (Noto Sans + Noto Sans SC) — 中文 verified |
| Runner | `tsx` | Bot + scripts |

### Environment (`.env.local`, never commit) — see `.env.example`

### Scripts (`package.json`)
```
dev        next dev -H 0.0.0.0
bot        tsx --env-file=.env.local src/bot/index.ts
seed       tsx --env-file=.env.local scripts/seed.ts
eval       tsx --env-file=.env.local scripts/eval.ts
smoke:core tsx scripts/smoke.ts                          (offline core checks, no keys)
doctor     tsx --env-file=.env.local scripts/doctor.ts  (env, Supabase, bucket, Gemini, Telegram, notary)
e2e        tsx --env-file=.env.local scripts/e2e.ts     (full core pipeline on real Supabase; --keep)
typecheck  next typegen && tsc --noEmit
check      next typegen && tsc --noEmit && eslint . && next build
```

---

## 4. Repository layout & ownership

```
pulihkedai/
├── BUILD-SPEC.md · DISCLOSURE.md · README.md · AGENTS.md · .env.example
├── supabase/schema.sql           tables + RLS + bucket (§5)                       [B2]
├── assets/fonts/                 NotoSans-Regular/Bold.ttf, NotoSansSC-Regular.otf [B2]
├── scripts/  seed.ts · eval.ts · smoke.ts                                         [B2]
└── src/
    ├── core/                                                                     [B2 owns]
    │   ├── types.ts · supabase.ts · ids.ts
    │   ├── reports.ts            create/get/update/list, editItems, confirmItems, register
    │   ├── media.ts              saveMedia, listEvidence, listFrames, downloadEvidence, signedUrl, toMp3
    │   ├── analyzer/  index.ts · gemini.ts · schema.ts · mock.ts
    │   ├── aid.ts · schemes.ts · evidence.ts · floodEvents.ts · i18n.ts
    │   ├── pdf/ReportPdf.tsx     renderReportPdf(id) → Buffer
    │   └── notary/               index.ts · timestamp.ts · iota.ts (S4)            [B3]
    ├── bot/                                                                      [B3 owns]
    │   ├── index.ts · flow.ts · session.ts · channels/telegram.ts (whatsapp.ts S1)
    ├── lib/  api.ts (route helpers) · client.ts (browser API client) · utils.ts
    ├── app/                                                                      [B1 owns UI]
    │   ├── layout.tsx · globals.css · page.tsx (landing)
    │   ├── new/page.tsx          web trader wizard (TODO B1-2)
    │   ├── report/[id]/          minimal report view (TODO B1-5)
    │   ├── officer/page.tsx      dashboard (TODO B1-6)
    │   └── api/                  [B2 owns, except whatsapp + verify]
    └── components/ui/            shadcn components                               [B1]
```

---

## 5. Data model

Types: `src/core/types.ts` (v2 shapes plus `ItemEdit`, `Notarization`, `EMPTY_PROFILE`, `LANGS`, `BUSINESS_TYPES`).
Schema: `supabase/schema.sql` — run once in the Supabase SQL editor. It also creates the private `evidence` bucket (25 MB limit).
Mapping: snake_case ↔ camelCase in `reports.ts` (`toReport` / `toRow`) and `media.ts` (`toEvidence`).

---

## 6. Core contracts

```ts
// reports.ts
createReport(input: { channel; chatId?; lang }): Promise<Report>
getReport(id): Promise<Report | null>
getReportWithEvidence(id): Promise<{ report; evidence }>   // evidence with signed urls; throws NotFoundError
updateReport(id, patch: Partial<Report>): Promise<Report>
listReports(filter?: { status? }): Promise<Report[]>
editItems(id, edits: ItemEdit[], opts?: { confirmAll?: boolean }): Promise<Report>   // v2.1
confirmItems(id, edits: ItemEdit[]): Promise<Report>       // = editItems(..., { confirmAll: true })
registerReport(id): Promise<Report>   // requires consentAt; runs evidence checks; seals if NOTARY set

// media.ts
saveMedia(reportId, { buffer, filename, mime }, kind: "photo"|"video"|"voice"): Promise<Evidence[]>
listEvidence(reportId) · listFrames(reportId) · downloadEvidence(e) · signedUrl(path) · withSignedUrls(ev[]) · toMp3(buf)

// analyzer/index.ts
analyseReport(reportId): Promise<Report>    // gemini → on error/timeout(45 s)/no key → mock; then aid + checks; status="analysed"

// aid.ts
lossTotal(items) · itemValue(item) · matchAid(profile, items, lang)

// evidence.ts
runEvidenceChecks(report): Promise<Flag[]>   // duplicate, date mismatch, no recorded flood, low confidence
hasRecordedFlood(state, district, date)

// pdf/ReportPdf.tsx
renderReportPdf(reportId): Promise<Buffer>
```
Frame rule: every image the model sees is labelled `Frame N` (1-based); same N is `Evidence.frameIndex` and is shown on UI/PDF thumbnails. Photos count as frames. Upload files **one at a time** per report so frame numbers stay stable.

---

## 7. API routes (Builder 2; Builder 1 consumes via `src/lib/client.ts`)

| Method & path | Body / query | Returns |
|---|---|---|
| `POST /api/reports` | `{ channel:"web", lang }` | `Report` |
| `GET /api/reports` | `?status=registered`; header `x-officer-passcode` | `Report[]` |
| `GET /api/reports/:id` | — | `{ report, evidence }` (evidence with signed `url`) |
| `PATCH /api/reports/:id` | `{ profile?, description?, lang?, itemEdits?, confirmAll?, consent? }` | `Report` |
| `POST /api/reports/:id/media` | multipart `files[]`, field `kind` | `Evidence[]` |
| `POST /api/reports/:id/analyse` | — | `Report` |
| `POST /api/reports/:id/register` | `{ consent: true }` | `Report` |
| `GET /api/reports/:id/pdf` | — | `application/pdf` |
| `GET /api/reports/:id/verify` (S4) | — | `{ ok, rootHash, recomputed, method, ref, at }` |
| `GET /api/officer/export` | passcode header or `?p=` | CSV (UTF-8 BOM) |
| `GET/POST /api/whatsapp` (S1) | Meta verify / webhook | 200 |

Route handlers wrap their body in `handle()` from `src/lib/api.ts`, validate bodies with zod, limit uploads to 20 MB per file and 10 files per report, and return friendly JSON errors. **No `runtime` export** (v2.1 note 1).

---

## 8. AI analyzer (Builder 2)

### 8.1 Inputs
- Up to **8 frames** (JPEG, 768 px), each preceded by a text part `Frame N`.
- **Voice note**: converted to MP3 with ffmpeg before sending (falls back to the original if conversion fails).
- Typed description, business type, language, flood date.

### 8.2 Call shape (AI SDK 7 — implemented in `src/core/analyzer/gemini.ts`)
```ts
const { output } = await generateText({
  model: google(process.env.GEMINI_MODEL || "gemini-3.8-flash"),
  system: SYSTEM_PROMPT.replace("{lang}", LANG_NAMES[lang]),
  messages: [{ role: "user", content: [
    ...frames.flatMap((f) => [
      { type: "text", text: `Frame ${f.frameIndex}` },
      { type: "file", mediaType: "image/jpeg", data: f.buffer },
    ]),
    ...(voice ? [{ type: "file", mediaType: voice.mime, data: voice.buffer }] : []),
    { type: "text", text: contextText },
  ]}],
  output: Output.object({ schema: AnalysisSchema }),
  abortSignal: AbortSignal.timeout(45_000),
});
```

### 8.3 System prompt — see `src/core/analyzer/schema.ts` (verbatim from v2).

### 8.4 Output schema — `AnalysisSchema` in `schema.ts`.
Post-processing (`postProcess` in `analyzer/index.ts`): drop items whose frames don't exist (unless `source="mentioned"`); qty ≥ 1; round RM; assign ids; `confirmedUnitRm = null`. `low_confidence` flag (> 50% low) is produced by `runEvidenceChecks`.

### 8.5 Mock analyzer (`ANALYZER=mock`, missing key, or any Gemini error)
Keyword map over description + transcript in ms/en/zh (`beras|rice|米`, `peti sejuk|fridge|冰箱`, `mesin tunai|pos|收银机`, `dapur|stove|炉`, `kerusi|chair|椅`, `meja|table|桌`, `motosikal|motorcycle|摩托`) + default list per business type + fixed price table. Always `analyzer="mock"`, all items `confidence: "low"`.

### 8.6 Evaluation (S6) — `scripts/eval.ts`, cases in `eval/<case>/` with `expected.json`.

---

## 9. Aid rules (Builder 2 — content re-checked 5 Dec 2026)

Status flags are shown to traders **verbatim**:

| schemeId | Scheme | Status flag | Rule |
|---|---|---|---|
| `bwi` | Bantuan Wang Ihsan | "Traders not eligible as of 5 Dec 2026; extension proposed 19 Nov 2026, not yet approved" | Always `not_eligible`; reason: report ready if extension passes |
| `kuskop_ef` | KUSKOP Emergency Fund (SME Corp) | "Last activated Dec 2025 (SMEs, informal businesses, individuals); 2026 status unconfirmed — check with SME Corp" | `likely` if any loss; amount = min(5000, repair-type losses) + (salesDropped ? 5000 : 0); if !hasSsm add missing doc "proof of business (premises photo, supplier invoices, council licence)" |
| `smebank_raf` | SME Bank Relief & Adaptation Facility (RAFt) | "Financing (loan); terms to confirm with SME Bank" | `maybe` if hasSsm else `not_eligible` |
| `sme_srf` | SME Stabilisation Relief Facility (RM5bn, via 18 banks) | "Open until 31 Dec 2026 or until fully used; general financing, not flood-specific" | `maybe` if hasSsm else `not_eligible` |
| `bank_relief` | Own bank's flood relief | "Moratorium/restructuring at the bank's discretion" | `likely` if hasLoan else `not_eligible` |
| `insurance` | Fire/flood insurance claim | "Only if your policy covers flood" | `likely` if insured; amount = lossTotal |
| `state_sel` | Selangor trader support | "Under consideration (16 Nov 2026); not finalised" | `maybe` if state = Selangor else `not_eligible` |

"Repair-type losses" is currently implemented as categories **equipment + fixtures + premises** (`REPAIR_CATEGORIES` in `aid.ts`) — TODO(B2): confirm against the scheme terms.

`lossTotal = Σ qty × (confirmedUnitRm ?? estUnitRm) × (salvageable ? 0.3 : 1)`

Sources: NST 19 Nov 2026 (BWI proposal) · Business Today 16 Nov 2026 (Selangor traders) · The Sun / Bernama Dec 2025 (KUSKOP EF, SME Bank RAFt) · Business Today 17 May 2026 (SME SRF).

---

## 10. Evidence integrity

| Check | How | Flag |
|---|---|---|
| Duplicate media | Any evidence `sha256` already in **another** report | `duplicate_media` (+ which report) |
| Date mismatch | EXIF `capturedAt` earlier than `floodDate − 1 day` | `date_mismatch` |
| No recorded flood (S3) | No `floodEvents.ts` entry for (state, district) within ±3 days of `floodDate` | `no_recorded_flood` — "No official flood record found for this district/date — officer to verify" (never "fraud") |
| Low confidence | > 50% items low confidence | `low_confidence` |

`floodEvents.ts` — **only entries with a real source URL**.

### S4 Evidence sealing (Builder 3, only after Must haves)
- On `registerReport`: `rootHash = sha256(sorted(originalEvidence.sha256).join(""))` (photos/videos/voice, not frames).
- `NOTARY=iota`: TODO in `notary/iota.ts` (falls back to timestamp on failure).
- `NOTARY=timestamp`: Ed25519-sign `{rootHash, at}` with `NOTARY_SIGNING_KEY` (64-hex seed; generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).
- `/api/reports/:id/verify`: re-download originals, re-hash, recompute root, compare.
- UI copy: "Evidence sealed on 5 Dec 2026 14:32 — unchanged ✅". No blockchain words in trader-facing UI.

---

## 11. Bot (Builder 3)

Adapter + `Incoming` types in `src/bot/flow.ts`. Per-chat serial queue; album debounce 2 s. All states from v2 are implemented:

| State | Bot says (chosen lang) | Expects | Next |
|---|---|---|---|
| `start` (`/start`,`/new`,`/reset`) | Welcome + [BM] [English] [中文] | button | `consent` |
| `consent` | What we collect & why. [Setuju] [Tidak] | button | `name` / end |
| `name` | "Your name and shop name?" (comma-separated) | text | `business` |
| `business` | 5 business-type buttons | button | `location` |
| `location` | "Share location 📍 or type district, state" (location → still asks for district text) | location/text | `flags` |
| `flags` | 4 yes/no: SSM? insured? bank loan? sales dropped? | buttons | `flood_date` |
| `flood_date` | [Hari ini] [Semalam] [2–3 hari lepas] or YYYY-MM-DD | button/text | `media` |
| `media` | "Send photos or a short video…" [Selesai]; text messages append to description | media/text/button | `analysing` |
| `analysing` | "Menganalisis… ⏳" → `analyseReport` | — | `review` |
| `review` | Summary + numbered items + total. `3 250` = price, `-3` = remove. [✅ Sahkan semua] | text/button | aid → `register` |
| `register` | Aid cards, then "Add to verified register?" [Ya] [Bukan sekarang] | button | `done` |
| `done` | PDF file + link `PUBLIC_BASE_URL/report/<id>` (+ "Evidence sealed ✅") | — | — |

Telegram bot downloads are limited to 20 MB → ask for short videos. WhatsApp (S1): Meta test number, pre-registered recipients only, webhook via cloudflared; stop if blocked > 1 h.

---

## 12. Web UI (Builder 1)

Use shadcn/ui throughout. Calm, government-grade: ivory surfaces, deep green primary, generous spacing. Status pills: likely = green, maybe = amber, not eligible = grey; flags = red outline badge. 44 px tap targets; no sideways scroll at 375 px; `sonner` toasts; `skeleton` while loading.

- **`/new` wizard** (mirrors bot): language → consent → profile form (+ "Use my location") → upload photos/video/voice (+ optional `MediaRecorder`) + description → analysing (progress steps) → review (cards on mobile / table on desktop, frame thumbnails, editable RM & qty, remove, "Confirm all") → aid cards → consent to register → done (PDF + link).
- **`/report/[id]`**: header (ID, date, trader, district, status, analyzer badge), summary, water level, items with thumbnails, total, aid cards, flags, evidence table, "Download PDF", "Verify evidence" (S4). Footer: "Draft values confirmed by owner. Not an official assessment."
- **`/officer`** (passcode): KPI row (registered reports, total confirmed losses RM, traders without SSM, flagged), by-district bar chart (click to filter), map (S2), table, search + filters, CSV export, 5 s polling.

---

## 13. The three builders

### Builder 1 — Web app
| # | Task | Done when |
|---|---|---|
| ~~B1-1~~ | ✅ scaffolded (Next + shadcn + landing) | |
| B1-2 | `/new` wizard | Full flow clickable |
| B1-3 | Review step: editable items + frame thumbnails | Edit price → total updates → PATCH saved |
| B1-4 | AidCards + FlagBadges components | Status flag text verbatim |
| B1-5 | `/report/[id]` full design + PDF link | Opens from bot link on a phone |
| B1-6 | `/officer`: KPIs, chart, table, filters, CSV, 5 s refresh | Bot report appears within 5 s |
| B1-7 | Empty/loading/error states; 375 px pass | No blank screens / sideways scroll |
| S2 / S5 | Leaflet map · ms/en/zh labels | |

### Builder 2 — Core, AI & data
| # | Task | Done when |
|---|---|---|
| B2-0 | Create Supabase project, run `schema.sql`, share keys privately; Gemini key | Teammates have working `.env.local` |
| ~~B2-1~~ | ✅ types, supabase client, real core implementations on `main` | |
| B2-2..B2-8 | Implemented in scaffold — **verify against live Supabase + Gemini** and fix | Acceptance tests §15 |
| B2-9 | `pnpm seed` (8 `Sample:` reports) | Officer view populated |
| S6 | `pnpm eval` with 5 cases | Recall printed |
| — | Fill `schemes.ts` `sourceUrl`s; confirm KUSKOP repair categories; add flood events with URLs | |

### Builder 3 — Channels, integration & evidence sealing
| # | Task | Done when |
|---|---|---|
| B3-1 | @BotFather bot → `TELEGRAM_BOT_TOKEN`; `pnpm bot` | Bot replies on a phone |
| B3-2..B3-5 | Flow implemented in scaffold — test on phone and polish copy | PDF in Telegram; report on officer view |
| B3-6 | Demo machine: Node 22, cloudflared, `PUBLIC_BASE_URL`, both processes | Phone opens report link via tunnel |
| S1 | WhatsApp adapter + webhook (`src/app/api/whatsapp/route.ts` TODO) | |
| S4 | IOTA notary (timestamp already works) + Verify button with B1 | Tamper a file → verify ❌ |

---

## 14. Timeline (no overnight campus access)

| When | Milestone |
|---|---|
| Sat 15:20–16:05 | Supabase live, scaffold on `main`, bot says hi |
| Sat 16:05–18:00 | Web + bot reach "upload media" |
| Sat 19:00–22:00 | **End-to-end with mock by 21:00** |
| Sat 22:00–01:00 | **Real AI + PDF + officer by 01:00** |
| Sun 01:00 | Stop rule: if real AI unstable → demo mock, labelled. Sleep ≥ 5 h |
| Sun 08:30–10:00 | Test on venue WiFi; S-items |
| Sun 10:00–11:00 | 10× full run, laptop + phone |
| **Sun 11:00** | **FEATURE FREEZE** — fixes only; record backup screen video |
| **Sun 11:30** | Team lead submits (hard deadline 12:00) |

**Cut order if behind:** S4 → S1 → S2 → S5 → S3 → S6. Never cut M1, M3 (with fallback), M5, M6, M7, M8.

---

## 15. Acceptance tests (before freeze)
1. Telegram: `/start` → BM → 3 photos + 10 s video + BM voice note → items with frame refs → edit item 2 → confirm → KUSKOP likely + BWI not eligible (verbatim flag) → register → PDF arrives → report on `/officer` within 5 s.
2. Same with 中文 voice note → Chinese item names render in PDF.
3. Re-upload a photo from another report → `duplicate_media` flag.
4. Bad API key / no internet to Gemini → mock completes; "Simulated analysis" everywhere.
5. `/new` on a 375 px phone: full flow, no sideways scroll.
6. CSV opens in Sheets with correct totals.
7. (S4) Modify a stored file → verify ❌.
8. `pnpm check` passes on `main`.

---

## 16. Demo flow
1. Officer dashboard on laptop (seeded `Sample:` reports).
2. "Auntie Mei" on phone → Telegram `/start` → BM → films staged corner (wet rice sack, soaked carton, fridge photo) → voice note "Air naik paras lutut, beras dan peti sejuk rosak".
3. Items with frame numbers → edits one price → Sahkan semua.
4. Aid cards → Register → PDF in chat.
5. Laptop: report pops into dashboard; district total updates; reused photo flagged; (S4) Verify ✅.
6. Backup: pre-recorded screen video of steps 2–5.

---

## 17. DISCLOSURE.md — see the file; keep it current.
