# Builder 3 demo runbook

BUILD-SPEC.md is authoritative. Finish Telegram before optional WhatsApp or IOTA work.

## Prepare the laptop

1. Use Node.js 22+ and pnpm 10. Install the lockfile with `pnpm install --frozen-lockfile`.
2. Copy `.env.example` to `.env.local` only if `.env.local` does not exist. Never overwrite teammates' existing credentials. Keep it ignored by git.
3. Get `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` privately from Builder 2. They must have run `supabase/schema.sql`. Do not put the service-role key in browser code.
4. In Telegram, open the verified @BotFather account, run `/newbot`, choose a name and username, and save the issued token as `TELEGRAM_BOT_TOKEN` in `.env.local`. Never paste it into chat, screenshots, git, or shell command arguments.
5. Configure `ANALYZER=gemini` and the Gemini key from Builder 2 for a real analysis run. Use `ANALYZER=mock` for an explicitly simulated rehearsal. Missing keys or Gemini failures also trigger mock fallback. Check the report's actual analyzer, not just the environment setting.
6. Set a non-default `OFFICER_PASSCODE` before making the app public. Use fictional demo names beginning with `Sample:`.
7. Evidence sealing is optional. Leave `NOTARY=` empty for the required flow. To use signed timestamps, set `NOTARY=timestamp` and create a random 32-byte hex seed directly in `.env.local` through your local secret-management workflow. Keep the seed private and unchanged for verification. IOTA is not implemented; `NOTARY=iota` falls back to timestamp signing.

Prefer Node.js 22 LTS on this demo machine. Next.js uses worker threads for CSS loaders because local
worker sockets are restricted here. Newer Node versions can fall back to socket-based loader processes
because of a documented worker teardown compatibility issue. Do not force worker threads on those runtimes.

## Start the demo

Run each persistent process in its own terminal, from the repository root:

```powershell
pnpm dev
```

```powershell
cloudflared tunnel --url http://localhost:3000
```

Copy the HTTPS tunnel origin into `PUBLIC_BASE_URL` in `.env.local`, without a trailing path. A quick tunnel URL changes when restarted. Restart the bot whenever this URL or credentials change.

```powershell
pnpm doctor --live --demo
pnpm bot
```

The doctor uses read-only service requests. It never sends chat messages or creates demo reports. A pass does not replace the conversation test below. Keep only one polling bot process running for this token. Telegram long polling needs no webhook or public URL; the tunnel is for web report links. An existing Telegram webhook must be deliberately removed before polling can work.

Polling processes one update at a time and waits for that update's work before acknowledging it.
This protects pending uploads during restarts. Analysis can briefly delay other chats on this demo bot.

Builder 2 can seed the dashboard with `pnpm seed`. This writes shared data; coordinate it with the team instead of reseeding during a live pitch.

## Phone acceptance run

1. Open the bot in a private chat. `/start`, choose BM, agree to collection, and enter `Sample: Mei, Sample: Kedai Runcit Mei`.
2. Choose grocery, type `Kuala Selangor, Selangor`, answer all four business questions, and select the staged flood date.
3. Upload three staged photos, a 10-second video and a BM voice note. Mention rice and a fridge. Files must be at most 20 MB each and there can be at most ten originals per report. Photos sent as files preserve EXIF better than Telegram-compressed photos. Telegram also strips some original metadata, so a missing EXIF date is not a fraud finding.
4. Finish upload. Check frame references, draft RM values and the actual analyzer disclosure. Edit item 2 using `2 250`, remove an item if desired with `-3`, then confirm all remaining items.
5. Check KUSKOP's indicative match, BWI's not-eligible status, exact status flag text, missing documents and source notes. These come from core rules.
6. Agree to register. Confirm PDF delivery, open the report link on the phone and have Builder 1 confirm dashboard visibility within five seconds. Record the report ID for diagnosis, without recording real personal data.
7. Repeat in Chinese with a Chinese voice note. Inspect Chinese item names in the delivered PDF.
8. Start a separate `Sample:` report and reuse one staged photo. Confirm the duplicate flag names the other report and is visible to the officer.
9. Rehearse with `ANALYZER=mock`. Confirm "Simulated analysis" appears in the bot, report page and PDF. Separately test Gemini failure with Builder 2; a configured key alone does not prove the real analyzer ran.
10. Decline registration on another report. PDF delivery must still work, and that report must stay off the registered officer list.
11. If timestamp sealing is configured, verify unchanged evidence, then test a modified original using a disposable `Sample:` report with Builder 2. Verification must fail. Preserve the original fixture; never tamper with another teammate's demo report.

Repeat the primary run ten times before the Sun 6 Dec 11:00 MYT feature freeze. Save a backup screen recording using only fictional data. Submission is due at noon MYT; the spec targets submission at 11:30.

## Recovery

- No bot reply: check the process, credentials and `pnpm doctor --live`. A `409` usually means another polling process or an active webhook.
- Media rejected: shorten video or reduce file size; send supported image, video or audio formats. Keep uploads within one report sequential.
- Upload outcome unknown: send `/resume` so the bot can check whether storage already committed the file.
  If it explicitly says a new file was not processed, resend that file after recovery. Do not restart an
  entire album just because one upload response was interrupted.
- Analysis fails: use the bot's retry path. `/reset` starts a new conversation; it does not delete the old report or stored files.
- After restarting the bot, send `/resume` to show the current step and recover unfinished work.
- PDF delivery fails after registering: retry the finish action. A transport retry must not imply new consent or create a second report.
- Phone cannot open the report: restart the tunnel if needed, update `PUBLIC_BASE_URL`, restart the bot, and open a newly sent link. `localhost` on a phone refers to the phone itself.
- Registration succeeds without a seal: check the signing key. An optional sealing failure must never be described as successful sealing.
- Optional WhatsApp remains outside the verified demo until Meta test-number access, authenticated webhook processing, adapter behavior and phone delivery are tested.

## Offline checks

```powershell
pnpm test:bot
pnpm smoke:core
pnpm check
```

Offline tests use synthetic `Sample:` data and mocked external service boundaries. They do not prove live Telegram, Gemini, Supabase, webhook or tunnel availability.
