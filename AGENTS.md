# AGENTS.md — Space Junk

Glassmorphic NASA dashboard — 5 live panels, read-only, no user data stored.

## Stack & runtime 
- Next.js (App Router), React, TypeScript (`strict`), deployed to Vercel
- MapLibre GL JS — for both map panels, EO Net, and the ISS panel; it needs no account or token, keeping the project at exactly one credential
- No separate backend
- NASA API key — server-side env var only
- Caching — Next.js `fetch` cache

## Structure
- Panels — one directory per panel under `app/panels/<name>`
- Data — fetch in Server Components with NASA key; never reach client
- Visuals — source values from `DESIGN.md` once it exists

## Panel Contract
- 'ready' - usable data
- 'empty' - valid response with no displayable data
- 'error' - request, parsing, or upstream failure

keep distinct failure casuses distinct; do not merge them into 'no data'

## Never
- Inline or comment the NASA API key
- Never expose the key to client code
- Collapse distinct failure causes into one generic "no data" state
- Invent a NASA response shape without checking `Contract.md`
