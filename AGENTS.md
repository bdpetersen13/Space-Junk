# AGENTS.md — Space Junk

Glassmorphic NASA dashboard — 5 live panels, read-only, no user data stored.

## Stack & runtime 
- Next.js (App Router), React, TypeScript (`strict`), deployed to Vercel
- MapLibre GL JS for 2D maps and surface globes (EONET, ISS, Tiangong, Earth, Sun aurora). Globe.gl (three.js) is used only for the Orbit console’s 3D field. Neither needs an account or token.
- No separate backend
- No credentials. If one is ever added, it is a server-only environment variable and never reaches client code
- Caching — Next.js `fetch` cache

## Structure
- Panels — one directory per panel under `app/panels/<name>`
- Consoles — `app/consoles/<slug>/page.tsx` composes panels using the shared console shell
- Data — fetch in Server Components; never reach client
- Visuals — source values from `DESIGN.md` once it exists

## Upstream data

- Put shared provider adapters in `lib/server/sources/<provider>.ts` and pure parsers in `lib/sources/` without a `server-only` import.
- Reduce large responses inside `fetchSource`'s `select`. Next's data cache refuses entries over 2 MB.
- Respect the cache intervals, timeouts, and retry rules in `lib/server/politeness.ts`. Never call CelesTrak or Launch Library 2 from the browser, in tests, or in loops.
- CelesTrak: one download per set per 2-hour update, CSV, stop on any non-200, never from the browser or tests.
- Give each source a server-only base URL override and register it in `tests/e2e/support/sources.ts`.
- Leave Cache Components disabled so public Route Handlers can use segment-level `revalidate`.
- Sky console: the viewer's location is used only in the browser. Never send it to the server or any third party, and never put it in URLs, titles, logs, or error payloads. Remembering it is opt-in (`localStorage` only).

## Panel Contract
- 'ready' - usable data
- 'empty' - valid response with no displayable data
- 'error' - request, parsing, or upstream failure

keep distinct failure casuses distinct; do not merge them into 'no data'

## Never
- Never inline, comment, or expose any credential to client code
- Collapse distinct failure causes into one generic "no data" state
- Invent a NASA response shape without checking `Contract.md`

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
