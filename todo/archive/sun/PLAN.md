# Build the Sun console

## Summary

Build `/consoles/sun`: space weather from the Sun to Earth. It has eight new panels (`sun-now`, `sun-imagery`, `sun-xray`, `sun-wind`, `sun-aurora`, `sun-cme`, `sun-alerts`, `sun-cycle`) plus the shipped `donki` panel, re-scoped as **Storm history**.

The console fixes the shipped defect first. Today the Kp gauge reads DONKI's storm-only feed, so it's empty or stale on most days. It will read NOAA SWPC's 1-minute Kp, banded the way NOAA bands it (decided 2026-12-20: Quiet ≤ 3.33, Active 3.67–4.33, Storm ≥ 4.67 with G1–G5; rule in `sun/CONTRACT.md` §2d).

Every source is keyless. All JSON is fetched on the server; the browser loads only the SDO, SOHO, and SWPC images.

## Before you start

- `platform/PLAN.md` and Overview Part A are complete.
- Read `sun/PRD.md`, `sun/CONTENT.md`, and `sun/CONTRACT.md`, plus the root `CONTRACT.md` DONKI section (the existing GST behavior, which `donki` keeps).
- Next.js docs (`node_modules/next/dist/docs/app/`):
  - `api-reference/functions/updateTag.md` (per-feed Retry)
  - `getting-started/images.md` (`remotePatterns`, if you use `next/image` for solar images)
  - `guides/streaming.md`
- Library docs: MapLibre GL (heat or circle layers, GeoJSON sources) for the aurora globe. The map base comes from Phase 0 step 7.

## Structure and data flow

```text
lib/sources/swpc/                 pure, unit-tested, no "server-only"
  time.ts                         parse time_tag (append Z when no zone)
  kp-bands.ts                     kpBand(kp), gLevel(kp), labels (CONTRACT §2d)
  scales.ts  kp.ts  xray.ts  flares.ts  wind.ts  rtsw.ts  ovation.ts  alerts.ts  cycle.ts
lib/sources/donki/
  cme.ts  flr.ts                  reduce to one analysis per CME; parse flares
lib/sources/solar/
  terminator.ts                   subsolar point + nightside polygon (reused by Earth and Sky)
lib/server/sources/
  swpc.ts                         getScales, getKp1m, getKp3h, getKpForecast, getXray(1d|7d), getFlaresLatest,
                                  getFlares7d, getWindSummary, getMagSummary, getF107, getRtsw24h, getOvationGrid,
                                  getAlerts, getCycleObserved, getCyclePredicted, getRegions
  donki.ts                        getCmes30d, getFlares30d (GST stays in app/panels/donki/data.ts)
components/space-weather/
  kp-gauge.tsx                    moved from app/panels/donki/kp-gauge.tsx
  kp-forecast-strip.tsx  flux-chart.tsx  wind-sparklines.tsx
components/console/
  stat-tile.tsx  sparkline.tsx    first built here (specs in todo/README.md Phase 0)
app/panels/
  sun-now/  sun-imagery/  sun-xray/  sun-wind/  sun-aurora/  sun-cme/  sun-alerts/  sun-cycle/
    {panel.tsx, data.ts, page.tsx (expanded), actions.ts (Retry)}
  sun-aurora/aurora-map.client.tsx
  donki/                          re-scoped to Storm history in step 10
app/consoles/sun/{page.tsx, summary.ts}
public/assets/sun-icons/{quiet-sun.png, aurora-quiet.png, image-unavailable.png}
tests/unit/swpc-*.spec.ts  tests/unit/donki-*.spec.ts
tests/e2e/sun-*.spec.ts  tests/fixtures/swpc/*.json  tests/fixtures/donki/*.json
```

- Each panel's `data.ts` calls one or more `swpc.ts` or `donki.ts` adapters. Adapters call `fetchSource()` with a `select` that uses the pure parsers. That's how the 2.97 MB RTSW file, the 919 KB OVATION grid, and the 656 KB X-ray file are reduced **before** caching.
- Revalidate values and cache tags exactly as in `sun/CONTRACT.md` (for example: scales 300 s `swpc-scales`, Kp 1-minute 60 s `swpc-kp-1m`, RTSW 300 s `swpc-rtsw-wind`/`swpc-rtsw-mag`, OVATION 300 s `swpc-ovation`, DONKI 900 s).
- Panels fail independently: each has its own `Suspense` boundary and its own Retry action, which calls `updateTag` for that panel's tags only.
- `getOvationGrid()` is the single shared aurora source. The Earth globe layer and the Sky console read it, so never fetch OVATION anywhere else.

## Build order

### Step 1: Register sources and fixtures

- Add the harness entries to `tests/e2e/support/sources.ts`:
  - `SWPC_BASE_URL` (prefix `/swpc/`)
  - `DONKI_BASE_URL` (prefix `/donki/`)
  - `SDO_IMAGE_BASE_URL` (prefix `/sdo/`)
  - `SOHO_IMAGE_BASE_URL` (prefix `/soho/`)
  - Keep the existing `DONKI_GST_API_URL` for the GST call; don't rename it in this plan.
- Default replies must be **valid**. SWPC products always contain values, and an empty array is a `schema` error by contract. Create minimal fixtures in `tests/fixtures/swpc/` that copy the shapes in `sun/CONTRACT.md` §1–7 (illustrative values, not live claims). Image routes return a tiny JPEG.
- Add `politeness.ts` keys `swpc` and `donki` (Phase 0 step 5) if missing.
- **Done when:** the harness serves every Sun path, and the home page tests still pass.

### Step 2: NOAA-aligned Kp bands in the shipped gauge (independent, shippable alone)

This is decision 5. It changes a shipped panel, so it gets its own commit.

- Create `lib/sources/swpc/kp-bands.ts` (pure):
  - `kpBand(kp)` returns `"quiet" | "active" | "storm"`, using `k = Math.round(kp)` (≤ 3 quiet, 4 active, ≥ 5 storm);
  - `gLevel(kp)` returns `0–5` (`kp >= 9 ? 5 : Math.min(k - 4, 4)` for storm, else 0);
  - `bandLabel(kp)` returns "Quiet", "Active", or "Storm · G1 minor" … "Storm · G5 extreme".
- Update `app/panels/donki/kp-gauge.tsx`:
  - import the band logic;
  - move the segment boundaries to Kp 3.5 and 4.5 (replacing `quietMax = 3.33` and `stormMin = 6`);
  - the visible label prints the G level for storms.
  - Keep `data-band` values (`quiet`, `active`, `storm`), colors, and the stale styling unchanged.
- Update the root `CONTRACT.md` "Geomagnetic storm gauge" paragraph with the rule in `sun/CONTRACT.md` §2d.
- Update `tests/e2e/donki.spec.ts`:
  - the `{ kp: 6, band: "storm", title: "Storm" }` case becomes "Storm · G2 moderate";
  - add 3.67 → Active, 4.33 → Active, 4.67 → Storm · G1 minor;
  - keep the 3.33 → Quiet assertions.
- Add the full AC-SUN-07 table as a unit test (`tests/unit/swpc-kp-bands.spec.ts`).
- **Done when:** unit and e2e tests pass. A reading of 4.67 shows "Storm · G1 minor" in the shipped panel.

### Step 3: SWPC adapter, part 1 (scales and Kp)

- Write the parsers:
  - `scales.ts` parses `noaa-scales.json` keys `"-1"` to `"3"`. `Scale` and probabilities are strings or `null`; parse `Scale` to an integer 0–5, and `null` on a forecast day renders "—".
  - `kp.ts`:
    - the 1-minute product: the object with the latest `time_tag`, its `estimated_kp`, and a stale flag after 15 minutes;
    - the 3-hour product: `Kp` with a capital K;
    - the forecast: `kp`, `observed`, and `noaa_scale`.
  - `time.ts` appends `Z` when `time_tag` has no zone.
- **Strictness (CONTRACT shared rules):**
  - quoted numbers in post-SCN-26-21 products are `schema` errors;
  - an array-of-arrays K-index response is `schema`;
  - an empty array is `schema`.
- `swpc.ts` adds `getScales()`, `getKp1m()`, `getKp3h()`, and `getKpForecast()`, each with the contract's revalidate and tag.
- Unit tests:
  - each parser against fixtures;
  - quoted-number rejection;
  - array-of-arrays rejection;
  - a forecast `null` scale renders "—", not 0.
- **Done when:** the unit tests pass. No UI yet.

### Step 4: `StatTile`, `Sparkline`, and `sun-now` (hero)

- Build `components/console/stat-tile.tsx` and `components/console/sparkline.tsx`. Both are server-renderable SVG. Each has a text summary prop that renders visually hidden, for accessibility.
- Move `kp-gauge.tsx` to `components/space-weather/` and re-export it from the old path until step 10.
- `app/panels/sun-now/` panel sections, per `sun/CONTENT.md`:
  - scales row with `StatusChip`s and the 3-day strip;
  - Kp gauge from the 1-minute estimate, with "Official 3-hour Kp {Kp} · {window} UTC" below it;
  - Kp forecast strip: 24 three-hour blocks, styled by `observed` (solid, hatched, outlined), labeled from each block's own `noaa_scale`;
  - wind summary from `getWindSummary()` and `getMagSummary()`, with "Bz −7 nT (southward)" wording.
- **Partial failure:** scales and Kp render independently. If one fails, show an inline error row with its own Retry (`updateTag("swpc-scales")`, and so on) while the other renders. If both fail, the panel shows `error` naming both causes.
- Label the band "(estimated)" when it's above NOAA's current G (AC-SUN-08).
- Expanded route `app/panels/sun-now/page.tsx`. Link with `?from=sun`.
- **Done when:** these e2e tests pass on `/consoles/sun` (the page exists from step 11's skeleton; create a bare page now):
  - AC-SUN-01 (Kp 1.67 from SWPC with GST empty → `Quiet`, no stale styling, no "No data");
  - AC-SUN-02 (40-minute-old sample → muted, hourglass, "Last estimate {time} UTC");
  - AC-SUN-03 (scales HTTP 503 → inline error; gauge renders);
  - AC-SUN-08.

### Step 5: X-ray flux and flares (`sun-xray`)

- `xray.ts`:
  - keep the `0.1-0.8nm` channel at 1-minute resolution for 24 hours;
  - keep `0.05-0.4nm` downsampled to 5 minutes;
  - class from flux (A < 1e-7 ≤ B < 1e-6 ≤ C < 1e-5 ≤ M < 1e-4 ≤ X), with one decimal (`M1.4`);
  - target under 60 KB.
- `flares.ts`: latest and 7-day lists. `max_ratio_time` may be `"Unk"`: treat any non-ISO value as unknown and never fail the list (AC-SUN-06).
- `donki.ts` gets `getFlares30d()` (DONKI FLR from `DONKI_BASE_URL`; fields per CONTRACT §9; tag `donki-flr`).
- `components/space-weather/flux-chart.tsx`:
  - log-scale SVG with A–X bands at 1e-8 to 1e-4 W/m²;
  - flare peaks marked;
  - a text summary ("Now A9.9 · Today's peak B2.7 at 21:16 UTC");
  - keyboard: arrow keys move between points.
- Empty (no C+ flare in 7 days) keeps the chart and shows `quiet-sun.png` with "No C-class or stronger flares in the last 7 days." The state stays `ready`.
- Failure split: a flux failure is a panel `error`; a flare-list failure is an inline error with the chart kept.
- **Done when:** AC-SUN-06 passes, plus e2e tests for the quiet case and the flare-list-only failure.

### Step 6: Solar wind (`sun-wind`)

- `rtsw.ts`:
  - from `rtsw_wind_1m.json` and `rtsw_mag_1m.json`, keep `active === true` only, for the last 24 hours;
  - 5-minute means of `speed`, `density`, `bt`, and `bz_gsm`, plus `source`;
  - an empty bucket is `null`, never interpolated;
  - target under 40 KB.
- `getRtsw24h()` uses `timeoutMs: 20_000` (the raw file is 2.97 MB). The raw file must never reach the cache: the `select` step does the reduction, and the Phase 0 size guard enforces it.
- Panel:
  - three stacked sparklines;
  - Bz below zero shaded and labeled "southward";
  - a source badge ("Measured by SOLAR1 · active source");
  - a vertical rule where the active source changes;
  - stale after 15 minutes without an active sample.
- No active sample in 24 hours is a `schema` error: "No active solar wind source in the last 24 hours."
- **Done when:** AC-SUN-04 passes (quoted numbers → `schema`, never zeros or NaN), plus tests for the source-change rule and the no-active-source error.

### Step 7: Aurora (`sun-aurora`) and the shared terminator

- `ovation.ts`:
  - read the keys with spaces (`"Observation Time"`, `"Forecast Time"`, `"coordinates"`);
  - validate triples;
  - drop `aurora < 3`;
  - convert longitude to −180–180;
  - return `{ observedAt, forecastAt, cells }`, under 150 KB.
- `getOvationGrid()` (tag `swpc-ovation`, 300 s) is exported for Earth and Sky.
- `lib/sources/solar/terminator.ts` (pure): the subsolar point from the date (solar declination plus the equation of time), and a nightside polygon with a 6° twilight band. Earth and Sky reuse it. Unit-test it against known equinox and solstice subsolar latitudes.
- `aurora-map.client.tsx`, on the Phase 0 map base:
  - globe projection;
  - a GeoJSON source of cells drawn as a heat or circle layer on the `aurora-low` → `aurora-high` ramp;
  - the terminator fill;
  - a North/South segmented control (44 px targets).
- Labels: "Forecast for {forecastAt} · Observed {observedAt} · NOAA SWPC OVATION". The legend reads "Forecast aurora intensity".
- **Fallback:** grid error but image OK shows `images/animations/ovation/north/latest.jpg` with "Image fallback". Verify the `south` path before wiring the toggle to it (CONTRACT §5).
- **Done when:** AC-SUN-05 passes (all cells < 3 → `data-state="empty"`, "Aurora activity is low right now.", and the globe still renders), plus an e2e test for the image fallback.

### Step 8: Solar imagery (`sun-imagery`)

- Tabs (an ARIA tablist with arrow keys): AIA 193 Å (default), AIA 171 Å, HMI, LASCO C3. URLs come from `SDO_IMAGE_BASE_URL` and `SOHO_IMAGE_BASE_URL` (CONTRACT §8).
- Cache-bust at most every 15 minutes (`?t=<floor(now/900 s)>`).
- Use a plain `<img>`, or `next/image` with `unoptimized`. If you optimize instead, add `sdo.gsfc.nasa.gov` and `soho.nascom.nasa.gov` to `images.remotePatterns` (read `getting-started/images.md`).
- Never show a capture time: the caption says "Latest available image". Credit lines per `sun/CONTENT.md`.
- `onError` shows `image-unavailable.png` with "SDO image unavailable" and a retry link that reloads the image. This isn't a server error kind.
- **Done when:** an e2e test with a 404 image route shows the unavailable state, and the other tabs still work.

### Step 9: CMEs, alerts, and the solar cycle

- **`sun-cme`:**
  - `donki.ts` gets `getCmes30d()`;
  - `cme.ts` keeps one analysis per CME (`isMostAccurate`, else the latest `submissionTime`) and drops `enlilList`;
  - list: start (UTC), speed, type with a tooltip, half angle, source location, note excerpt, and a DONKI link;
  - empty: "No CMEs catalogued in the last 30 days.";
  - no arrival predictions (`sun/PRD.md` open question 2 stays open).
- **`sun-alerts`:**
  - `alerts.ts` parses `issue_datetime` (space separator, UTC) and the code from `Space Weather Message Code:`;
  - type from the prefix (`WAT`, `WAR`, `ALT`, `SUM`);
  - the headline is the first line starting `WATCH:`, `WARNING:`, `ALERT:`, `SUMMARY:`, or `CANCEL`;
  - newest first, last 7 days;
  - expanded view shows the full message verbatim in `<pre>`.
- **`sun-cycle`:**
  - observed series from 2019-12 (`"time-tag"` key with a hyphen; `-1` means missing);
  - predicted band from `low_ssn` to `high_ssn` with the median line;
  - today's regions table (rows where `observed_date` equals the file's latest date);
  - a regions failure alone is an inline error.
- **Done when:** these e2e tests pass: CME empty and error, alerts parsing of a multi-line message, cycle with the regions-only failure.

### Step 10: Re-scope `donki` as Storm history

- Retitle the `donki` panel "Storm history". Remove the gauge from it (the gauge now lives in `sun-now`), and keep the GST table: compact on the console, full on `/panels/donki`.
- Empty copy: "No geomagnetic storms in the last 30 days." Request, HTTP, parse, and schema errors stay distinct.
- Delete the temporary re-export of `kp-gauge.tsx` from step 4.
- Rewrite `tests/e2e/donki.spec.ts` to keep every state case (empty, malformed, parse, HTTP, request, Retry). Move the gauge assertions to `sun-now` tests.
- Don't remove `donki` from the home page here; step 11 does it, at the same moment the Sun tile and "Now" row appear, so the home page never loses space weather.
- **Done when:** the donki tests pass in their new form, and AC-SUN-01's Storm history assertion passes.

### Step 11: Console page and Overview integration

- `app/consoles/sun/page.tsx`:
  - `ConsoleShell` with slug `sun`;
  - the grid from `sun/CONTENT.md` Layout (desktop 8+4, 6+6, 6+3+3, 8+4; tablet and mobile orders as specified);
  - every panel in its own `Suspense`;
  - attribution footer: NOAA SWPC, NASA DONKI (CCMC), NASA/SDO with the AIA and HMI teams, SOHO/LASCO (ESA & NASA).
- Run **Overview Part B** (`overview/PLAN.md`):
  - `app/consoles/sun/summary.ts` composes `getKp1m`, `getScales`, and `getFlaresLatest`. Headline "Kp 1.67 · Quiet"; lines "Tomorrow: G1 minor expected" and "Latest flare: B2.7 · Dec 18"; chips R, S, G;
  - add the tile;
  - add the space-weather "Now" row;
  - remove `donki` from the home "Panels" section;
  - set `shipped: true`.
- Assets: create `public/assets/sun-icons/quiet-sun.png`, `aurora-quiet.png`, and `image-unavailable.png` per `sun/CONTENT.md` Assets (family C, 200×200, transparent). Add the 16 px glyphs (`flare`, `cme`, `solar-wind`, `bz`, `aurora`, `scale-r`, `scale-s`, `scale-g`) as inline SVG components. The console patch reuses `space-weather.webp`.
- **Done when:**
  - the Sun appears in the navigation;
  - the home page shows the Sun tile and the space-weather row and no longer shows the `donki` panel;
  - AC-OVR-01 passes for the Sun (rendering `/` adds no SWPC or DONKI request beyond what `/consoles/sun` makes).

### Step 12: Promote and clean up

- Move `sun/CONTRACT.md` sections into the root `CONTRACT.md` (or `contracts/sun.md`), replacing the DONKI gauge text.
- Fold the scale-chip and aurora tokens into `DESIGN.md`.
- Mark the Sun as done in `todo/README.md`, then delete `todo/sun/`.

## Panel states

From `sun/CONTRACT.md`:

| Panel | `ready` | `empty` | `error` and special cases |
|---|---|---|---|
| `sun-now` | Scales and Kp parsed | — (an empty array is `schema`) | Scales and Kp fail independently (inline error plus Retry for the failed part). Both failing → panel error naming both. Kp older than 15 min → `ready` with stale styling. |
| `sun-imagery` | Image loaded | — | Image load failure → image-unavailable state with a retry link (not a server error kind) |
| `sun-xray` | Flux parsed | No C+ flares in 7 days → chart plus the quiet message (still `ready`) | Flux failure → panel error; flare-list failure → inline error, chart kept |
| `sun-wind` | ≥ 1 active sample in 24 h | — | No active sample → `schema`; latest older than 15 min → stale styling |
| `sun-aurora` | A cell ≥ 3 | All cells < 3 | Grid error with the image available → image fallback plus inline error; both failing → panel error |
| `sun-cme` | ≥ 1 CME | Valid empty array | request, http, parse, schema |
| `sun-alerts` | ≥ 1 message in 7 days | No messages in 7 days | request, http, parse, schema |
| `sun-cycle` | Observed and predicted parsed | — | Regions failing alone → inline error |
| `donki` (Storm history) | Root contract (GST) | "No geomagnetic storms in the last 30 days." | Root contract |

## Test plan and defaults

- **Unit:**
  - Kp bands (AC-SUN-07 table);
  - every SWPC and DONKI parser and reducer against fixtures;
  - quoted-number and array-of-arrays rejection;
  - `time_tag` zone handling;
  - the RTSW gap rule;
  - OVATION reduction and longitude conversion;
  - alert code and headline extraction;
  - terminator subsolar points;
  - flare class formatting.
- **E2E (on `/consoles/sun` and the expanded routes):** AC-SUN-01 to AC-SUN-08, the image fallback, CME, alerts and cycle states, the Storm history states, the tile states, and the no-added-load check.
- **Size checks:** a unit test asserts that each reducer's output for the full-size fixtures stays under its target (X-ray 60 KB, RTSW 40 KB, OVATION 150 KB).
- **Defaults:**
  - Kp stale after 15 min, and wind stale after 15 min;
  - aurora defaults to North;
  - image cache-bust every 15 min;
  - DONKI windows of 30 days;
  - SWPC alerts window of 7 days;
  - no WSA-Enlil arrival times until their fields are verified.
