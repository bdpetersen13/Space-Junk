# Space Junk — Console Roadmap

Status: planning documents, not active contracts. Sources and response shapes were checked against the live services on 2026-12-19 and 2026-12-20. Your decisions of 2026-12-20 are applied throughout (see [Decisions](#decisions-2026-12-20)). The root `CONTRACT.md`, `DESIGN.md`, and `AGENTS.md` remain the authority for the five shipped panels until a console's documents are promoted.

The completed dashboard baseline is `codex/custom-agents` (commit `006fa1d`). Phase 0 builds on that baseline in `codex/phase-0`. This `todo/` folder is untracked, so it follows you across branches.

## How to read this folder

Each console folder holds four documents:

| File | Answers | Audience |
|---|---|---|
| `PRD.md` | Why the console exists, who it serves, goals, non-goals, requirements, success measures, risks, open questions | You, before deciding to build |
| `CONTENT.md` | What the console shows: panels, layout, copy, states, interactions, icons, mission patches, badges | Design and front-end work |
| `CONTRACT.md` | Where every value comes from: endpoints, parameters, verified fields, limits, caching, state rules, acceptance criteria | Data-layer work and tests; mirrors the root `CONTRACT.md` style |
| `PLAN.md` | How to build it: numbered steps with the files to touch, what "done" means, and the checks to run, in the style of the root `PLAN.md` | You and the coding agent, while building |

One extra folder, `platform/`, holds only a `PLAN.md`: the shared groundwork (Phase 0) that every console needs before its own plan starts. It adds no panels, so it has no PRD, content, or contract.

When you build a console, move its `CONTRACT.md` sections into the root `CONTRACT.md` (or a `contracts/` folder), fold its visual decisions into `DESIGN.md`, and delete the folder. AGENTS.md says never to invent a response shape without checking the contract. Treat these files as that check for new sources, and re-verify any endpoint that has gone untouched for months.

## Vision

Space Junk becomes Earth's mission-control wall. It is a calm, read-only room where anyone can see, at a glance, what is happening on Earth, around it, and in the space nearby. It stays honest about what it knows and when it learned it. Every console answers one plain question:

| Console | Question it answers |
|---|---|
| Overview | "Is anything happening right now that I should know about?" |
| Orbit | "What is circling Earth, and how crowded and risky is it?" |
| Earth | "What is the planet doing today?" |
| Sun | "Is the Sun about to affect us?" |
| Near-Earth | "What is passing close to Earth, and should anyone worry?" |
| Deep Space | "Who is out there, how far away, and what are they seeing?" |
| Launches & Crew | "Who is going up, who is up there, and what happens next?" |
| Sky | "What can I see from where I am tonight?" |

## Console map

| Console | Folder | Route | Primary sources | Existing panels absorbed | Size | Build order |
|---|---|---|---|---|---|---|
| Platform (Phase 0) | [Complete](archive/platform/PLAN.md) | — | None (refactors and shared components) | — | M | 0 |
| Overview (hub) | [Complete](archive/overview/PLAN.md) | `/`, `/wall` | Every console's cached data; nothing new upstream | APOD stays as hero | M | 1 (home shell), then a tile per console, 9 (alert strip, timeline, wall mode) |
| Sun | [Complete](archive/sun/PLAN.md) | `/consoles/sun` | NOAA SWPC, NASA DONKI, SDO, SOHO | `donki` | M | 2 |
| Orbit | [Complete](archive/orbit/PLAN.md) | `/consoles/orbit` | CelesTrak GP/SATCAT/SOCRATES, satellite.js, globe.gl (3D) | `iss` | L | 3 |
| Earth | [Complete](archive/earth/PLAN.md) | `/consoles/earth` | NASA EONET, USGS, GDACS, NHC, NASA GIBS, NOAA GML, NASA GISS, NSIDC, NASA EPIC | `eonet` | L | 4 |
| Launches & Crew | [Complete](archive/launches-crew/PLAN.md) | `/consoles/launches-crew` | Launch Library 2 (free tier) | — | S | 5 |
| Deep Space | [Complete](archive/deep-space/PLAN.md) | `/consoles/deep-space` | DSN Now, JPL Horizons, NASA Exoplanet Archive, Mars raw images, curated Spotlight | — | M | 6 |
| Near-Earth | [Complete](archive/near-earth/PLAN.md) | `/consoles/near-earth` | JPL CAD, Sentry, Scout, Fireball, SBDB (replaces NASA NeoWs) | `neows` | M | 7 |
| Sky | [Complete](archive/sky/PLAN.md) | `/consoles/sky` | Computed in the browser (satellite.js, astronomy-engine) from Orbit and Sun data; curated IMO calendar | — | M | 8 |

Sizes: S ≈ 1–3 days, M ≈ 1–2 weeks, L ≈ 2–4 weeks for one developer, including tests.

Why this order: Phase 0 builds the shared helpers, components, and test harness every console uses. The Overview home shell comes next, because the consoles need navigation and a place to put their tiles, and the four shipped panels need somewhere to live until their consoles exist. Sun first because it fixes a real defect in a shipped panel (see [the Sun PRD](archive/sun/PRD.md)) with small, stable feeds. Orbit next because it is the signature feature behind the product's name. Earth reuses the shared map base. Launches & Crew and Deep Space are small, high-delight additions. Near-Earth is an upgrade of a working panel; its first three steps (re-pointing `neows` to JPL CAD and deleting `NASA_API_KEY`) are small enough to pull forward. Sky depends on Orbit and Sun data. The Overview's alert strip, cross-console timeline, and wall mode come last, once enough consoles feed them.

Sun is complete, including Overview Part B for Sun. Its [active contract](../contracts/sun.md) is in the main project documentation and its planning files are in [the archive](archive/sun/PLAN.md).

Orbit is complete, including Overview Part B for Orbit. Its [active contract](../contracts/orbit.md) covers the verified SATCAT fields and the [planning files](archive/orbit/PLAN.md) retain the original scope. Full GP catalog coverage remains open pending a documented query.

Earth is complete, including Overview Part B for Earth. Its [active contract](../contracts/earth.md) records the globe, Earth Events, hazards, vital signs, and EPIC data. The [planning files](archive/earth/PLAN.md) are in the archive.

Launches & Crew is complete, including Overview Part B and all three `overview-now` rows. Its [active contract](../contracts/launches-crew.md) records the 8 requests/hour Launch Library 2 budget, status and precision enumerations, `vid_urls` and year-to-date semantics, and crew count discrepancy rules. The [planning files](archive/launches-crew/PLAN.md) are in the archive (verify the 8 req/hr upstream log cadence in production over a day after deploying).

Deep Space is complete, including Overview Part B and the Observatory Spotlight teaser card. Its [active contract](../contracts/deep-space.md) records the order-preserving DSN XML parser, sequential JPL Horizons fleet distances, the Roman first-light Spotlight manifest, Mars raw rover feeds, and Exoplanet Archive TAP queries. The [planning files](archive/deep-space/PLAN.md) are in the archive. **Spotlight review reminder:** review `app/panels/deep-space-spotlight/manifest.ts` and re-run `node scripts/check-spotlight-links.mjs` by **2027-03-23** (`addedOn` 2026-12-23 + 90 days).

Near-Earth is complete, including Overview Part B and Option B migration (`neows` re-pointed to JPL CAD and `NASA_API_KEY` retired). Its [active contract](../contracts/near-earth.md) and updated root [CONTRACT.md](../CONTRACT.md) record the column-by-name JPL SSD rules, TDB → `≈UTC` conversion, H-to-diameter estimation, `pha=true` join, Sentry in-cache reduction, Scout coercion, fireball coordinate signs, and `/api/neo/sbdb/[des]` ISR Route Handler. The [planning files](archive/near-earth/PLAN.md) are in the archive.

Sky is complete, including Overview Part B (with client remembered-location ISS pass enhancement) and the 60-second zero-coordinate-leakage privacy suite (`tests/e2e/sky-privacy.spec.ts`). Its [active contract](../contracts/sky.md) and the top-level Privacy section in [CONTRACT.md](../CONTRACT.md) record browser-only computation (`astronomy-engine` + `satellite.js`), `/api/sun/ovation`, the Natural Earth public-domain 1,000-city picker (15 KB gzipped), and Web Worker pass prediction (measured **565 ms** for 50 objects over 72 h vs the ≤ 3,000 ms budget; overhead dome tick < 2 ms). The [planning files](archive/sky/PLAN.md) are in the archive. **Yearly meteor shower calendar reminder:** refresh `app/panels/sky-calendar/meteor-showers.ts` (`validFor: 2027`) from the IMO 2028 Working List before **2027-10-25** (when the 60-day calendar window enters 2028).

Overview Part C is complete, closing out the full Space Junk console roadmap. Its [active contract](../contracts/overview.md) records the agency-only alert strip (`overview-alerts`, including verified SWPC `Cancel Serial Number` suppression and same-day scale/watch deduplication), the `-24 h` to `+7 days` cross-console timeline (`overview-timeline`, verified against the USNO 2026-12-24 01:28 UTC Full Moon oracle), Wall mode (`/wall`, 8 scenes with `±4 px` burn-in drift and reduced-motion instant cuts), and the rendered Overview assets (`mission-patches/overview.webp` and `overview-icons/all-quiet.png`). The [planning files](archive/overview/PLAN.md) are in the archive.

## Information architecture

```text
/                         Overview: APOD hero, "Now" stack, console tiles, timeline, alert strip
/consoles/<slug>          A console: its panels in a grid, a console header, attribution footer
/panels/<panel-id>        One panel expanded (existing pattern, unchanged)
/wall                     Wall mode: full-screen rotation of console summaries
```

- Keep AGENTS.md's rule of one directory per panel under `app/panels/<panel-id>`. Add `app/consoles/<slug>/page.tsx` to compose panels. A console owns no data; panels do.
- Keep the existing panel IDs (`apod`, `neows`, `donki`, `eonet`, `iss`) so current tests keep passing. Give new panels console-prefixed IDs such as `orbit-conjunctions` and `sun-xray`.
- Put provider adapters that several panels share under `lib/server/sources/<provider>.ts` (for example `celestrak.ts`, `swpc.ts`, `jpl-ssd.ts`, `ll2.ts`). Each panel's `data.ts` calls an adapter and maps to its own `PanelResult<T>`.
- Client propagation needs orbital elements in the browser. Serve them from a Route Handler (`app/api/orbit/elements/[set]/route.ts`) that returns public data only. Other public Route Handlers: `app/api/orbit/satcat/[catnr]/route.ts`, `app/api/neo/sbdb/[des]/route.ts`, and `app/api/sun/ovation/route.ts` (for Sky). Dynamic ones use `revalidate` plus `generateStaticParams() { return [] }` so they are cached at runtime (ISR) and never fetched at build time; they never throw (see [Orbit contract](../contracts/orbit.md#1a-elements-route-handler-our-contract-to-the-browser)).
- Preserve query parameters across Overview ↔ console ↔ expanded panel, the same way APOD's `?apod=` survives expansion today.

## How the consoles connect

```text
CelesTrak elements ─┬─> Orbit (debris field, stations, census)
                    ├─> Sky (passes, overhead now)         computed in the browser
                    └─> Overview tile (objects tracked)

SWPC OVATION grid ──┬─> Sun (aurora panel)
                    ├─> Earth (aurora layer on the globe)
                    └─> Sky (aurora chance at your location)

Launch Library 2 ───┬─> Launches & Crew
                    ├─> Orbit ("launched this month" cross-link to CelesTrak last-30-days)
                    └─> Overview (next launch, people in space, timeline)

JPL CAD / Sentry ───┬─> Near-Earth
                    └─> Overview timeline (approaches inside 5 lunar distances)

Every console ──────> Overview tiles + timeline + alert strip
```

Shared data is fetched once per cache window on the server and reused. A second console never fetches the same upstream URL separately. Reuse the same adapter and cache tag.

## Shared rules (apply to every console)

### Data and state

- Keep the panel contract exactly: `ready` = usable data; `empty` = a valid response with nothing to display; `error` = request, HTTP, parse, schema, or rate-limit failure. Never merge distinct failure causes into a generic "no data".
- Every new panel exposes `data-panel`, `data-state`, a visible state label, `role="alert"` on errors, and a labeled Retry button, exactly like the shipped panels.
- Show the provider's own timestamp (observation, forecast, or epoch) and, separately, when we retrieved it, whenever both exist. State time zones. Server-rendered times use UTC; client-rendered times use the viewer's locale and zone, as the ISS panel does today.
- Never present computed values as observed ones. Label derived numbers ("Estimated from H magnitude", "Computed from orbital elements, epoch 2026-12-20 04:05 UTC").
- Never show placeholder data as live. Fixtures live only in `tests/fixtures/`.

### Credentials and privacy

- **Zero credentials.** Every source in the project is public and keyless. Near-Earth Option B moved `neows` from NASA NeoWs to JPL CAD and retired `NASA_API_KEY` across code, `.env.example`, `AGENTS.md`, `CONTRACT.md`, and tests (remember to delete `NASA_API_KEY` manually from local `.env.local` and Vercel project environment settings if still configured). If any credential is ever added in the future, it must remain a server-only environment variable, as `AGENTS.md` requires.
- No user data is stored or sent. The Sky console computes everything from the viewer's location **in the browser**; the server never receives coordinates. Remembering a location on the device is opt-in and uses `localStorage` only.
- Send a generic `User-Agent` (for example `SpaceJunkDashboard/1.0 (+<public site URL>)`) on server requests. Never include personal details.

### Caching and upstream politeness

- Fetch upstream data only on the server, through the shared cache helper. Never call a provider from client code, except tile and image URLs that the browser loads directly (GIBS tiles, SDO images, SWPC aurora images, Roman press images). Those carry no credential.
- **Next.js refuses to cache any entry over 2 MB.** The check is in `node_modules/next/dist/server/lib/incremental-cache/index.js:544–556`. `unstable_cache`, which `lib/server/fetch-json.ts` uses, sets `fetchCache: true`, so the cap applies to it. In development it throws; in production it warns and silently skips caching, so every request would hit the provider. Sources that exceed or approach 2 MB: CelesTrak `active` set (2.56 MB CSV, measured 2026-12-20), full GP (4.9 MB), SATCAT (6.8 MB), SOCRATES raw (19.4 MB), SWPC RTSW wind 1-minute (2.97 MB), NSIDC daily sea ice (1.92 MB). Reduce these **inside** the cached function so only the small result is stored.
- Respect each provider's published cadence. Never set a revalidate shorter than the source's update interval. Minimums are listed per source in each `CONTRACT.md`.
- When a provider asks clients to stop on errors (CelesTrak does), the Retry button must not bypass the backoff. Disable it until the backoff ends and say when the next attempt is allowed.

### Attribution

- Each console footer lists its sources with links. Specific requirements: RainViewer requires visible "Weather data by RainViewer" credit with a link; Launch Library 2 images carry per-image licenses (for example CC BY-NC 2.0) and credits; Roman press images carry per-image credits; NOAA GML asks for citation; GIBS imagery is credited as "Imagery: NASA GIBS" (already in `components/maps/earth-imagery.ts`).

### Testing

- Every source gets a server-only base-URL override for Playwright, following the existing `APOD_API_URL` / `ISS_API_URL` pattern. Names are listed in each `CONTRACT.md`.
- Cover every row of each console's state table, including partial failures, stale data, backoff, and rate limits.

## Phase 0: platform work before the first console

Completed on `codex/phase-0`. The five-panel dashboard remains the public home page. Verification covered all 42 original browser tests, two new cache and allowlist browser tests, and five unit tests. A local mock observed `Accept-Encoding: gzip, deflate`. A one-off pixel comparison of the original and final desktop, mobile, and expanded-map captures found differences only in the live ISS retrieval timestamp.

Step-by-step instructions: [`platform/PLAN.md`](platform/PLAN.md). Summary:

1. **Generalize `lib/server/fetch-json.ts`** into a source-agnostic helper:
   - Response modes are `json` and `text` (CSV, fixed-width text, or XML). The Deep Space adapter will parse DSN XML inside its selector.
   - A `select(raw) => reduced` step **inside** the cache boundary, so large payloads are reduced before storage. Add a dev-time size assertion (fail at about 1.8 MB).
   - Per-source politeness: minimum revalidate, backoff after 403, 429, or 5xx (CelesTrak: stop until the next 2-hour update; 5xx: at least 15 minutes), and a configurable timeout (8 s default; 20 s for large files).
   - A generic `User-Agent` header, and compressed transfer (CelesTrak asks for gzip or brotli). Confirm that Node's fetch negotiates it.
   - Cache typed failures and check stored retry deadlines before refreshing a stop-on-error source. A provider's `Retry-After` can outlive the usual cache interval.
2. **Shared components:** `ConsoleShell` (header, grid, attribution footer), `StatTile`, `Sparkline`, `Countdown` (client, local time, honors net precision), `TimelineItem`, `SourceStamp` (source and freshness), `StatusChip` (NOAA scales, GDACS levels, launch status), `LayerToggle`, `ObjectDrawer`.
3. **Shared map base:** extract the MapLibre setup from the ISS and EONET panels into `components/maps/` with a layer registry (imagery, terminator, aurora, events, quakes, satellites) so any console can compose layers.
4. **DESIGN.md update:** replace the fixed five-panel hierarchy with the Overview plus consoles layout, add the tokens below, and document the asset families.
5. **AGENTS.md update:** record the console structure, the 2 MB cache rule, and upstream politeness in Phase 0. Later plans add their own lines: Orbit adds globe.gl (three.js) for its 3D field, Near-Earth records zero credentials, and Sky adds the browser-only location rule.
6. **Shared Playwright harness:** one helper that starts `next start` against a single mock upstream with every source's base-URL override, replacing the copy in each spec (four specs repeat about 60 lines today).

## Overview home shell

Part A is complete on `codex/overview-home-shell`. APOD leads the Overview beside an ISS Now readout that shares the tracker's cached position. The four existing panels sit below the hero, with source links and refresh details in the footer. Console summaries and navigation appear as consoles ship.

The desktop transition grid pairs Near-Earth Objects and Space Weather in a 4/8-column split, with the two maps below. Two existing tests now assert the Overview placement. The APOD behavior tests, the rest of the original panel suite, and the new Overview tests passed. The final suite covered 47 browser tests and seven unit tests. The APOD card matched Phase 0 pixel for pixel in the mocked desktop and mobile captures.

## Visual system additions

### Proposed DESIGN.md tokens

Check every value for contrast against the composited glass background before adoption. Color is never the only signal; every color below appears with a label, a legend, or a shape.

| Token | Value | Use |
|---|---|---|
| `orbit-payload` | `#91CED3` | Active payload points (same hue as `accent-soft`) |
| `orbit-rocket-body` | `#C9B48A` | Rocket body points (muted brass; distinct from `warning`) |
| `orbit-debris` | `#9AA7AD` | Debris points (dust gray) |
| `orbit-station` | `#68D7DE` | Crewed stations (the live cyan accent) |
| `orbit-unknown` | `#5F767D` | Unknown objects |
| `aurora-low` → `aurora-high` | `#1F5E4A` → `#8FE3B6` | OVATION probability ramp, opacity scaled by probability |
| `scale-0` / `scale-minor` / `scale-strong` | `text-muted` / `warning` / `error` | NOAA R/S/G chips (0; 1–2; 3–5) and flare classes (A–C; M; X) |

### Asset families

All new art must match the four families already in `public/assets/`:

| Family | Format and size | Look | Existing examples |
|---|---|---|---|
| A. Mission patch | WebP, 512×512, transparent corners | Circular badge: deep navy fill (about `#0B1726`), steel-blue outer ring (about `#A9C3D9`, about 14 px), pale-blue line art (about `#C9DCEA`, 10–12 px strokes), exactly one cyan accent (about `#2ED3E6`: a dot, arrow, or point of light), sparse four-point sparkle stars. Flat, no text, no gradients beyond a soft glow on the accent. | `mission-patches/*.webp` |
| B. Category marker | PNG, 200×200 (rendered at 32 px and 64 px) | Navy disc with steel-blue ring; one flat, full-color glyph centered with about 22% padding | `eonet-icons/wildfire.png` |
| C. State illustration | PNG, 200×200, transparent | Outline-only pale-blue line art inside a thin circle; one accent (cyan check or dot, or amber detail) | `neows-icons/all-clear.png`, `donki-icons/stale-data.png` |
| D. UI glyph | Inline SVG, 16×16 grid | 1.5 px stroke, round caps and joins, `currentColor`, single path color, `aria-hidden="true"` (DESIGN.md rule) | The state icons in `components/dashboard/panel-state.tsx` |
| E. Map marker | PNG @1x 32 px and @2x 64 px | Monochrome line silhouette, readable at 24 px; dims to 35% opacity when stale | `iss-icons/iss-marker@2x.png` |

### New raster assets (master list)

Details, composition notes, and alt-text rules live in each console's `CONTENT.md`.

| Console | File | Family |
|---|---|---|
| Overview | `mission-patches/overview.webp` | A |
| Overview | `overview-icons/all-quiet.png` | C |
| Orbit | `mission-patches/orbit.webp` | A |
| Orbit | `orbit-icons/clear-orbit.png`, `orbit-icons/no-reentries.png`, `orbit-icons/catalog-paused.png` | C |
| Orbit | `orbit-icons/tiangong-marker.png` (+@2x), `orbit-icons/satellite-marker.png` (+@2x) | E |
| Earth | `earth-icons/earthquake.png`, `tropical-cyclone.png`, `flood.png`, `drought.png`, `tsunami.png` | B |
| Earth | `earth-icons/no-storms.png`, `earth-icons/quiet-quakes.png` | C |
| Sun | `sun-icons/quiet-sun.png`, `sun-icons/aurora-quiet.png`, `sun-icons/image-unavailable.png` | C |
| Near-Earth | `near-earth-icons/fireball.png` | B |
| Near-Earth | `near-earth-icons/quiet-atmosphere.png` | C |
| Deep Space | `mission-patches/deep-space.webp`, `mission-patches/observatory-spotlight.webp` | A |
| Deep Space | `deep-space-icons/dish-idle.png`, `deep-space-icons/no-raw-images.png` | C |
| Deep Space | `deep-space-icons/dsn-dish-marker.png` (+@2x) | E |
| Launches & Crew | `mission-patches/launches-crew.webp` | A |
| Launches & Crew | `launches-icons/launch-pad.png` | B |
| Launches & Crew | `launches-icons/no-launches.png` | C |
| Sky | `mission-patches/sky.webp` | A |
| Sky | `sky-icons/location-off.png`, `sky-icons/daylight.png`, `sky-icons/no-passes.png` | C |

Reused without change: `space-weather.webp` (Sun console patch), `near-earth-objects.webp` (Near-Earth console patch), `earth-events.webp` (Earth console patch), `iss-tracker.webp`, `apod.webp`, all EONET category icons, the ISS markers, `all-clear.png`, `rate-limit.png`, `stale-data.png`.

## Source index

Verified on the dates shown. "CORS" matters only if the browser loads the resource directly; all JSON is fetched server-side regardless.

| Source | Console(s) | Auth | CORS | Update cadence | Largest payload seen | Min revalidate |
|---|---|---|---|---|---|---|
| CelesTrak GP (`gp.php`) | Orbit, Sky, Overview | None | `*` | 2 h | 2.56 MB (`active` CSV; 958 KB compressed); 4.9 MB full catalog file | 2 h |
| CelesTrak SATCAT (`records.php`) | Orbit | None | `*` | 1–2× per day | 6.8 MB (full file) | 24 h |
| CelesTrak SOCRATES (`table-socrates.php`) | Orbit, Overview | None | `*` | 14+ h runs | 7.5 KB compressed (top 25 HTML) | 14 h |
| WhereTheISS.at | Orbit | None | — | ≈1 req/s limit | <1 KB | 30 s (existing) |
| NOAA SWPC JSON/products | Sun, Earth, Sky, Overview | None | `*` | 1 min–1 day | 2.97 MB (RTSW wind 1 m) | 1–5 min |
| NASA DONKI (CCMC) | Sun | None | `*` | Event-driven | 319 KB (CME 30 d) | 5 min (existing) |
| SDO / SOHO latest images | Sun | None | none (use `<img>`) | ≈15 min | 812 KB | Browser loads directly |
| NASA EONET v3 | Earth, Overview | None | `*` | Event-driven | — | 5 min (existing) |
| USGS GeoJSON feeds | Earth, Overview | None | `*` | 1 min | 21 KB | 5 min |
| GDACS API (`SEARCH`) | Earth | None | `*` | Event-driven | 113 KB | 15 min |
| NHC `CurrentStorms.json` | Earth | None | none | Advisory cycle (≈6 h) | 24 B (empty now) | 15 min |
| NASA GIBS WMTS tiles | Earth, Orbit | None | `*` | Daily or 30 min (per layer) | 20 KB/tile | Browser loads directly |
| NOAA GML Mauna Loa CO₂ | Earth | None | `*` | Daily | 434 KB | 12 h |
| NASA GISTEMP v4 | Earth | None | none | Monthly | 13 KB | 24 h |
| NSIDC Sea Ice Index v4 | Earth | None | none | Daily | 1.92 MB | 12 h (reduce in cache) |
| NASA EPIC | Earth | None | `*` | Daily | 11 KB metadata | 1 h |
| RainViewer (optional) | Earth | None | `*` | 5 min | <1 KB | 5 min |
| JPL SSD CAD / Sentry / Scout / Fireball / SBDB | Near-Earth, Overview | None | none | Hourly–daily | 597 KB (Sentry full) | 1–6 h |
| JPL Horizons | Deep Space | None | none | On request | 5 KB | 24 h |
| DSN Now `dsn.xml` + `config.xml` | Deep Space, Overview | None | `*` | ≈5 s (feed) | 19 KB | 30 s |
| NASA Exoplanet Archive TAP | Deep Space | None | none | Weekly | <1 KB (aggregates) | 24 h |
| Mars raw images feed | Deep Space | None | `*` | Several times per day | 2 KB per item | 1 h |
| Launch Library 2 (2.3.0) | Launches & Crew, Overview | None (15 req/h; no paid key, by decision) | `*` | Minutes | 186 KB (stations, detailed) | 30–60 min |
| NASA NeoWs (existing, being retired) | Near-Earth until its `PLAN.md` step 2 | `NASA_API_KEY` (deleted in that step) | — | Daily | — | 15 min (existing) |
| NASA APOD (existing) | Overview, Deep Space | None | — | Daily | — | 1 h (existing) |

## Decisions (2026-12-20)

| # | Question | Decision | Where it lands |
|---|---|---|---|
| 1 | 3D orbital shells | **globe.gl (three.js) for the Orbit hero field only**; MapLibre everywhere else. CesiumJS (heavy, token-oriented imagery), deck.gl on MapLibre (surface camera), and raw three.js (more code) were rejected. | [Orbit PRD](archive/orbit/PRD.md), [Orbit contract](../contracts/orbit.md), [Orbit plan](archive/orbit/PLAN.md) |
| 2 | One credential or zero | **Zero (shipped).** `neows` moved to JPL CAD; `NASA_API_KEY` deleted across repo. | [Near-Earth contract](../contracts/near-earth.md), [Near-Earth plan](archive/near-earth/PLAN.md) |
| 3 | AI daily briefing | **Not built.** It would have been a short, model-written summary of the data already on the page, and it would have added an LLM key. | `overview/*` |
| 4 | Launch Library 2 paid key | **No.** Stay on the free 15 requests/hour; budget levers are documented. | `launches-crew/CONTRACT.md` |
| 5 | Kp gauge bands | **Align with NOAA.** Correction found while verifying: NOAA counts Kp 4.67 ("5−") as G1, so Storm starts at 4.67, not 5. Quiet ≤ 3.33 stays. | [Sun contract](../contracts/sun.md#2d-gauge-bands-and-g-level-decided-2026-12-20), [Sun plan](archive/sun/PLAN.md) step 2 |

### Still open

- **Full catalog coverage.** CelesTrak documents group, name, and special queries, but I found no documented URL for the full GP catalog, although its directory lists `gp-data.csv` (4.9 MB). Phase 1 shows active payloads, stations, the four named debris clouds, and decaying objects. Full coverage needs a confirmed query (see [Orbit contract](../contracts/orbit.md)).
- Each PRD keeps its own smaller open questions, with a recommendation for each. The plans assume the recommendation unless you say otherwise.

## Verification log (2026-12-19 → 2026-12-20)

Findings that shaped these documents:

- **CelesTrak** (usage policy updated 2026-11-16): download each dataset once per 2-hour update, prefer `FORMAT=csv` (about one third the size of JSON), and stop on any non-200 or risk an IP firewall block. Five-digit catalog numbers ran out on 2026-07-11, so TLE can no longer represent new objects; use OMM CSV or JSON with satellite.js `json2satrec` (confirmed in its docs). The highest catalog number in the sets checked was 101,527 (CYGNUS NG-25, stations set); CelesTrak's banner reports the official catalog at 101,716.
- **SWPC** Service Change Notice 26-21 converted K-index products to standard JSON objects (verified) and removed `/products/solar-wind/*` (verified 404). The replacements are `/json/rtsw/rtsw_wind_1m.json` and `rtsw_mag_1m.json`, which carry `source` and `active` fields. Sources seen: ACE, IMAP, SOLAR1.
- **GIBS:** Suomi NPP layers stopped at 2026-11-02 and MODIS Terra true color at 2026-12-02. Use `VIIRS_NOAA20_CorrectedReflectance_TrueColor` (default date 2026-12-20). Fire-detection vector tiles appear in GetCapabilities, but every tile tested returned 404.
- **GraceDB** (gravitational waves): the last real superevent was S251118cm on 2025-11-18, when observing run O4 ended. Excluded until the next run.
- **Launch Library 2:** officially 15 requests per hour without a key. `astronauts?in_space=true` includes non-humans (Starman, Laika). Crew counts disagree: space-station `onboard_crew` gives ISS 7 + Tiangong 6; the astronaut list gives 10 humans; Open Notify gives 12.
- **Roman Space Telescope:** first images were released 2026-12-07. No API serves the press images; seven official image URLs, credits, and article links were extracted from the NASA release (see `deep-space/CONTRACT.md`). APOD featured them on 2026-12-08 and 2026-12-10.
- **JPL Horizons:** Voyager 1 is 173.478 au from Earth (24.05 light-hours), beyond one light-day (173.145 au). IDs verified for ten spacecraft.
- **JPL CAD:** Apophis passes 0.000254 au (about 38,000 km) from Earth on 2029-04-13 21:46 TDB. The `pha=true` filter works (used to keep the PHA flag after leaving NeoWs).

Later checks on 2026-12-20, made while applying your decisions:

- **CelesTrak set sizes** (one download each, all HTTP 200): `active` 16,949 objects, 2,557,993 B CSV, 958,113 B compressed; `last-30-days` 155; Fengyun-1C debris 1,996; Cosmos 2251 debris 578; Iridium 33 debris 108; Cosmos 1408 debris only 2. 18 `active` objects carry epochs in the future. Payloads attached to stages appear as `X & Y R/B`.
- **NOAA Kp → G mapping:** the Kp forecast product labels `kp` 4.67 and 5.00 as `G1`, and everything ≤ 3.67 as no scale.
- **Next.js 16.5 local docs:** a dynamic Route Handler needs `generateStaticParams` returning `[]` for runtime ISR, and an error thrown during ISR revalidation is retried on the next request (so CelesTrak handlers must return cached error payloads instead of throwing). `next/dynamic` with `ssr: false` works only from Client Components.
- **globe.gl 2.46.2** (MIT): particles at altitude, paths with per-point altitude, slippy-tile or image textures, TypeScript types, and an official satellite.js example. **GIBS WMS** returns the Blue Marble layer as one equirectangular JPEG (4096×2048, 939 KB), used as the 3D globe's texture.
- **Launch Library 2 enumerations:** 9 launch statuses (including `In Flight` and `Deployed`, which must not count as "next"), 17 NET precisions, 23 mission types.
- **NSIDC Sea Ice Index v4** column layout and the climatology median column verified; the Antarctic file exists. **GIBS IMERG** tile verified.
- **astronomy-engine:** `Illumination` returns `phase_fraction` and `mag`; `SearchMoonQuarter` returns `{ quarter, time }`.
- **fast-xml-parser:** `preserveOrder: true` keeps the DSN feed's station/dish sibling order.
