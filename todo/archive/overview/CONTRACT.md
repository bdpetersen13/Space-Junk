# Overview (Mission Control Hub) — Data Contract

Status: proposed contract for the Overview. The APOD section of the root `CONTRACT.md` stays authoritative for the `apod` hero. Shared rules in `todo/README.md` apply.

**The Overview makes no upstream requests of its own.** Every value comes from a console adapter's cached result (same function, same cache tag). Adding the Overview must not change any provider's request count.

## 1. Console summaries (tiles)

Each console exports one server function used only by the Overview and Wall mode:

```ts
// app/consoles/<slug>/summary.ts
export async function getConsoleSummary(): Promise<PanelResult<ConsoleSummary>>;

type ConsoleSummary = {
  console: "orbit" | "earth" | "sun" | "near-earth" | "deep-space" | "launches-crew" | "sky";
  headline: string;            // ≤ 28 chars, e.g. "Kp 1.67 · Quiet"
  lines: string[];             // ≤ 2 supporting lines
  chips?: { label: string; level: 0 | 1 | 2 | 3 | 4 | 5 }[]; // e.g. NOAA R/S/G
  source: string;              // "NOAA SWPC"
  observedAt: number | null;   // provider time (ms) when one exists
  retrievedAt: number;         // when we fetched it
  staleAfterMs: number;        // the console's stale threshold
  href: string;                // "/consoles/sun"
};
```

- The summary composes the console's existing adapters (for example, Sun: `getKp1m()`, `getScales()`, `getFlaresLatest()`). It must not define new fetches or tags.
- **States:** `ready` when the headline's source succeeded; secondary-line failures drop that line silently but log. `empty` when the console's primary panel would be `empty` (with its empty copy as the headline). `error` with the primary source's error kind and detail.
- **Sky** is location-free on the server: its summary is the moon phase (astronomy-engine, computed on the server for "now") plus a link. A client enhancement may replace the second line with the next ISS pass when a location is stored on the device (computed in the browser, never sent).

| Console | Primary source for `ready` | Headline example (2026-12-20 data) |
|---|---|---|
| Orbit | CelesTrak SOCRATES metadata | "16,954 active satellites" |
| Earth | NASA EONET count | "N active natural events" (live count; not sampled) |
| Sun | SWPC 1-minute Kp | "Kp 1.67 · Quiet" (bands per [Sun contract](../../contracts/sun.md) §2d) |
| Near-Earth | JPL CAD | "2026 YP · 1.41 LD · Dec 27" |
| Deep Space | DSN Now | "Tracking 8 spacecraft" (live count) |
| Launches & Crew | LL2 upcoming | "Next: Starlink Group 15-21" |
| Sky | Computed moon phase | "Waxing gibbous · ~85% lit" (approximate for 2026-12-20; computed at render) |

## 2. "Now" stack

| Row | Source function | Rule |
|---|---|---|
| Next launch | Launches & Crew `getNextLaunch()` | Same selection and precision rules as `launches-crew/CONTRACT.md` §1 |
| Space weather | Sun `getKp1m()` + `getScales()` | Same rules as `sun-now` |
| In space | Launches & Crew `getStations()` | Sum of `onboard_crew` |

Until Launches & Crew ships, the Next launch and In space rows are omitted (not placeholders). The ISS row from the existing `iss` data may stand in.

## 3. Alert strip: qualifying alerts

Only these agency-issued conditions qualify. Each produces `{ source, level, kind, headline, issuedAt, href, agencyUrl }`.

| Source | Rule | Level | Headline |
|---|---|---|---|
| NOAA SWPC scales (`noaa-scales.json` key `"0"`) | Current `G`, `S`, or `R` `Scale` ≥ 1 | The scale number | "Ongoing: G{n} ({Text}) geomagnetic storm" (or radio blackout, radiation storm) |
| NOAA SWPC alerts (`alerts.json`) | Code prefix `WAT` (watch) or `WAR` (warning) issued within the last 24 h, whose headline line mentions a G, S, or R category ≥ 1 | From the category | The message's `WATCH:` / `WARNING:` line, verbatim |
| GDACS | `iscurrent === "true"` and `alertlevel === "Red"` | 3 | `name` + `severitydata.severitytext` |
| NOAA NHC | Any active storm with `classification === "HU"` | 2 | "{name}: hurricane, {intensity} kt" |
| USGS | Significant-month features with `time` within 24 h and `alert` of `"orange"` or `"red"` | 2 (orange) or 3 (red) | USGS `title` + "PAGER {alert}" |

- **Cancellations:** SWPC issues cancellation messages, but their exact format wasn't verified. Before implementing, find a `CANCEL` message in `alerts.json`, document how it references the cancelled serial number, and suppress the cancelled item.
- **Deduplication:** a current-scale item suppresses a watch for the same scale and day.
- **Ordering:** level descending, then `issuedAt` descending. Show at most 3.

## 4. Timeline

### Item shape

```ts
type TimelineItem = {
  id: string;                 // stable: `${source}:${providerId}`
  at: string;                 // ISO 8601 UTC
  precision: "minute" | "hour" | "day" | "month";
  kind: "launch" | "event" | "approach" | "conjunction" | "space-weather" | "quake" | "disaster" | "moon" | "meteor" | "eclipse";
  title: string;
  detail?: string;
  source: string;
  href: string;               // console panel deep link
};
```

### Window and sources

Window: now − 24 h to now + 7 days.

| Source (adapter) | Inclusion rule | Cap |
|---|---|---|
| LL2 upcoming launches | The next launch always; others whose `mission.type` is in an allowlist (decide at implementation, for example "Human Exploration", "Astrophysics", "Planetary Science", "Heliophysics", "Test Flight"; verify these values against LL2 `config/mission_types`) | 5 |
| LL2 events | All in the window | 5 |
| JPL CAD | Approaches with `dist` ≤ 5 LD | 5 |
| CelesTrak SOCRATES | The single top pair after the ≥ 0.5 km/s filter, at its TCA | 1 |
| SWPC Kp forecast | First 3-hour block in the window with `noaa_scale` ≥ G1 and `observed === "predicted"`: "G1 storm conditions forecast" | 2 |
| GDACS | Current Orange or Red events whose `fromdate` is within the past 24 h | 3 |
| USGS | Significant-month earthquakes within the past 24 h | 3 |
| Moon phases (computed, astronomy-engine) | New, first quarter, full, and last quarter in the window | — |
| Meteor showers (curated IMO list, `sky/CONTRACT.md` §4) | Peaks in the window | — |
| Eclipses (computed, global) | Global solar and lunar eclipses in the window | — |

- **Composition:** a server function merges the cached adapter results each render (cheap). If one source errors, its items are omitted and a muted note "Some sources unavailable: {sources}" appears under the timeline.
- **Test oracle:** USNO's moon-phase API (verified 2026-12-20) lists the full Moon on 2026-12-24 at 01:28 UTC. The computed full-Moon item must match within ±2 minutes. Use this in a unit test with a fixed clock; don't call USNO at runtime.

## 5. Wall mode

- Route `/wall` renders scene components that call the same summary functions and a small set of console adapters (for example the Orbit census, Sun scales and image URL, DSN complexes). No new sources.
- Data refresh: `router.refresh()` every 60 s while visible (the existing `DashboardRefresh` pattern). The scene timer runs on the client.
- Query parameters: `interval` (seconds, 20–300; default 45), `scenes` (comma list of console slugs to include). Invalid values fall back to the defaults.

## 6. Daily briefing (declined 2026-12-20)

Not built. It would have been a few sentences written by a language model from the data on this page, and it would have added an LLM API key. The project stays credential-free.

## Panel states

| Element | `ready` | `empty` | `error` and special cases |
|---|---|---|---|
| Console tile | Summary `ready` | Console's empty copy | Specific cause from the console's primary source; stale styling when `retrievedAt` or `observedAt` exceeds `staleAfterMs` |
| Now stack row | Source ready | — | Row-level muted "unavailable" with the cause in a tooltip |
| Alert strip | ≥ 1 qualifying alert | Hidden (no strip, no "no alerts" message on the home page) | Source errors → not shown here (the consoles show them) |
| Timeline | ≥ 1 item | "Nothing scheduled in the next 7 days" (unlikely: moon phases always exist) | Per-source omission plus a note |
| Wall mode | Scenes render | — | A scene whose data errors shows the console's error copy at large size, then advances |

## Browser-verifiable acceptance criteria

### AC-OVR-01: The Overview adds no upstream load

**Given** the mock server and a cold cache:
- Rendering `/` makes exactly the upstream requests that rendering each console's primary panels would make, with no duplicates per URL within the cache window.

### AC-OVR-02: An absent console has no tile

**Given** only the Sun console is implemented:
- The tiles grid shows the Sun tile and no placeholder tiles.

### AC-OVR-03: Alerts are agency-sourced only

**Given** Kp 5.33 in the 1-minute product but `noaa-scales.json` G `Scale "0"` and no watch or warning:
- No alert strip appears (our estimate is not an agency alert).
- The Sun tile shows "Kp 5.33 · Storm (G1, est.)" with the chip "G0", per the NOAA-aligned bands in [Sun contract](../../contracts/sun.md) §2d.

### AC-OVR-04: One failing source doesn't blank the timeline

**Given** the JPL CAD adapter errors:
- The timeline shows launches, events, and moon phases, with "Some sources unavailable: JPL CNEOS".

### AC-OVR-05: Wall mode honors reduced motion

**Given** `prefers-reduced-motion: reduce`:
- Scene changes are instant (no crossfade), and the progress bar is replaced by "Scene N of 8".
