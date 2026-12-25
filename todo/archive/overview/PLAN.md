# Build the Overview (home) console

## Summary

The Overview replaces today's five-panel home page with a mission-control hub: APOD as the hero, a "Now" stack, one tile per console, official alerts, a cross-console timeline, and a wall mode for unattended screens. It owns no upstream data: every value comes from a console adapter's cached result (`overview/CONTRACT.md`, first rule). No AI briefing (decided 2026-12-20).

It ships in three parts, because it depends on the consoles:

| Part | When | What |
|---|---|---|
| A. Home shell | Build order 1, right after Phase 0 | New home layout: header with console navigation, APOD hero, "Now" stack (ISS line), hidden tiles grid, a transition "Panels" section holding the four shipped panels, attribution footer |
| B. Tile hook | Final step of every console plan | Each console adds its `summary.ts`, its tile, its "Now" rows, and removes its old panel from the "Panels" section |
| C. Cross-console features | Build order 9 | Alert strip (as soon as Sun and Earth exist), timeline (three or more consoles), wall mode (last) |

## Before you start

- `platform/PLAN.md` is complete: console registry, harness, `fetchSource`, console shell, and shared header.
- Read `overview/PRD.md`, `overview/CONTENT.md`, `overview/CONTRACT.md`, and the root `CONTRACT.md` APOD section (the hero stays exactly as specified there).
- Next.js docs (`node_modules/next/dist/docs/app/`):
  - `getting-started/layouts-and-pages.md`
  - `guides/streaming.md` (parallel `Suspense` boundaries)
  - `api-reference/functions/connection.md`
  - `api-reference/functions/use-router.md` (`router.refresh` for wall mode)
  - `api-reference/functions/use-search-params.md`

## Structure and data flow

```text
app/
  page.tsx                             home: header + nav, alert strip slot, hero row, tiles, Panels section, timeline slot, footer
  panels/
    overview-now/{panel.tsx,data.ts}           "Now" stack (rows come from console adapters)
    overview-alerts/{panel.tsx,data.ts}        Part C
    overview-timeline/{panel.tsx,data.ts}      Part C
  consoles/<slug>/summary.ts           one per console (Part B), getConsoleSummary()
  wall/
    page.tsx                           Part C
    scenes/<slug>-scene.tsx
    rotation.client.tsx
components/
  overview/
    console-tile.tsx                   renders one PanelResult<ConsoleSummary>
    tiles.ts                           ordered list of { slug, getSummary } for shipped consoles
lib/
  console-summary.ts                   ConsoleSummary type (overview/CONTRACT.md §1)
  sources/alerts/rules.ts              Part C, pure qualifying rules (unit-tested)
  sources/timeline/*.ts                Part C, pure item builders per source (unit-tested)
```

- **Home render:** `app/page.tsx` awaits `connection()` (as today) and renders each region in its own `Suspense`.
  - Tiles call `getSummary()` functions, which call console adapters, which hit the shared cache. The Overview adds no fetch and no cache tag.
  - `DashboardRefresh` keeps refreshing every 30 seconds while the tab is visible.
- **Navigation:** `ConsoleNav` (Phase 0) lists shipped consoles only, so it renders nothing in Part A. Each console's ship step flips `shipped: true` in `lib/consoles.ts`.

## Build order

### Part A: home shell (build order 1)

#### Step A1: Home layout regions

- Restructure `app/page.tsx` into regions, in this order:
  - the shared `DashboardHeader` (Phase 0 step 6) with `ConsoleNav`;
  - an alert-strip slot (empty in Part A);
  - the hero row: `apod` at 8 columns plus `overview-now` at 4 columns;
  - the tiles grid (rendered only when `components/overview/tiles.ts` has at least one entry);
  - the **Panels** section;
  - a timeline slot (empty in Part A);
  - the footer.
- Keep `export const fetchCache = "default-cache"` and the `?apod=` handling exactly as today.
- Use the grid from `DESIGN.md`: 12 columns, 20 px gutters, 32 px margins. At 768–1199 px, APOD goes full width and "Now" becomes a row. Below 768 px everything stacks. See `overview/CONTENT.md` Layout.
- **Done when:** APOD specs pass unchanged, and the home page has the new regions with no visual regression in the APOD panel.

#### Step A2: "Panels" section (transition period)

- Render `NeoPanel`, `DonkiPanel`, `EonetPanel`, and `IssPanel` inside `<section aria-labelledby="panels-heading">`, headed "Panels", at their current sizes and order. Each keeps its own `Suspense` fallback.
- Each console's ship step removes its panel from this section. The section disappears when it's empty.
- **Done when:** `neows.spec.ts`, `donki.spec.ts`, `eonet.spec.ts`, and `iss.spec.ts` pass with no assertion changes. Their selectors are `data-panel` based, so position shouldn't matter. If one breaks, fix the selector, not the behavior.

#### Step A3: "Now" stack with the ISS line

- `app/panels/overview-now/data.ts` reuses the existing ISS adapter (`app/panels/iss/data.ts`). It adds no new fetch and reuses the ISS cache entry.
- Row: "ISS" plus the place or coordinates text the ISS panel already derives, plus "Live", linking to `/panels/iss`.
- States per `overview/CONTRACT.md` "Panel states" (Now stack row): source error → muted "ISS position unavailable" with the cause in a `title` tooltip. Never `role="alert"` here; the ISS panel owns the alert.
- Sun adds the space-weather row; Launches & Crew adds the next-launch and in-space rows (Part B).
- **Done when:** a new e2e test shows the ISS row ready, then shows "unavailable" when the ISS mock returns HTTP 500, while the ISS panel shows its own error state.

#### Step A4: Tile component and summary type

- `lib/console-summary.ts`: the `ConsoleSummary` type exactly as in `overview/CONTRACT.md` §1.
- `components/overview/console-tile.tsx` renders `PanelResult<ConsoleSummary>`:
  - the title row (cyan dash, console name, `SourceStamp`), a headline of at most 28 characters, up to two lines, and optional `StatusChip`s;
  - the whole tile is a link to `href`, with accessible name "{Console} console: {headline}";
  - stale when `Date.now() - (observedAt ?? retrievedAt) > staleAfterMs` (muted text, hourglass glyph, "Last updated {time}");
  - error: outlined triangle glyph, "{Console} unavailable", and the cause in `metadata` type;
  - empty: the summary's headline is the console's empty copy.
- `data-panel="overview-tile-{slug}"` and `data-state` on every tile.
- `components/overview/tiles.ts` starts as an empty array.
- **Done when:** a unit test covers the stale computation, and an e2e test confirms that no tiles grid renders while the list is empty (AC-OVR-02).

#### Step A5: Footer and attributions

- The footer lists data sources with links, generated from the panels currently on the page plus the APOD credit rules. Add "How this works" as an anchor to a short static section on the same page, explaining the caching and the 30-second refresh (no new route).
- **Done when:** every source shown on the page appears in the footer.

#### Step A6: Close out Part A

- Run the full check suite. Update `DESIGN.md` if the layout needed adjustments. Note in `todo/README.md` that the home shell is done.

### Part B: the tile hook (run inside each console plan's final step)

Each console's `PLAN.md` ends with "Overview integration". It does exactly this:

1. Create `app/consoles/<slug>/summary.ts` exporting `getConsoleSummary(): Promise<PanelResult<ConsoleSummary>>`.
   - It composes only that console's existing adapters (same functions, same tags) and must not add a fetch.
   - Map states per `overview/CONTRACT.md` §1: `ready` from the primary source; a failed secondary line is dropped with a server log; `empty` from the primary panel's empty case; `error` with the primary source's kind and detail.
2. Add `{ slug, getSummary }` to `components/overview/tiles.ts`, in README console order.
3. Set `shipped: true` in `lib/consoles.ts`. The console appears in `ConsoleNav`, and expanded panels opened with `?from=<slug>` link back to it.
4. Remove the console's shipped panel from the "Panels" section, if it had one (Sun: `donki`; Orbit: `iss`; Earth: `eonet`; Near-Earth: `neows`). Move that panel's home-page tests to `/consoles/<slug>`, keeping every assertion.
5. Add the console's "Now" rows, if any (Sun: space weather; Launches & Crew: next launch and people in space), per `overview/CONTRACT.md` §2.
6. Tests:
   - the tile reaches `ready`, stale, and error states with fixtures;
   - rendering `/` makes no request the console page wouldn't make: compare the mock request logs for `/` and `/consoles/<slug>` against a cold cache (AC-OVR-01, run per console).

### Part C: cross-console features (build order 9)

#### Step C1: Alert strip (`overview-alerts`), once Sun and Earth have shipped

- **First, verify cancellations.** Fetch SWPC `alerts.json` (through the dev server, not in a loop) and look for a message containing `CANCEL`. Document how it references the cancelled serial number in `overview/CONTRACT.md` §3.
  - If none exists in the feed, read the SWPC product documentation for the format.
  - If it's still unknown, ship without cancellation suppression, and expire watches and warnings by any validity window their message text carries.
  - Write down what you found either way.
- `lib/sources/alerts/rules.ts` holds one pure function per qualifying rule in `overview/CONTRACT.md` §3:
  - SWPC current scales ≥ 1;
  - SWPC `WAT`/`WAR` codes in the last 24 h with a G, S, or R category ≥ 1;
  - GDACS Red with `iscurrent === "true"`;
  - NHC `HU`;
  - USGS PAGER orange or red in the last 24 h.
  - Plus deduplication (a current scale suppresses a same-scale watch for the same day) and ordering (level, then time).
- Unit-test every rule with fixtures, including the GDACS string boolean.
- `app/panels/overview-alerts/data.ts` reads the Sun and Earth adapters (cached).
- The UI:
  - at most 3 rows, then "+N more alerts";
  - `role="status"`, announced once per new alert;
  - a per-session, in-memory collapse;
  - a 2 px left rule in `warning` or `error`.
- **Done when:** AC-OVR-03 passes (estimated Kp 5.33 with official G0 and no watch → no strip; the Sun tile shows "Kp 5.33 · Storm (G1, est.)"), and the strip hides entirely when nothing qualifies.

#### Step C2: Timeline (`overview-timeline`), once three or more consoles have shipped

- Item type and window exactly as in `overview/CONTRACT.md` §4 (now − 24 h to now + 7 days).
- One pure builder per source in `lib/sources/timeline/`, each with its cap:
  - LL2 launches: the next launch always, plus others whose `mission.type.name` is in the allowlist, using values verified in `launches-crew/CONTRACT.md`;
  - LL2 events;
  - JPL CAD ≤ 5 LD;
  - the SOCRATES top pair;
  - SWPC predicted G1+ blocks;
  - GDACS Orange and Red in the last 24 h;
  - USGS significant quakes in the last 24 h;
  - moon quarters and global eclipses (astronomy-engine, installed by the Sky plan; install it here if Sky hasn't shipped);
  - meteor-shower peaks from `app/panels/sky-calendar/meteor-showers.ts`.
- `data.ts` merges the cached results. A failing source is omitted, and a muted note "Some sources unavailable: {sources}" appears under the timeline.
- **UI:**
  - desktop: a horizontal track with day ticks and a "Now" line; left and right arrow keys move between items;
  - mobile: a vertical list grouped by day;
  - past items at 60% opacity;
  - legend chips filter by kind;
  - each item links to its panel deep link.
- **Test oracle:** with a fixed clock, the computed full Moon of 2026-12-24 must fall within ±2 minutes of 01:28 UTC (USNO; `overview/CONTRACT.md` §4). This is a unit test that makes no USNO call.
- **Done when:** AC-OVR-04 passes (the CAD adapter erroring leaves launches, events, and moon phases visible with the note).

#### Step C3: Wall mode (`/wall`)

- `app/wall/page.tsx` renders scenes in `overview/CONTENT.md` order. Each scene component calls the same summary functions and a few console adapters (Orbit census, Sun scales and image URL, DSN complexes); there are no new sources. Include only shipped consoles.
- `rotation.client.tsx`:
  - scene timer: 45 s, Orbit and Earth 60 s, or `?interval=` clamped to 20–300;
  - `?scenes=` limits the list; invalid values fall back to the defaults;
  - space pauses, arrow keys step;
  - the cursor hides after 3 s idle, and the controls appear on key or mouse movement;
  - the timer pauses while the tab is hidden;
  - the layout drifts ±4 px per loop.
- Data refresh: `router.refresh()` every 60 s while visible.
- Reduced motion: cuts instead of crossfades, and "Scene N of M" instead of the progress bar (AC-OVR-05).
- Type scale: 18 px body and 32 px headlines.
- A scene whose data errors shows the console's error copy large, then advances.
- **Done when:** AC-OVR-05 passes, and an e2e test steps through every scene with the arrow keys.

#### Step C4: Close out the Overview

- Re-run AC-OVR-01 across all shipped consoles. Promote `overview/CONTRACT.md` into the root contract (or `contracts/overview.md`), fold the layout into `DESIGN.md`, create `mission-patches/overview.webp` and `overview-icons/all-quiet.png` per `overview/CONTENT.md` Assets, and delete `todo/overview/`.

## Panel states

From `overview/CONTRACT.md` "Panel states":

| Element | `ready` | `empty` | `error` and special cases |
|---|---|---|---|
| Console tile | Summary `ready` | The console's empty copy | Specific cause from the primary source; stale styling past `staleAfterMs` |
| "Now" row | Source ready | — | Row-level muted "unavailable" with the cause in a tooltip |
| Alert strip | ≥ 1 qualifying alert | Hidden entirely | Source errors aren't shown here (the consoles show them) |
| Timeline | ≥ 1 item | "Nothing scheduled in the next 7 days" | Per-source omission plus a note |
| Wall mode | Scenes render | — | An erroring scene shows the console's error copy, then advances |
| Panels section (transition) | Each panel per the root contract | Per the root contract | Per the root contract |

## Test plan and defaults

- **Unit:** stale computation, alert rules, deduplication and ordering, timeline builders and caps, window clipping, moon-quarter oracle, and wall query-parameter parsing.
- **E2E:**
  - home regions;
  - "Now" ISS row ready and unavailable;
  - no tiles while none have shipped (AC-OVR-02);
  - per console, the tile states and the no-added-load comparison (AC-OVR-01);
  - alert strip (AC-OVR-03);
  - timeline partial failure (AC-OVR-04);
  - wall mode reduced motion and stepping (AC-OVR-05).
- **Defaults:**
  - tiles in README console order;
  - at most 3 alert rows;
  - timeline window −24 h to +7 days;
  - CAD threshold 5 LD (`near-earth/PRD.md` open question 1, recommended value);
  - wall interval 45 s (Orbit and Earth 60 s);
  - refresh: home 30 s (existing) and wall 60 s.
