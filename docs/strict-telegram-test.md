# Strict Telegram integration test, 5 December 2026

Scope: Telegram only. WhatsApp is excluded by the team. Tests use the current `zhijian` integration
with the reviewed Builder 3 commit `fd4263e`, preserving newer B1/B2 work.

## Current result

The fallback path works against the live Supabase project. Real AI acceptance is blocked by Google's
daily free-tier quota for `gemini-3.8-flash`. The supplied-media run correctly exits nonzero when Gemini
falls back to mock. No AI accuracy or voice-transcription success is claimed for that run.

## Evidence

| Check | Result |
| --- | --- |
| Offline bot/transport/notary/config regression suite | 32 passed, including location and stored-frame readability regressions |
| Core smoke | Passed, including Chinese PDF and FFmpeg |
| Full type generation, TypeScript, ESLint and production build | Passed using Node 22.23.5 and pnpm 10.18.3 |
| Live Supabase tables, private bucket, upload/signed URL/download | Passed |
| Telegram identity and polling startup | Passed, `@pulihkedai_bot` |
| Live generated photo/video/audio core E2E | Passed with disclosed mock fallback; own reports and storage cleaned up |
| Supplied five photos and M4A through bot flow + live core | 23 passed, 2 failed, exit 1 |
| Local/public report and officer APIs | 12 passed |
| Rendered report mock badge and English language toggle | Verified in browser |
| Sample PDF first page | Rendered and inspected; mock disclosure and five frame thumbnails visible |
| Phone conversation | User confirmed pass; screenshot shows PDF `PK-5A687` and corrected HTTPS report link |

The supplied-media run validates six original hashes, five sequential JPEG frames, draft values,
owner edits, stale confirmation rejection, separate registration consent, PDF output, the officer
register, confirmed insurance totals, signed-timestamp verification and cross-report duplicate flags.
Its Telegram adapter is captured locally, so that run does not prove delivery through Telegram's API.

The generated-media E2E also verifies video extraction, refuses registration without consent, detects
a tampered original and cleans up only records it created. Its successful exit permits mock fallback,
which is why the stricter supplied-media harness separately asserts the actual analyzer.

## Failures and fixes

- `zhijian` initially omitted the hardened B3 commit. The user approved integration. Preserve the
  newer race-safe media pipeline, fresh signed downloads, B2 doctor/E2E scripts and B1 map dependencies.
- Newly declared Leaflet dependencies were not installed. Synced the existing lockfile; no package
  versions changed for this test.
- The diagnostic name conflict was resolved with `pnpm doctor` retaining B2's storage/Gemini checks
  and `pnpm doctor:bot` providing B3's local/read-only checks.
- Original media can commit before derived frames. Recovery now retains incomplete media and blocks
  analysis rather than acknowledging an original as a completed upload. Photo recovery downloads its
  frame and checks its hash; a frame database row alone is insufficient. Video recovery is deliberately
  conservative: an uncertain video may require `/new` and resending the files.
- The phone user entered district and state in separate messages. The parser previously required a
  comma and repeated its prompt. Added persisted district/state follow-ups, canonical state validation,
  BM/EN/Chinese prompts, GPS preservation and `/resume` support. Kajang then Selangor and Kota Bharu
  then Kelantan are regression cases.
- `PUBLIC_BASE_URL` pointed to localhost. Started a temporary cloudflared tunnel, changed only that
  environment value and restarted the bot. The HTTPS report URL now responds. Keep the tunnel and
  web server running; a new quick tunnel requires updating the URL and restarting the bot again.
- A raw HTTP report-shell check initially expected client-loaded report contents in server HTML.
  Corrected it to check the page shell; actual hydrated ID and mock disclosure were independently
  observed in the browser. This was a test expectation issue, not a report-page defect.

## Real AI blocker

Google model metadata returned HTTP 200, but generation returned HTTP 429. The response explicitly
reported the free-tier daily request limit of 20 for this model was exhausted. A text-only SDK probe
with retries disabled confirmed 429 immediately. Default SDK retries explain why earlier attempts
appeared as 20/45-second timeouts.

Use an approved key/project with available quota and rerun the strict harness to sign off real AI.
Do not increase timeouts or relabel mock output as Gemini. The reported retry interval was about
18 hours, beyond the Sunday noon submission deadline in the build spec.

## Reproduce

```powershell
pnpm test:bot
pnpm smoke:core
pnpm check
pnpm doctor:bot --live --demo
pnpm e2e
pnpm test:telegram:live --keep
```

The live supplied-media command sends the provided media to the configured Supabase project and
Google Gemini. The user explicitly approved those destinations and the visible photographic content
for this test. It keeps one fictional `Sample:` report with `--keep`; auxiliary test reports are
removed. Omit `--keep` to remove its primary test report too. Never delete unrelated team data.

Local artifacts and redacted logs are under ignored `tmp/strict/`. The retained automated report is
`PK-B1CF9`. It is a simulated analysis and must remain labelled accordingly.
