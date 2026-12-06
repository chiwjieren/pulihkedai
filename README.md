<div align="center">
  <h1>PulihKedai</h1>
  <p><strong>Flood-loss reports and aid matching for small traders</strong></p>
  <p>
    <a href="https://nextjs.org"><img src="https://img.shields.io/badge/Web-Next.js_16-000000?style=flat-square" alt="Web: Next.js 16" /></a>
    <a href="https://ai.google.dev"><img src="https://img.shields.io/badge/AI-Gemini_3.8_Flash-4285F4?style=flat-square" alt="AI: Gemini 3.8 Flash" /></a>
    <a href="https://core.telegram.org/bots"><img src="https://img.shields.io/badge/Chat-Telegram-26A5E4?style=flat-square" alt="Chat: Telegram" /></a>
    <a href="https://supabase.com"><img src="https://img.shields.io/badge/Data-Supabase-3ECF8E?style=flat-square" alt="Data: Supabase" /></a>
    <a href="https://pulihkedai.vercel.app/"><img src="https://img.shields.io/badge/Deploy-Vercel-000000?style=flat-square" alt="Deploy: Vercel" /></a>
  </p>
  <p>A flood-hit trader sends photos, a short video and a voice note. PulihKedai turns them into an itemised, evidenced loss report, matches it to aid schemes and, with consent, adds it to a register that officers can act on.</p>
  <p>
    <a href="https://pulihkedai.vercel.app/">Live demo</a> &middot;
    <a href="https://pulihkedai.vercel.app/officer">Officer dashboard</a> &middot;
    <a href="https://t.me/pulihkedai_bot">Telegram bot</a> &middot;
    <a href="DISCLOSURE.md">Disclosure</a>
  </p>
  <p><sub>All demo traders are fictional (<code>Sample:</code>). RM values are AI drafts that the owner confirms. Eligibility is indicative only.</sub></p>
</div>

---

## The problem

When floods hit, small traders such as kedai runcit, hawkers, workshops and salons lose stock and equipment. Then they fall through the gaps:

- **No cash aid for traders.** As of 5 Dec 2026, traders are not eligible for Bantuan Wang Ihsan. Extending it was only proposed on 19 Nov 2026, with aid to be based on verified damage ([NST](https://www.nst.com.my/news/nation/2026/11/1581260/zahid-propose-flood-aid-affected-small-traders), [Berita Harian](https://www.bharian.com.my/berita/nasional/2026/11/1720148/kerajaan-pertimbang-luaskan-bantuan-wang-ihsan-kepada-peniaga-kecil)).
- **No data on who was hit.** Selangor first has to collect data on affected traders before deciding on aid ([Business Today](https://www.businesstoday.com.my/2026/11/16/selangor-mulls-additional-aid-for-hawkers-and-traders-hit-by-floods/)).
- **Proof is hard.** Help such as bank flood financing asks for photographs of the damaged premises and business documents ([Maybank](https://www.maybank2u.com.my/maybank2u/malaysia/en/business/financing/government_aided/business/disaster-relief-facility.page)), and many traders are informal: 3.28 million informal workers in 2025 ([DOSM](https://www.dosm.gov.my/portal-main/release-content/informal-sector-and-informal-employment-survey-report-2025)).
- **Aid is scattered** across KUSKOP, SME Bank, BNM, banks, insurers and the state, each with different rules.

Floods cost Malaysia RM636.9 million in 2025 ([DOSM](https://www.dosm.gov.my/portal-main/release-content/special-report-on-impact-of-floods-in-malaysia2025)).

## The solution

**Photos in, verified claim out.**

1. **Capture.** The trader chats with the Telegram bot, or uses the web wizard, in BM, English or 中文 and sends photos, a short video and a voice note.
2. **Analyse.** AI lists each damaged item with a draft RM value and the photo or video frame it was seen in. The trader corrects and confirms every value.
3. **Match.** Fixed rules, not AI, match the trader to 7 aid schemes and show eligibility, missing documents and the source for each.
4. **Register.** With consent, the report is registered and its evidence sealed with a signed, tamper-evident timestamp. The trader gets a PDF and a link.
5. **Act.** Officers see every report live on a dashboard with a map, district totals, fraud flags and CSV export.

---

## Architecture

<div align="center">
  <a href="docs/diagrams/architecture.png">
    <img src="docs/diagrams/architecture.png" alt="PulihKedai architecture: capture (Telegram bot and web wizard), analyse and check (media pipeline with capture time and GPS, Gemini damage analysis, rule-based aid matcher, evidence checks with per-photo grades), register and act (consent, evidence seal over files plus their capture time and location, PDF report, officer dashboard)" width="1000" />
  </a>
  <p><sub>Click the diagram to view it at full resolution, or <a href="https://excalidraw.com/#json=4hUZWsHVghNvBFcDYeBYj,wmIxhDaV4ims5hRg9oWgBQ">open the interactive diagram in Excalidraw</a> (source: <a href="docs/diagrams/architecture.excalidraw"><code>architecture.excalidraw</code></a>).</sub></p>
</div>

## What we used

- **Web app:** Next.js 16, Tailwind v4 and shadcn/ui, for the trader wizard, report pages and officer dashboard (Recharts, Leaflet with OpenStreetMap).
- **Chat:** a Telegram bot built with grammY, using long polling.
- **AI:** Gemini 3.8 Flash through the Vercel AI SDK, reading frames, voice and text and returning zod-validated JSON. If AI fails, a clearly labelled mock analysis is used instead.
- **Media:** ffmpeg extracts up to 8 video frames and converts voice notes; exifr reads each photo's capture time and GPS (ffmpeg reads them from videos); every file gets a SHA-256 fingerprint.
- **Data:** Supabase Postgres and a private Storage bucket, accessed only from the server.
- **Aid rules:** plain TypeScript rules over hand-checked schemes. No AI in eligibility.
- **Evidence seal:** each original file's SHA-256 is bound to its capture time and GPS, and the root hash of all of them is signed with Ed25519. "Verify evidence" re-hashes the files and shows ✅ or ❌, so neither a file nor its recorded time or place can change unnoticed.
- **PDF:** @react-pdf/renderer with Noto fonts for BM, English and 中文.

## Built-in safeguards

- **The owner decides.** AI values are drafts; nothing is registered without explicit consent.
- **No hidden AI.** If the mock analyzer ran, the bot, web and PDF say "Simulated analysis".
- **Every photo is graded, not rejected.** Traders often report days later from their gallery, so each photo or video is marked 🟢 Verified (capture time and GPS near the shop, not before the flood), 🟡 Partial (one of them missing) or 🔴 Unverified (no metadata, such as a screenshot, or a time or place that contradicts the claim). Reports show "5 of 7 verified".
- **Officers get flags, not verdicts:** duplicate photos, a capture date before the flood, unverified captures, or no recorded flood for that district and date.
- **Taken on site.** On the web, "Take photo now" opens the phone camera and records its GPS; in Telegram, the trader shares their current location and photos sent in the next 15 minutes are stamped with it. Either way our server supplies the time, so live photos are 🟢 even when the file itself carries no metadata.
- **Drafts.** A web report is saved as a draft, so a trader can close the page and add photos later.

---

## Repository structure

| Path | Purpose |
| --- | --- |
| `src/app/` | Next.js pages and API routes |
| `src/components/` | UI components |
| `src/core/` | Reports, media pipeline, AI analyzer, aid rules, evidence checks, PDF, evidence seal |
| `src/bot/` | Telegram bot flow and channel adapter |
| `supabase/schema.sql` | Database tables, security rules and storage bucket |
| `scripts/` | Seed data, health checks, end-to-end test, tunnel |
| `sample-data/` | Fictional demo photos |
| `docs/` | Diagrams and demo runbooks |

## Quick start

**Prerequisites:** Node.js 22+, pnpm 10, and a Supabase project, Gemini API key and Telegram bot token.

```bash
pnpm install
cp .env.example .env.local     # fill in your keys; never commit this file
```

Run `supabase/schema.sql` once in the Supabase SQL editor. Then:

```bash
pnpm dev       # web app on http://localhost:3000
pnpm bot       # Telegram bot, in a second terminal
pnpm tunnel    # optional: public link so report links open on phones; restart the bot afterwards
```

Useful checks:

```bash
pnpm doctor    # is this laptop ready? (env, Supabase, Gemini, Telegram)
pnpm e2e       # full pipeline test, including the tamper check
pnpm check     # typecheck, lint and production build
```

Setting up a demo laptop from scratch? Follow [`DEMO-SETUP.md`](DEMO-SETUP.md). The full specification is in [`BUILD-SPEC.md`](BUILD-SPEC.md).

## Limitations

See [`DISCLOSURE.md`](DISCLOSURE.md). In short: RM values are drafts, eligibility is indicative and not a decision by any agency, and the evidence seal proves files were not changed after registration, not that the damage is real. Capture metadata can be stripped (Telegram "Photo" mode removes it, so the bot asks for "File") or, with effort, forged, so a 🟢 badge is strong evidence for the officer, not proof.
