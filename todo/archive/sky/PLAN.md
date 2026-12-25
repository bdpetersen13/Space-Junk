# Build the Sky console

## Summary

Build `/consoles/sky`: what you can see from where you are. It has six panels:

- `sky-location`: the location bar
- `sky-tonight`: dark hours, the Moon, and the planets
- `sky-passes`: visible ISS, Tiangong, and bright-satellite passes
- `sky-overhead`: a live sky dome
- `sky-aurora`: the local aurora chance
- `sky-calendar`: moon phases, meteor showers, and eclipses

Everything is computed **in the browser**. The server never learns where the visitor is, and the console makes no upstream calls of its own. It reads two location-free inputs:

- orbital elements from the Orbit console's route (`/api/orbit/elements/{stations|visual|last-30-days}`);
- the aurora grid from the Sun console's adapter, exposed at `/api/sun/ovation`.

The privacy contract in `sky/CONTRACT.md` is binding and tested on every build.

## Before you start

- Orbit (its elements route and `lib/sources/orbit/omm.ts`) and Sun (`getOvationGrid()`, `lib/sources/solar/terminator.ts`) are complete. Phase 0 and Overview Part A are complete.
- Read `sky/PRD.md`, `sky/CONTENT.md`, and `sky/CONTRACT.md`, especially the privacy contract and §3, the algorithms.
- Library docs before coding:
  - astronomy-engine (MIT, 2.1.x): `Observer`, `SearchRiseSet`, `SearchAltitude`, `MoonPhase`, `SearchMoonQuarter` / `NextMoonQuarter` (verified: `{ quarter, time }`), `Illumination` (verified: `phase_fraction`, `mag`), `Equator`, `Horizon`, `SearchLunarEclipse`, `SearchLocalSolarEclipse`, `GeoVector`;
  - satellite.js: `ecfToLookAngles`, `geodeticToEcf`, `eciToEcf`.
- Next.js docs (`node_modules/next/dist/docs/app/`): `getting-started/route-handlers.md` (the OVATION route), `guides/lazy-loading.md` (`new Worker()`, and lazy-loading the city list).

## Structure and data flow

```text
lib/sources/sky/                  pure, unit-tested (no DOM, no network)
  location.ts                     validation, rounding to 2 decimals, storage serialization
  tonight.ts                      rise/set, twilight, moon phase, planets (astronomy-engine)
  passes.ts                       30 s scan, bisection refinement, shadow test, visibility rules
  overhead.ts                     look angles → dome coordinates
  aurora.ts                       nearest cell, max within 5° poleward, guidance bands
  calendar.ts                     moon quarters, meteor peaks and Moon interference, eclipses
app/api/sun/ovation/route.ts      revalidate 300; returns getOvationGrid() (location-free)
app/panels/
  sky-location/{location-bar.client.tsx, location-store.client.ts, cities.json}
  sky-tonight/  sky-passes/{passes.worker.ts,…}  sky-overhead/  sky-aurora/
  sky-calendar/{meteor-showers.ts,…}
app/consoles/sky/{page.tsx, summary.ts}
public/assets/mission-patches/sky.webp
public/assets/sky-icons/{location-off.png, daylight.png, no-passes.png}
tests/e2e/sky-privacy.spec.ts
```

- **Server:**
  - `app/consoles/sky/page.tsx` renders the console shell and client panels, and passes **no** location-dependent data.
  - `summary.ts` computes the moon phase for "now", which needs no location.
  - `/api/sun/ovation` serves the shared reduced grid (tag `swpc-ovation`), identical for every visitor.
- **Client:**
  - a location store (React context) holds `{ lat, lon, label? }`, rounded to 2 decimals, in memory, and persists it to `localStorage["spacejunk.sky.location"]` only when "Remember on this device" is checked;
  - panels read the store and compute locally;
  - pass prediction runs in a worker, which restarts when the location changes.

## Build order

### Step 1: Dependency, OVATION route, and the AGENTS.md rule

- Install `astronomy-engine` (MIT). It runs in the browser and in Node.
- `app/api/sun/ovation/route.ts`: `export const revalidate = 300`. `GET` returns the `getOvationGrid()` result as JSON (`{ status, observedAt, forecastAt, cells }` or a typed error). It never throws and accepts no query parameters, so it can't carry a location.
- **`AGENTS.md`:** add "Sky console: the viewer's location is used only in the browser. Never send it to the server or any third party, and never put it in URLs, titles, logs, or error payloads. Remembering it is opt-in (`localStorage` only)."
- **Done when:** `GET /api/sun/ovation` returns the grid from the mock SWPC fixture and appears as ISR (5 min) in `next build`.

### Step 2: Privacy test harness first

Write the test before the feature, so every later step is checked against it.

- `tests/e2e/sky-privacy.spec.ts`:
  - stub `navigator.geolocation` with `page.addInitScript` and record calls;
  - set a location (manual entry 39.74, −104.99) and wait 60 s, which covers two 30 s dashboard refreshes;
  - capture every request with `page.on("request")`: URL, all headers, and `postData()`;
  - assert that none contains `39.74`, `-104.99`, `104.99`, `39.7`, or `-105.0` (AC-SKY-01);
  - assert that `getCurrentPosition` was never called before the "Use my location" click (AC-SKY-02);
  - assert that `document.title` and `location.href` never contain the coordinates.
- Until the console exists, the test runs against a stub page and is marked `fixme`. Un-mark it in step 3.
- **Done when:** the test file exists and is wired into the `e2e` project.

### Step 3: Location bar and store

- `location.ts`: validation (latitude −90 to 90, longitude −180 to 180), rounding to 2 decimals, and serialization of `{ lat, lon, label, remember: true }`.
- `location-store.client.ts`:
  - memory by default;
  - persist to `localStorage["spacejunk.sky.location"]` only when "Remember" is checked;
  - "Forget" removes the key;
  - hydrate from storage on mount.
- `location-bar.client.tsx`, per `sky/CONTENT.md`:
  - **Use my location:** calls `getCurrentPosition` only from the click handler, with `{ enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 }`;
  - **Pick a city:** an ARIA combobox over `cities.json`, loaded with a dynamic `import()` only when the picker opens;
  - **Enter coordinates:** two numeric fields with validation messages;
  - the "Remember on this device" checkbox;
  - "How we handle location" (a modal with the contract text);
  - after setting: "Showing the sky for 39.74° N, 104.99° W (Denver, United States) · Change · Forget".
  - Denied permission and timeouts are inline messages, not error panels (AC-SKY-03).
- **`cities.json`:**
  - about 1,000 most-populous cities (`sky/PRD.md` open question 2, recommended value), as `{ name, country, lat, lon }` rounded to 2 decimals, at most 60 KB gzipped;
  - source: Natural Earth populated places. Confirm its public-domain status on the download page, and record the source, license, and download date in a sibling `cities.source.md`, since JSON can't hold comments;
  - if you use GeoNames instead, add its CC BY 4.0 attribution to the console footer.
- **Done when:** AC-SKY-01, 02, 03, and 06 pass (Remember is opt-in, Forget clears the key, and a reload without Remember has no location).

### Step 4: Tonight (`sky-tonight`)

- `tonight.ts`, for a day window from local noon to local noon (browser time zone):
  - sunset and sunrise (`SearchRiseSet`);
  - civil, nautical, and astronomical dusk and dawn (`SearchAltitude` at −6°, −12°, −18°);
  - moonrise and moonset;
  - the phase name from `MoonPhase` (0 new, 90 first quarter, 180 full, 270 third quarter, with the named ranges in between);
  - the illuminated fraction (`Illumination(Body.Moon, t).phase_fraction`);
  - planets (Mercury, Venus, Mars, Jupiter, Saturn) at civil dusk + 1 h via `Equator` → `Horizon(…, "normal")`, kept when altitude ≥ 10° and `mag` ≤ 3;
  - brightness words: < −2 "very bright", < 0 "bright", ≤ 3 "visible".
  - A `null` from a search means polar day or night, or a moon skip day: show "The Sun doesn't rise today" (or "set"), never an error.
- Unit tests:
  - AC-SKY-04 (78.22° N, 15.65° E in mid-December → no sunrise);
  - one sunrise and sunset fixture checked by hand against USNO's published rise/set table for a chosen city and date (record the source in the test);
  - phase naming at boundaries.
- Panel per `sky/CONTENT.md`:
  - `location-off.png` until a location is set;
  - the "It's daytime…" note while the Sun is up;
  - times in the browser's zone with the UTC time in a tooltip;
  - the far-zone note when the location is more than about 30° of longitude from the browser's zone.
- **Done when:** AC-SKY-04 passes in e2e, and the unit tests pass.

### Step 5: Pass prediction (worker) and `sky-passes`

- `passes.ts` (pure, so it can be unit-tested outside the worker), per `sky/CONTRACT.md` §3a:
  - scan at 30 s steps (72 h for stations, 48 h for others) with `ecfToLookAngles`;
  - a pass is a run with elevation > 0°;
  - bisect rise, set, and peak to 1 s.
  - **Visible** when the Sun's altitude at the observer is < −6°, the satellite is sunlit (cylindrical shadow test with the Sun vector from `GeoVector`), and the peak is ≥ 10°.
  - Report the visible portion's start and end, peak time and elevation, compass azimuths, and duration.
- `passes.worker.ts`:
  - load satrecs from the elements route (rows → OMM via Orbit's `lib/sources/orbit/omm.ts`);
  - compute ISS (25544) and Tiangong (48274) first and post them immediately, then the brightest set, up to 50 objects;
  - terminate and restart on location change;
  - exclude objects whose epoch is more than 3 days old and report that count.
- Budget: ≤ 3 s for 50 objects over 72 h on a mid-range laptop (`sky/PRD.md` NFR). Show progress, and record the measurement in the PR.
- Panel:
  - rows of satellite, day word, visible start → end, start, peak, and end direction with peak elevation, and duration;
  - "Next pass in 2 h 14 min" on the first row;
  - filter chips (Stations on, Brightest, Recently launched; the last is labeled "Recently launched satellites (may appear as a line of dots)", per PRD open question 1);
  - a row expands to a small dome sketch.
  - Empty → `no-passes.png` with the contract copy. Stale elements → the notice. Elements-route errors pass through with their cause and `nextAttemptAt`.
- **Done when:** AC-SKY-05 passes (a fully eclipsed pass is excluded). A unit test reproduces a reference pass within ±1 minute: compute it with a fixed element set, check it against Heavens-Above or NASA Spot the Station once by hand, and record the source and date in the test.

### Step 6: Overhead now (`sky-overhead`)

- `overhead.ts`: look angles → azimuthal-equidistant dome coordinates (radius ∝ 90° − elevation; N up, **E left**, labeled). Sunlit flag from the same shadow test.
- Panel:
  - an SVG or canvas dome updated every 1 s (every 10 s under reduced motion, without interpolation);
  - stations in `orbit-station` color with the marker, others in `orbit-payload`;
  - sunlit dots solid, eclipsed ones outlined;
  - planets as labeled pale dots, and the Moon with a generated phase glyph (a circle plus a lit-region path from the phase angle; `aria-hidden`).
  - The side list is the accessible equivalent ("Overhead now: 6 satellites: ISS 45° high in the SW (sunlit) …"). Dots aren't individually focusable.
  - Zero satellites up is `ready`: "No tracked satellites above your horizon right now".
- **Done when:** a dome-geometry unit test passes (an object due east at 45° lands left of center at half radius), plus e2e tests for the list text and the zero-satellites state.

### Step 7: Aurora chance (`sky-aurora`)

- Fetch `/api/sun/ovation` from the client every 5 minutes.
- `aurora.ts`:
  - the nearest 1° cell to the rounded location;
  - the maximum over cells with |Δlon| ≤ 5° between the location and 5° toward the pole;
  - a missing cell means "< 3%" (the reducer drops values below 3), never an error;
  - guidance bands < 10 low, 10–30 possible, > 30 good, labeled as our guidance, not NOAA's.
- No location: the global maximum plus "Set your location for a local estimate." A valid grid with every cell below 3 → "Aurora activity is low right now" (empty). OVATION errors pass through from the Sun contract.
- **Done when:** unit tests cover the lookup, the poleward window in both hemispheres, and the missing-cell rule, and e2e tests cover ready, empty, and error.

### Step 8: Sky calendar (`sky-calendar`)

- `meteor-showers.ts`: the 13 major showers from the IMO 2027 working list exactly as in CONTRACT §4 (code, activity, peak, ZHR, radiant), with `validFor: 2027` and the source string.
  - Outside `validFor`, the list is hidden and "Shower calendar needs updating for {year}" is shown.
  - The 2026 Ursids aren't covered: add them from IMO's 2026 calendar, or leave them out.
- `calendar.ts`, covering the next 60 days:
  - moon quarters (`SearchMoonQuarter` then `NextMoonQuarter`);
  - shower peaks, with the Moon's illuminated fraction computed for each peak night;
  - lunar eclipses (`SearchLunarEclipse`, kept when the Moon is above the horizon at peak from the location);
  - local solar eclipses (`SearchLocalSolarEclipse`: kind, obscuration, peak time).
  - Location-free rows (moon phases, showers) show even without a location.
- ZHR copy: "up to about N per hour under ideal conditions".
- **Done when:** a unit test matches the USNO oracle (full Moon 2026-12-24 01:28 UTC ±2 min), a `validFor` rollover test passes, and an e2e test shows the location-free rows with no location set.

### Step 9: Console page and Overview integration

- `app/consoles/sky/page.tsx`: the `sky/CONTENT.md` layout (location 12; tonight 4 + passes 8; overhead 6 + aurora 3 + calendar 3). Footer credits:
  - "Positions computed in your browser with satellite.js and astronomy-engine";
  - "Orbital data: CelesTrak";
  - "Aurora: NOAA SWPC OVATION";
  - "Meteor showers: IMO";
  - the city list source.
- **Overview Part B:**
  - `summary.ts` (server, location-free): the headline is the moon phase ("Waxing gibbous · ~85% lit", computed for now), and the line is "Set your location to see tonight's passes ›";
  - a **client enhancement** inside the tile: when a remembered location exists on this device, replace the line with the next ISS pass, computed in the browser;
  - the privacy test must also run on `/` with a remembered location;
  - set `shipped: true`.
- **Assets:**
  - `mission-patches/sky.webp` (A);
  - `sky-icons/location-off.png`, `daylight.png`, and `no-passes.png` (C);
  - the 16 px glyphs (`location`, `pass`, `visible`, `eclipsed`, `compass`, `planet`, `meteor`, `eclipse`, `twilight`).
- **Done when:** Sky appears in the navigation, and the privacy spec (AC-SKY-01) passes on both `/consoles/sky` and `/` with a remembered location.

### Step 10: Promote and clean up

- Promote `sky/CONTRACT.md`, keeping the privacy contract as its own top-level section in the root contract.
- Fold the dome, phase glyph, and location bar patterns into `DESIGN.md`.
- Add a yearly reminder to refresh the meteor list, then delete `todo/sky/`.

## Panel states

From `sky/CONTRACT.md` (these panels compute rather than fetch):

| Panel | `ready` | `empty` | `error` and special cases |
|---|---|---|---|
| `sky-location` | Location set | No location yet (default): shows the inputs | Denied, timed out, or unavailable → inline message (not `role="alert"`; it's a user choice) |
| `sky-tonight` | Computed | `location-off` until a location is set | Library error → "Couldn't compute tonight's sky." |
| `sky-passes` | ≥ 1 visible pass | No visible pass in the window | Elements-route errors pass through with their cause and `nextAttemptAt`; stale elements → notice plus exclusion |
| `sky-overhead` | Computed (even with zero satellites up) | No location | Elements errors pass through |
| `sky-aurora` | Grid available | All cells < 3 | OVATION errors pass through |
| `sky-calendar` | ≥ 1 event in 60 days | — | Outside `validFor` → "Shower calendar needs updating for {year}" |

## Test plan and defaults

- **Unit:** location validation and rounding, storage serialization, tonight computations (polar cases, the USNO-checked fixture), pass scanning and refinement, the shadow test, visibility rules, the reference pass within ±1 min, dome geometry, aurora lookup, moon quarters (the USNO oracle), shower `validFor`, eclipse visibility.
- **E2E:** AC-SKY-01 to AC-SKY-06, the privacy spec on `/consoles/sky` and `/`, passes empty and stale states, overhead zero-satellites, aurora states, location-free calendar rows, and the tile's client enhancement.
- **Performance:** record the pass-prediction time (≤ 3 s for 50 objects over 72 h) and the overhead update cost in the PR.
- **Defaults:**
  - location in memory only, with Remember off;
  - coordinates rounded to 2 decimals;
  - pass windows of 72 h (stations) and 48 h (others), at most 50 objects;
  - visibility thresholds: Sun < −6°, peak ≥ 10°;
  - overhead updates every 1 s (10 s under reduced motion);
  - aurora refresh every 5 min;
  - calendar 60 days;
  - about 1,000 cities.
