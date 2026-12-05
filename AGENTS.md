<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## PulihKedai project rules

- `BUILD-SPEC.md` is the single source of truth. Read its "v2.1 scaffold notes" before writing code.
- Ground rules: never claim AI ran when the mock was used; RM values are drafts; aid matching is deterministic, never via the LLM; register only after consent; no real personal data (prefix samples with `Sample:`); secrets only in `.env.local`.
- `cacheComponents` is on. Do not use `export const runtime`. Wrap anything reading params/searchParams in `<Suspense>`. Wrap route handler bodies in `handle()` from `src/lib/api.ts`.
- Use relative imports inside `src/core` and `src/bot`: the bot runs under plain `tsx`. Never import `src/core` runtime code into `"use client"` files; use `src/lib/client.ts`.
- `pnpm check` must pass before merging to `main`. `pnpm smoke:core` runs the core checks offline.
