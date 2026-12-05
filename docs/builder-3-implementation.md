# Builder 3 implementation and verification plan

Spec: `BUILD-SPEC.md`, including its v2.1 scaffold notes. Work began on `zhijian` and is saved on
`b3/telegram-integration` for review and integration.
The user authorized parallel engineers and completion of Builder 3. No merge, push, account creation,
outbound chat message or shared-data seeding is included in automated work.

## Approach

Keep the existing grammY transport and channel-neutral flow using Builder 2's shared core.
Harden state transitions, consent, recovery and transport boundaries with offline regression tests.
Use separate engineers for flow/session, Telegram transport, and evidence integrity; parent owns
demo diagnostics, docs, package scripts, integration and overall checks. File ownership is disjoint.
This follows the user's requested parallel execution. Existing core contracts and Builder 1 pages stay unchanged.

## Deliverables

- [x] Flow/session: BM, English and Chinese through profile, media, draft review, owner confirmation,
  deterministic aid, explicit registration decision and PDF/link delivery. Pin callbacks to the conversation
  and current review. Recover from failed analysis, sends and process restart.
- [x] Transport: Unicode-safe Telegram message chunks, private chats, bounded 20 MB downloads,
  document metadata/captions, safe errors, polling backlog preservation and graceful shutdown.
- [x] Evidence: re-download originals and authenticate signed timestamps; reject tampering and unsupported
  seal methods; preserve honest timestamp fallback and uncached verification responses.
- [x] Demo setup: read-only `pnpm doctor`, local secret handling and phone runbook.
- [x] Integration: full offline bot regression suite, core smoke including Chinese PDF and FFmpeg,
  and `pnpm check`.
- [ ] Live acceptance: Telegram phone flow, Supabase persistence, PDF delivery, public report link,
  and officer visibility within five seconds. Requires configured credentials and phone participation.

## Decisions and progress

- Ruling: Build on the approved BUILD-SPEC rather than request another design approval. The user asked
  for immediate parallel completion; no product or stack redesign is needed.
- Ruling: Keep WhatsApp and IOTA explicitly optional and unverified until required flows pass.
- Three engineers dispatched with exclusive source ownership; parent coordinates review fixes.
- Independent review identified stale review confirmation, album queue rejection propagation and caption
  recovery gaps. All were fixed, tested and independently re-reviewed without remaining findings in those paths.
- Initial installation hit the machine's 24-hour minimum package-age policy. The user approved using the
  exact locked packages with a command-only exception. Repository dependency policy is unchanged.
- Host is Node 25.6.0 and pnpm 11.25.0. Project pins pnpm 10.18.3; downloaded that exact CLI locally for checks.
- Existing `.env` was renamed to `.env.local` without displaying its contents. Telegram getMe and
  getWebhookInfo passed read-only checks; no active webhook. Supabase credentials are pending from teammate.
- Final `pnpm test:bot` passed 28 offline tests. `pnpm smoke:core` passed, including Chinese PDF and FFmpeg.
- Native Node 25 build exposed blocked loader loopback sockets. The installed Next.js guide documents
  workerThreads, with a compatibility fallback on newer Node. Added that setting and verified build on
  the locally downloaded Node 22.23.5 runtime; final build completion is recorded below.
- Full `pnpm check` passed with Node 22.23.5 and pnpm 10.18.3: route type generation, TypeScript,
  ESLint and production build, including all ten generated static pages.
- Read-only `pnpm doctor --live --demo` accepted Telegram and confirmed the local FFmpeg/fonts/cloudflared
  installation. It correctly failed remote demo readiness for missing Supabase credentials and a localhost
  PUBLIC_BASE_URL. It also reports mock fallback and optional sealing configuration honestly.
- Final review also identified early Telegram acknowledgement, new-message-ID resends after an uncertain
  upload, and credential-bearing diagnostic redirects. Polling now waits for each update with limit 1;
  ambiguous uploads are reconciled; the doctor uses HTTPS except explicit loopback and rejects redirects.
  Regression tests cover all three. Global sequential polling is intentional for this demo machine.
- A scoped follow-up found a new album file could arrive while an earlier receipt was still unresolved.
  The bot now explicitly says this new file was not processed and asks for `/resume` before resending it.
  A separate regression checks distinct file IDs, bytes and captions through this outage/recovery path.
- Final independent review approved the changes after scoped verification of every finding. All findings
  from that review are closed. Live acceptance remains unchecked pending credentials and phone testing.

## Review focus

Old buttons must not approve unseen edits. Collection consent must not imply registration consent.
A failed acknowledgement must not drop queued messages. A failed delivery must not re-register a report.
Mock reports and unverified aid sources must remain clearly disclosed. Secrets must not reach error logs.
