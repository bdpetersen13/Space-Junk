# Build Phase 0: the shared platform

## Summary

Prepare the groundwork every console needs, without changing anything a visitor sees. When this plan is done, the five shipped panels look and behave exactly as before and every existing test passes. In addition:

- one fetch helper handles JSON and text sources, reduces large payloads before caching, and protects rate-limited providers;
- one Playwright harness starts the app against a single mock upstream;
- pure parsing logic has unit tests;
- shared console components and the MapLibre base exist;
- `/consoles/<slug>` routing is in place;
- `DESIGN.md` and `AGENTS.md` describe the new structure.

Read `todo/README.md` (Shared rules, Phase 0) first. This plan turns that summary into steps.

## Working rules for every plan in `todo/`

These apply to this plan and to every console's `PLAN.md`.

1. **Read before writing code.** Read `AGENTS.md`, the root `PLAN.md`, `CONTRACT.md`, and `DESIGN.md`, plus the console's `PRD.md`, `CONTENT.md`, and `CONTRACT.md`. `AGENTS.md` also requires reading the relevant guide in `node_modules/next/dist/docs/` before writing code. Each step below names the guides it depends on.
2. **Check library docs before using a library API.** Use Context7 or the package README for satellite.js, globe.gl, astronomy-engine, fast-xml-parser, and MapLibre. Their APIs are named in the contracts, but versions move.
3. **Never let tests reach a real provider.** Every source has a base-URL override, and the harness points all of them at the mock server (step 2). CelesTrak and Launch Library 2 can block or throttle the IP, so never call them in a loop, a test, or a script.
4. **Each step ends green.** Run `npm run lint`, `npm run typecheck`, `npm run test:unit` (added in step 3), and `npm run test:e2e`, then commit. If a step can't end green, stop and report why rather than skipping checks.
5. **Keep the panel contract.** Statuses are `ready`, `empty`, and `error`, and the error kind stays distinct (`request`, `http`, `parse`, `schema`, `rate_limit`). Keep panel IDs stable, and keep `data-panel`, `data-state`, `role="alert"`, and labeled Retry buttons.
6. **Fix the docs when reality differs.** If an endpoint, field, or library behaves differently from its `CONTRACT.md`, update that contract in the same commit and say so in the PR description.
7. **Commits and branches.** One branch per plan (for example `console/phase-0`), one commit per step or sub-step. Never commit `.env.local`; the repository hook blocks it.
8. **Don't turn on Cache Components.** `node_modules/next/dist/docs/app/api-reference/functions/unstable_cache.md` recommends `use cache` in Next.js 16. However, Cache Components removes the route-segment `revalidate` export that the Orbit elements route relies on, and it would change every panel's caching. Keep the current `unstable_cache` and fetch-cache model.

## Before you start

- **Branch:** the dashboard code is on `codex/custom-agents` (commit `006fa1d`). Local `main` is still at the initial commit. Either merge `codex/custom-agents` into `main` first, or branch `console/phase-0` from `codex/custom-agents`.
- **Baseline:** run `npm ci`, `npm run lint`, `npm run typecheck`, and `npm run test:e2e`. Record the pass count. Every step must keep it.
- **Docs to read** (in `node_modules/next/dist/docs/app/`):
  - `api-reference/functions/unstable_cache.md`
  - `api-reference/functions/fetch.md`
  - `api-reference/functions/updateTag.md`
  - `guides/caching-without-cache-components.md`
  - `getting-started/route-handlers.md`
  - `api-reference/file-conventions/route.md`
  - `api-reference/functions/generate-static-params.md`
  - `guides/lazy-loading.md`
  - `guides/environment-variables.md`

## Structure and data flow

```text
lib/
  panel-result.ts                 unchanged
  server/
    fetch-json.ts                 becomes a thin wrapper over fetch-source.ts (no caller changes)
    fetch-source.ts               new: json | text modes, select inside the cache, size guard, timeouts, User-Agent, test allowlist
    politeness.ts                 new: per-provider minimum revalidate, timeout, stop-on-error flag
    sources/                      new: one adapter per provider (first file arrives with the Sun console)
  sources/                        new: pure parsers and calculations, no "server-only" import, unit-testable
components/
  console/                        new: console-shell.tsx, console-nav.tsx, source-stamp.tsx, status-chip.tsx
  maps/
    earth-imagery.ts              unchanged
    map-base.client.tsx           new: shared MapLibre setup extracted from the ISS and EONET maps
app/
  consoles/
    layout.tsx                    new: background, refresh, header with console navigation
  panels/layout.tsx               back link learns where it came from (?from=<console>)
lib/consoles.ts                   new: console registry (slug, name, descriptor, patch, shipped)
tests/
  e2e/support/                    new: mock-upstream.ts, next-app.ts, sources.ts, fixtures.ts
  unit/                           new: Playwright "unit" project (no browser)
```

- **Data path:**
  1. A panel's `data.ts` calls an adapter in `lib/server/sources/<provider>.ts`.
  2. The adapter calls `fetchSource()`, which wraps `unstable_cache`.
  3. Inside the cache, the adapter's `select` uses pure parsers from `lib/sources/<provider>/` to reduce and validate the payload.
  4. Only the small, typed result is stored. Failures are stored too, for the same lifetime, which is the backoff.
- **UI path:**
  1. `app/consoles/<slug>/page.tsx` renders `ConsoleShell` with a 12-column grid of panel Server Components, each in its own `Suspense` boundary.
  2. Client components receive display-ready data only.

## Build order

### Step 1: Console registry and expanded-panel back links

- Create `lib/consoles.ts`: `export const consoles = [{ slug: "sun", name: "Sun", descriptor: "Space weather from the Sun to Earth", patch: "/assets/mission-patches/space-weather.webp", shipped: false }, …]`. Include all seven consoles in README order, each with `shipped: false`. A console flips to `true` in its own plan's final step.
- `app/panels/layout.tsx` currently links "Back to dashboard" to `/`. Change it to read an optional `from` search parameter:
  - when `from` is a slug whose console has `shipped: true`, link to `/consoles/<slug>` with "Back to {name}";
  - otherwise keep the current link and label.
  - Preserve the existing `?apod=` handling in `PanelViewLink`.
- **Done when:** the existing tests pass unchanged, and `/panels/donki?from=sun` still shows "Back to dashboard" (Sun isn't shipped yet).

### Step 2: Shared Playwright harness

Four specs (`donki`, `eonet`, `iss`, `neows`) each contain about 60 lines that start `next start` and a mock server. Extract that code once.

- `tests/e2e/support/sources.ts` is a registry of every upstream:
  - each entry has `{ env, prefix, defaultReply }`, for example `{ env: "NEOWS_API_URL", prefix: "/neo/", defaultReply: json({ element_count: 0, near_earth_objects: {} }) }`;
  - the default reply is a valid empty response for that source;
  - start with the five current sources, and have every console plan add its own entries.
- `tests/e2e/support/mock-upstream.ts`:
  - one `node:http` server on `127.0.0.1:0`;
  - routes by path prefix, with a per-test override (`reply(prefix, response | (url) => response | "disconnect")`);
  - a request log (`requests(prefix)`) that captures method, URL, and headers.
- `tests/e2e/support/next-app.ts`:
  - spawns `next start --hostname 127.0.0.1 --port 0` with `env` built from the registry;
  - keeps today's pattern of a random UUID path segment per source per test, so the Next data cache in `.next/cache` never leaks between tests;
  - sets `UPSTREAM_ALLOWLIST` to the mock origin (step 3 enforces it);
  - waits for `Ready in` and kills the process on teardown.
- `tests/e2e/support/fixtures.ts` provides `export const test = base.extend<{ app: { url; upstream } }>(…)`.
- Migrate the four specs to the fixture **without changing a single assertion**. Leave the APOD specs as they are unless they share the same duplication.
- **Done when:** the test count and results match the baseline, and the four spec files are each at least 50 lines shorter.

### Step 3: Unit-test project (no new dependency)

- Change `playwright.config.ts` to define two projects: `e2e` (`testDir: "./tests/e2e"`) and `unit` (`testDir: "./tests/unit"`, no browser use). Playwright reads `tsconfig.json` paths, so `@/` imports work. Confirm this in the Playwright docs before relying on it.
- Scripts:
  - `"test:unit": "playwright test --project=unit"`
  - `"test:e2e": "npm run build && playwright test --project=e2e"`
- Rule: pure code lives in `lib/sources/**` and never imports `server-only`, which throws outside Next's server bundle. Adapters in `lib/server/sources/**` import that pure code.
- Add one trivial unit test (for example for the existing `getNeoDateBand`) to prove the setup works.
- **Done when:** `npm run test:unit` runs and passes in a few seconds.

### Step 4: `fetchSource()`, the generalized cache helper

Read `unstable_cache.md` and `fetch.md` first.

- Create `lib/server/fetch-source.ts`:

```ts
type SelectResult<T> = { ok: true; data: T } | PanelError; // select may return a schema error
type FetchSourceOptions<T> = {
  source: string;               // display name: "NOAA SWPC"
  tag: string;                  // cache tag, unique per URL family
  revalidate: number;           // seconds; must be >= politeness minimum
  mode?: "json" | "text";       // default "json"
  select?: (raw: unknown) => SelectResult<T>; // runs INSIDE the cache boundary
  selectVersion?: string;       // bump when select logic changes (part of the cache key)
  timeoutMs?: number;           // default 8_000; large files 20_000
  expectedStatus?: number;      // when set, redirects are not followed (a 301 is an http error)
  rateLimitCode?: string;       // existing NeoWs behaviour, kept until NeoWs is retired
  maxCachedBytes?: number;      // default 1_800_000
};
export async function fetchSource<T>(url: URL, options: FetchSourceOptions<T>):
  Promise<{ status: "ready"; data: T; retrievedAt: number } | PanelError>;
```

- Move the body of `requestJson` into it and keep its behavior: `cache: "no-store"` on the inner fetch, typed errors, `Retry-After` parsing, and caching of failures.
- **Text mode** returns the body string to `select`. In JSON mode, a parse failure stays `kind: "parse"`.
- **Size guard:** after `select`, measure `Buffer.byteLength(JSON.stringify(result))`.
  - Over `maxCachedBytes` in development: throw with the source name and size.
  - In production: return `{ status: "error", kind: "schema", detail: "{source} response too large to cache after reduction." }`.
  - Next.js would otherwise skip caching silently (`node_modules/next/dist/server/lib/incremental-cache/index.js`, around lines 544–556) and call the provider on every request.
- **Headers:** send `User-Agent: SpaceJunkDashboard/1.0`, with ` (+${process.env.SITE_URL})` appended only when `SITE_URL` (the public site address) is set. No personal details.
- **Compression:** in a harness test, log the `accept-encoding` header the mock receives. If it doesn't include `gzip` or `br`, set `Accept-Encoding: gzip, br` explicitly (CelesTrak asks for compressed transfer).
- **Test allowlist:** when `UPSTREAM_ALLOWLIST` is set, a URL whose origin isn't in it returns `{ kind: "request", detail: "Blocked outside the test allowlist: {origin}" }` without fetching. Production never sets it.
- **Keep the existing API:** rewrite `lib/server/fetch-json.ts` as `fetchJson(url, opts) => fetchSource(url, { ...opts, mode: "json" })`. Existing panels don't change.
- **Export the uncached request** as `requestSource(url, opts)`: the same User-Agent, compression, timeout, allowlist, and typed errors, without `unstable_cache`. Only Route Handlers that cache through ISR use it, because their payload is too large for the data cache (the Orbit `active` set).
- Unit-test the pure parts (size measurement, `Retry-After` parsing) by moving them into `lib/sources/http.ts`.
- **Done when:** all baseline e2e tests pass, a new harness test shows that a blocked origin yields a `request` error, and a forced oversize `select` result yields the schema error in a production build.

### Step 5: Politeness table and retry gating

- Create `lib/server/politeness.ts` with a record per provider: `{ minRevalidate, defaultTimeoutMs, stopOnError }`. Seed these providers:

| Provider | Minimum revalidate | Timeout | Stop on error |
|---|---|---|---|
| `celestrak` | 7,200 s (SOCRATES 21,600 s; SATCAT 86,400 s) | 20 s | Yes: no retry until `nextAttemptAt` |
| `ll2` | 1,800 s | 8 s | Yes: honor `Retry-After` |
| `swpc` | 60 s | 8 s | No |
| `jpl-ssd` | 3,600 s | 8 s | No |
| `donki` | 300 s | 8 s | No |
| `dsn` | 30 s | 8 s | No |
| `horizons` | 86,400 s | 20 s | No |
| `usgs` | 300 s | 8 s | No |
| `gdacs`, `nhc` | 900 s | 8 s | No |
| `mars-raw` | 3,600 s | 20 s | No |

- Each adapter passes its provider key, and `fetchSource` asserts `revalidate >= minRevalidate`, throwing in development.
- Add `retryAllowedAt(result, revalidate)`:
  - for stop-on-error providers it returns `retrievedAt + revalidate`, or `retryAt` when present;
  - Retry server actions for those providers refuse to call `updateTag` before that time;
  - Retry buttons render disabled with "Next attempt after {time}".
- **Done when:** a unit test covers the assertion and `retryAllowedAt`. No behavior changes for the shipped panels: their providers aren't stop-on-error.

### Step 6: Console shell, navigation, and shared chips

- `components/console/console-shell.tsx` (Server Component) takes `{ slug, children, sources }`. It renders:
  - the console header: patch image (`alt=""`), name as `h1`, and descriptor;
  - a 12-column panel grid (`.console-grid`);
  - an attribution footer listing `sources` with links.
- `components/console/console-nav.tsx` renders links from `lib/consoles.ts` where `shipped` is true, plus "Overview". It marks the current page with `aria-current="page"` and the cyan-dash motif, and collapses to a "Consoles" button below 768 px.
- `components/console/source-stamp.tsx` renders `{ source, observedAt?, retrievedAt }` as "NOAA SWPC · Updated 05:46 UTC". Server-rendered times are in UTC.
- `components/console/status-chip.tsx` takes `{ label, level: 0–5, word? }`. It renders the text (always printed) plus the color class `scale-0` / `scale-minor` / `scale-strong` from the README tokens.
- `app/consoles/layout.tsx` is the shared console chrome:
  - `ObservatoryBackground`, `DashboardRefresh`, and the existing header (wordmark, descriptor, `LocalClock`) with `ConsoleNav` added;
  - shared header markup is extracted from `app/page.tsx` into `components/dashboard/dashboard-header.tsx` so the home page and consoles use the same header.
- Build the remaining shared components only when a console first needs them. Their specs are in `todo/README.md`, and their owners are:
  - `StatTile` and `Sparkline`: Sun;
  - `ObjectDrawer` and `LayerToggle`: Orbit;
  - `Countdown`: Launches & Crew;
  - `TimelineItem`: Overview timeline.
- **Done when:** no console is shipped yet, so nothing new is reachable from navigation, and the home page looks identical. Compare screenshots at 1440×900 and 390×844 before and after (Playwright `toHaveScreenshot` with the GIBS tile routes stubbed, as today).

### Step 7: Shared MapLibre base

- Read the two existing map components (`app/panels/iss/iss-map.client.tsx`, `app/panels/eonet/event-map.client.tsx`). Extract what they share into `components/maps/map-base.client.tsx`:
  - map creation with `earthImagerySource` and `earthImageryLayer`;
  - projection choice (flat or globe);
  - attribution;
  - resize handling;
  - reduced-motion camera rules;
  - cleanup on unmount.
- The component exposes an `onReady(map)` callback and a `layers` prop: an ordered array of `{ id, add(map), remove(map) }` objects from a small registry in `components/maps/layers/`.
- Re-implement the ISS and EONET maps on top of it, with no visual or behavioral change.
- **Done when:** `iss.spec.ts` and `eonet.spec.ts` pass unchanged, and the before/after screenshots of both panels match.

### Step 8: `DESIGN.md` and `AGENTS.md`

- **`DESIGN.md`:**
  - Replace the "preserve the five-panel hierarchy" rule with the Overview + consoles layout: home shell, console header, 12-column console grid, and the transition-period "Panels" section.
  - Add the README's proposed tokens (`orbit-*`, `aurora-*`, `scale-*`) after checking their contrast against the composited glass.
  - Document the five asset families (A–E) with their sizes and rules.
- **`AGENTS.md`**: add short lines under "Structure" and a new "Upstream data" section. Leave the auto-generated Next.js blocks untouched.
  - Consoles live in `app/consoles/<slug>/page.tsx` and compose panels; panels still live in `app/panels/<id>`.
  - Provider adapters live in `lib/server/sources/<provider>.ts`; pure parsers live in `lib/sources/**` with no `server-only` import.
  - Cache only reduced data: the Next cache refuses entries over 2 MB, so reduce inside `fetchSource`'s `select`.
  - Respect `lib/server/politeness.ts`. Never call CelesTrak or Launch Library 2 from the browser, tests, or loops.
  - Every source has a base-URL env override registered in `tests/e2e/support/sources.ts`.
  - Don't enable Cache Components (reason in working rule 8).
- **Done when:** both files are updated in the same PR, and the reviewer can find each rule above in them.

### Step 9: Close out Phase 0

- Run the full check suite.
- Write the PR description: what moved, the before/after test counts, the screenshot comparisons, and the measured `accept-encoding` result from step 4.
- Update `todo/README.md`: mark Phase 0 done, and note any deviation from this plan.

## Regression table (no new panels in this phase)

| Panel | Must still be true after Phase 0 |
|---|---|
| `apod` | Hero behavior, `?apod=` navigation, and the expanded view are unchanged; all three APOD specs pass |
| `neows` | Ready, `EMPTY SKY`, rate-limit (`DATA PAUSED`), and error states unchanged |
| `donki` | Gauge bands unchanged (they change in the Sun plan, not here) |
| `eonet` | Map, selector, and empty and error states unchanged on the shared map base |
| `iss` | Live marker, last-known dimming (`opacity: 0.35`), signal loss and recovery, and errors unchanged on the shared map base |

## Test plan and defaults

- **Harness:** every e2e spec uses `tests/e2e/support/fixtures.ts`. Each source's default mock reply is a valid empty response, so a spec only configures the sources it tests.
- **Allowlist guard:** the harness always sets `UPSTREAM_ALLOWLIST`. One test asserts that a non-allowlisted origin produces a `request` error, which proves that no test can reach a real provider.
- **Unit project:** pure functions only, with no network and no Next runtime. Console plans add their parsers here (Kp bands, CSV and TLE-free OMM parsing, Horizons text, DSN XML grouping, and so on).
- **Screenshots:** use the home page and both maps, with GIBS tiles stubbed. Use them only for no-change refactors. Don't keep brittle screenshot tests for live data.
- **Defaults introduced:** User-Agent `SpaceJunkDashboard/1.0 (+SITE_URL)`; `maxCachedBytes` 1,800,000; timeouts of 8 s by default and 20 s for large files; the politeness minimums in step 5.
