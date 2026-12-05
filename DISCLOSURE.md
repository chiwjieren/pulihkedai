# Disclosure

## Built at the event
PulihKedai was built from scratch during the ATOX × TAMAPUSC Malaysia AI Hackathon, 5–6 Dec 2026 (APU KL).
The repository started empty on 5 Dec 2026. Scaffolding was generated with `create-next-app` and the
shadcn/ui CLI, with help from an AI coding assistant (Claude Code).

Reused code from prior projects: none. <!-- update if this changes -->

## Libraries
Next.js 16, React 19, Tailwind CSS 4, shadcn/ui (Base UI), lucide-react, sonner, Recharts,
Vercel AI SDK 7 (`ai`, `@ai-sdk/google`), zod 4, `@supabase/supabase-js`, grammY,
Leaflet + react-leaflet (officer map), `@react-pdf/renderer`, `ffmpeg-static` (FFmpeg), `exifr`, `tsx`. Fonts: Noto Sans and Noto Sans SC (SIL OFL).

## AI
- **Gemini 3.8 Flash** (`gemini-3.8-flash`) via Vercel AI SDK 7 + `@ai-sdk/google`. It turns frames and the voice note into structured JSON.
- A **mock analyzer** (keyword rules) runs when AI is unavailable. Reports record which one ran, and the UI
  shows "Simulated analysis" for mock results.
- Aid eligibility is **not** decided by AI. It comes from deterministic rules in `src/core/aid.ts`.

## Infrastructure
Supabase (Postgres + Storage), Telegram Bot API (grammY). WhatsApp Cloud API test mode, if built.

## Data sources
- Aid scheme terms come from public news sources. Each has a citation and date checked in `src/core/schemes.ts`.
- Flood events come from public sources, with URLs in `src/core/floodEvents.ts`.
- Officer map tiles are © OpenStreetMap contributors (ODbL), loaded from tile.openstreetmap.org by the officer's browser. Trader coordinates are plotted only when the trader shared their location.
- All demo traders are fictional and prefixed `Sample:`.

## Limitations
- RM values are AI drafts that the owner must confirm.
- Eligibility is indicative only. Confirm with the agencies.
- A mock fallback exists.
- WhatsApp runs in test mode.
- Evidence sealing, if built, is a prototype.
- This is not an official damage assessment.
