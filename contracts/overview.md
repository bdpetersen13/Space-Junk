# Overview & Wall Mode — Data Contract

Authoritative contract for the Mission Control Overview (`/`) and Wall mode (`/wall`). Promoted on 2026-12-24 after all seven specialized consoles shipped. The APOD section of the root [CONTRACT.md](../CONTRACT.md#1-apod) remains authoritative for the `apod` hero.

**The Overview and Wall mode make no upstream requests of their own.** Every value comes from an existing console adapter's cached result (same function, same cache tag) or from location-free `astronomy-engine` / IMO computations.

## 1. Console summaries (tiles)

Each console exports one server function used by the Overview tiles grid and Wall mode:

```ts
// app/consoles/<slug>/summary.ts
export async function getConsoleSummary(): Promise<PanelResult<ConsoleSummary>>;

type ConsoleSummary = {
  console: "orbit" | "earth" | "sun" | "near-earth" | "deep-space" | "launches-crew" | "sky";
  headline: string;            // ≤ 28 chars (truncated with ellipsis at render if longer)
  lines: string[];             // ≤ 2 supporting lines
  chips?: { label: string; level: 0 | 1 | 2 | 3 | 4 | 5 }[];
  source: string;
  observedAt: number | null;
  retrievedAt: number;
  staleAfterMs: number;
  href: string;
};
```

- **States:** `ready` when the primary headline source succeeded (secondary-line failures drop that line silently and log); `empty` when the console's primary panel is `empty`; `error` with the primary source's error kind and detail. Stale styling (`data-freshness="stale"`, hourglass glyph) applies when `now - (observedAt ?? retrievedAt) > staleAfterMs`.
- **Sky** is strictly location-free on the server (computed Moon phase and illumination). On the client, `SkyTilePassLine` replaces the prompt line with the next visible ISS pass only when `localStorage["spacejunk.sky.location"]` exists on the device, without sending coordinates over the network.
- **Eighth grid slot:** When Deep Space is shipped, `SpotlightTeaser` occupies the eighth tile slot in the 4 × 2 summary grid.

## 2. "Now" stack (`overview-now`)

| Row | Source adapter(s) | Rule |
|---|---|---|
| Next launch | `getUpcoming10()` (`selectHeroLaunch`) | Same hero eligibility and `net_precision` rules as [Launches & Crew contract](launches-crew.md) §1 |
| Space weather | `getKp1m()` + `getScales()` | NOAA-aligned Kp band headline + freshness (`kpStaleAfterMs = 15 min`) |
| In space | `getStations()` + `getIssPosition()` | Sum of `onboard_crew` across active stations + live ISS coordinates link |

Row-level source failures render muted `"Launch data unavailable"`, `"Space weather unavailable"`, `"Crew data unavailable"`, or `"ISS position unavailable"` with the specific cause in a `title` tooltip and never `role="alert"` (each console owns its alert banner).

## 3. Alert strip (`overview-alerts`)

Only agency-issued conditions qualify (`lib/sources/alerts/rules.ts`):

| Source | Adapter | Rule | Level | Headline |
|---|---|---|---|---|
| NOAA SWPC scales (`noaa-scales.json` key `"0"`) | `getScales()` | Current `G`, `S`, or `R` `Scale` ≥ 1 | Scale `1–5` | `"Ongoing: G{n} ({Text}) geomagnetic storm"` (or `"radio blackout"`, `"radiation storm"`) |
| NOAA SWPC alerts (`alerts.json`) | `getAlerts(now)` | Code prefix `WAT` (watch) or `WAR` (warning) issued within the last 24 h whose `WATCH:` / `WARNING:` line mentions a `G`, `S`, or `R` category ≥ 1 | Highest category `1–5` | Verbatim `WATCH:` / `WARNING:` line |
| GDACS | `getGdacs()` | Strict string `iscurrent === "true"` and `alertlevel === "Red"` | `3` | `"{name} · {severitydata.severitytext}"` (or `name` if severity text is absent) |
| NOAA NHC | `getNhcStorms()` | Active storm with `classification === "HU"` | `2` | `"{name}: hurricane, {intensity} kt"` |
| USGS | `getQuakes("significant_month")` | Feature `time` within 24 h and `alert` `"orange"` or `"red"` | `2` (orange) or `3` (red) | `"{title} · PAGER {alert}"` |

- **Verified SWPC cancellations & expiry:** SWPC cancellation messages in `alerts.json` repeat the original `Space Weather Message Code:` (for example `WARK05` or `WATA20`), carry a `CANCEL WARNING:` / `CANCEL WATCH:` line, and reference the cancelled advisory via `Cancel Serial Number: <N>` matching the original message's `Serial Number: <N>`. `qualifySwpcAlerts` suppresses any watch or warning referenced by a later `Cancel Serial Number` on the same code (or `CAN*` code), and also suppresses advisories whose `Now Valid Until:` or `Valid To:` UTC timestamp has passed.
- **Deduplication:** An ongoing current-scale item (`G`, `S`, or `R` at level `L`) suppresses any `WAT` watch for the same scale with level `≤ L` whose predicted target day(s) (or issue UTC day when no day table is present) match the current scale's UTC day. Warnings (`WAR`) are never suppressed by ongoing scale items.
- **Ordering & UI:** Sorted by `level` descending, then `issuedAt` descending. At most 3 rows render initially (`"+N more alerts"` expands the remainder). Uses `role="status"` (`aria-relevant="additions"`, `aria-atomic="false"`) so 30-second refreshes do not re-announce unchanged rows. Per-row `"Hide"` collapses an item in memory for the current session only (no `localStorage` or `sessionStorage`). When 0 alerts qualify, the strip is omitted completely from the DOM (`AC-OVR-03`).

## 4. Cross-console timeline (`overview-timeline`)

Window: `now − 24 h` to `now + 7 days` (`lib/sources/timeline/`).

| Source | Adapter / module | Inclusion rule | Cap |
|---|---|---|---|
| LL2 upcoming launches | `getUpcoming10()` | Hero next launch always (when in window), plus launches in window whose `mission.type` is in `{ "Human Exploration", "Astrophysics", "Planetary Science", "Heliophysics", "Earth Science", "Lunar Exploration", "Robotic Exploration", "Test Flight", "Resupply" }` (verified against LL2 `config/mission_types` in [Launches & Crew contract](launches-crew.md) §1) | 5 |
| LL2 events | `getEvents10()` | All spaceflight events in window | 5 |
| JPL CAD | `getCloseApproaches()` | Approaches in window with `dist ≤ 5 LD` | 5 |
| CelesTrak SOCRATES | `getSocrates()` | Single closest pair after the `≥ 0.5 km/s` relative-speed filter, at its TCA in window | 1 |
| SWPC Kp forecast | `getKpForecast()` | Onset (or escalation) 3-hour blocks in window with `observed === "predicted"` and `noaa_scale` `G1–G5` (`"{scale} storm conditions forecast"`) | 2 |
| GDACS | `getGdacs()` | Current Orange or Red events whose `fromdate` is within the past 24 h | 3 |
| USGS | `getQuakes("significant_month")` | Significant-month earthquakes within the past 24 h | 3 |
| Moon phases | `astronomy-engine` (`SearchMoonQuarter` / `NextMoonQuarter`) | New Moon, First Quarter, Full Moon, and Last Quarter in window | — |
| Meteor showers | `app/panels/sky-calendar/meteor-showers.ts` | Peaks in window matching `validFor` | — |
| Global eclipses | `astronomy-engine` (`SearchGlobalSolarEclipse`, `SearchLunarEclipse`) | Global solar and lunar eclipse peaks in window | — |

- **Partial source failure (`AC-OVR-04`):** Any failing upstream source omits its items without blanking the timeline and appends its provider label to `"Some sources unavailable: {sources}"` (`Launch Library 2`, `JPL CNEOS`, `CelesTrak SOCRATES`, `NOAA SWPC`, `GDACS`, `USGS`).
- **USNO Moon-phase test oracle:** Checked in `tests/unit/overview-part-c.spec.ts` against USNO's 2026-12-24 `01:28 UTC` Full Moon (`±2 minutes`, zero runtime network calls).

## 5. Wall mode (`/wall`)

- **Scenes (in rotation order):** `overview` (45 s; shows active alerts or `overview-icons/all-quiet.png` `"No active alerts"` + Now stack + console tiles) → `orbit` (60 s) → `earth` (60 s) → `sun` (45 s) → `near-earth` (45 s) → `deep-space` (45 s) → `launches-crew` (45 s) → `sky` (45 s; strictly location-free). Only shipped consoles are included.
- **Globes:** the `orbit` scene draws a globe of stations, brightest satellites, and four debris clouds from the Orbit console's cached `/api/orbit/elements/<set>` routes; it never requests the full `active` set. The `earth` scene draws `getEarthNow()` with the Earth console's default layers and turns 120° every 20 s. Each globe loads on its scene's first visit, stays mounted, and stops animating while another scene shows. A globe that fails reports its cause in place, leaves the scene's numbers intact, and is retried on the next loop. If the scene's primary feed fails, the scene shows its error copy with no globe.
- **Query parameters (`lib/sources/wall/params.ts`):** `?interval=` clamps positive numbers to `20–300` seconds; `?scenes=` filters to a comma-separated list of valid slugs. Invalid or empty values fall back to the defaults.
- **Controls & resilience:** `Space` pauses/resumes; `ArrowLeft`/`ArrowRight` step scenes; cursor hides and toolbar fades after `3 s` idle; timer pauses while `document.visibilityState === "hidden"`; `router.refresh()` runs every `60 s` while visible; stage drifts within `±4 px` per completed loop to reduce OLED burn-in. An erroring scene renders the console's error copy at `32 px` scale and continues rotating.
- **Reduced motion (`AC-OVR-05`):** Under `prefers-reduced-motion: reduce`, crossfade transitions are disabled (`0s` instant cuts) and the progress bar is replaced by `"Scene N of M"`.

## 6. Daily briefing (declined 2026-12-20)

Declined permanently so Space Junk remains 100% credential-free.

## Browser-verifiable acceptance criteria

- **AC-OVR-01:** Against a cold cache, every upstream request made by `/` is an exact, non-duplicated subset of the requests made by the consoles (`tests/e2e/{sun-overview,orbit-integration,earth-overview,launches-overview,deep-space-overview,near-earth-overview}.spec.ts`).
- **AC-OVR-02:** Unshipped consoles render no placeholder tiles.
- **AC-OVR-03:** Estimated `Kp 5.33` with `noaa-scales.json` key `"0"` `G0` and no agency watch/warning renders no alert strip while the Sun tile shows `"Kp 5.33 · Storm (G1, est.)"` with chip `"G0"` (`tests/e2e/overview-part-c.spec.ts`).
- **AC-OVR-04:** When JPL CAD returns HTTP 503, the timeline still renders launches, spaceflight events, and Moon phases alongside `"Some sources unavailable: JPL CNEOS"` (`tests/e2e/overview-part-c.spec.ts`).
- **AC-OVR-05:** Under `prefers-reduced-motion: reduce`, `/wall` uses instant scene cuts and replaces the progress bar with `"Scene N of 8"` (`tests/e2e/overview-part-c.spec.ts`).
