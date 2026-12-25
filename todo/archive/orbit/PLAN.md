# Build the Orbit console ("The Junkyard")

## Summary

Build `/consoles/orbit`, the product's signature console. Its hero, `orbit-field`, is a **3D globe** (globe.gl on three.js, decided 2026-12-20) showing about 17,000 active satellites plus the major debris clouds at their true altitudes, propagated live in the browser with SGP4 (satellite.js) from CelesTrak orbital elements. Around it:

- `orbit-census`: counts and the altitude histogram
- `orbit-conjunctions`: Conjunction Watch, from SOCRATES
- `orbit-reentry`: Reentry Watch, from the decaying set
- `iss`: the shipped ISS tracker, moved here with a predicted ground track added
- `orbit-tiangong`: China's station
- `orbit-debris-clouds`: the debris story cards

The ISS and Tiangong panels stay on MapLibre. globe.gl is used only for the hero.

CelesTrak's usage policy is the hard constraint (`orbit/CONTRACT.md` shared rules):

- at most one download per dataset per 2-hour update;
- CSV with compressed transfer;
- stop on any non-200 response, and never retry a 301 or 404;
- never call CelesTrak from the browser.

Breaking these risks a firewall block of the deployment's IP.

## Before you start

- `platform/PLAN.md` and Overview Part A are complete. The Sun console is not required.
- Read `orbit/PRD.md`, `orbit/CONTENT.md`, and `orbit/CONTRACT.md` (especially §1a, §5, §6), the root `CONTRACT.md` ISS section, and [CelesTrak's usage policy](https://celestrak.org/usage-policy.php).
- Next.js docs (`node_modules/next/dist/docs/app/`):
  - `api-reference/file-conventions/route.md`
  - `api-reference/functions/generate-static-params.md` ("Good to know": the empty-array rule)
  - `guides/incremental-static-regeneration.md` ("Handling uncaught exceptions")
  - `guides/lazy-loading.md` ("Skipping SSR", and "Magic Comments", which covers `new Worker()`)
  - `getting-started/route-handlers.md`
- Library docs (Context7 or README) before using them:
  - satellite.js: `json2satrec`, `OMMJsonObject`, `propagate`, `SatRecError`, `gstime`, `eciToGeodetic`, `degreesLat` / `radiansToDegrees`;
  - globe.gl: initialisation, particles layer, paths layer, `pointOfView`, `getCoords`, `globeMaterial`, render control;
  - parse5, which is already a dependency: `parse` and tree walking for the SOCRATES table.

## Structure and data flow

```text
lib/sources/celestrak/            pure, unit-tested
  sets.ts                         set registry: id → query, default class, load policy (CONTRACT §1 table)
  gp-csv.ts                       CSV → validated rows (17-column header check, leading-dot numbers, EPOCH + "Z")
  classify.ts                     name rules: " DEB", "R/B" with "&", "R/B", set default (CONTRACT §1)
  compact.ts                      rows ↔ compact wire format (CONTRACT §1a columns)
  socrates-html.ts                parse5 table → pairs + metadata line; ≥ 0.5 km/s filter
  satcat-csv.ts                   selected-object details
lib/sources/orbit/
  elements.ts                     semi-major axis, perigee/apogee, period, altitude band, epoch age (future-safe)
  omm.ts                          compact row → OMMJsonObject for json2satrec
lib/server/sources/celestrak.ts   getElementsSet(set) for small sets (fetchSource, shared cache);
                                  requestActiveSet() (no data cache; route-only); getSocrates(query); getSatcat(catnr)
app/api/orbit/
  elements/[set]/route.ts         ISR 7,200 s, generateStaticParams() → [], never throws
  satcat/[catnr]/route.ts         ISR 86,400 s, generateStaticParams() → []
app/panels/
  orbit-field/
    panel.tsx                     server: frame, census-independent shell, text alternative container
    orbit-field.client.tsx        legend, set chips, band and view controls, search, drawer, table fallback
    orbit-globe.client.tsx        globe.gl scene (loaded via next/dynamic, ssr: false)
    propagate.worker.ts           satellite.js propagation at 1 Hz, orbit paths on demand
  orbit-census/  orbit-conjunctions/  orbit-reentry/  orbit-tiangong/  orbit-debris-clouds/
  iss/                            moved into the console; gains the forward ground track
components/console/object-drawer.client.tsx   first built here
public/assets/orbit-textures/blue-marble-2048.jpg
public/assets/orbit-icons/*  public/assets/mission-patches/orbit.webp
app/consoles/orbit/{page.tsx, summary.ts}
```

- **One download per set per 2 h, shared by everything:**
  - **Small sets** (`stations`, `visual`, `last-30-days`, `decaying`, and the four debris sets; largest is 305 KB) go through `getElementsSet(set)`, which uses `fetchSource` with tag `celestrak-gp-{set}`, revalidate 7,200 s, and `select` → compact rows.
    - The route handler returns that cached value.
    - Server panels (Reentry, Debris clouds, Census, Overview tile) call the same function.
    - That makes one CelesTrak request per set per window.
  - **`active`** is 2.56 MB as CSV, and its compact form is close to the cache cap. It bypasses the data cache: only the route handler requests it (`cache: "no-store"`), and the route's ISR output (7,200 s) is the cache. No server component may need `active`.
  - **Failures are cached for the full window**, both as `fetchSource` errors and as the route's 200 error payload with `nextAttemptAt`. That is the CelesTrak backoff. The handler never throws: a thrown ISR error is retried on the next request, which the policy forbids.
- **Browser path:**
  1. `orbit-field.client.tsx` fetches `/api/orbit/elements/{set}` (our own origin) per enabled chip.
  2. It posts the rows to `propagate.worker.ts`.
  3. The worker builds `satrec`s with `json2satrec`, propagates every second, and posts back typed arrays.
  4. The globe updates its particle sets.
- **SOCRATES** (HTML) and **SATCAT** are separate datasets with their own windows (21,600 s and 86,400 s).

## Build order

### Step 1: Dependencies, texture, harness, and the AGENTS.md line

- Install `satellite.js` (7.x) and `globe.gl` (2.x). Read both READMEs first.
- Run `npm run typecheck`. If three.js types are missing, add `@types/three` matching the installed `three` minor version as a dev dependency.
- Generate the globe texture **once** with the GIBS WMS request in `orbit/CONTRACT.md` §6 (2048×1024). Save it as `public/assets/orbit-textures/blue-marble-2048.jpg` and commit it. Check that it's an equirectangular 2:1 JPEG.
- **Harness:**
  - Add `CELESTRAK_BASE_URL` (prefix `/celestrak/`) to `tests/e2e/support/sources.ts`, with default replies: a valid header-only CSV for `gp.php`, and a minimal SOCRATES HTML page with the metadata line and an empty table.
  - Copy real-shaped fixtures from the CONTRACT examples into `tests/fixtures/celestrak/`. Write them by hand, with illustrative rows that include one 6-digit catalog number, one future epoch, one `X & Y R/B` name, and one ` DEB` name.
- **Politeness:** `celestrak` is a stop-on-error provider (Phase 0 step 5).
- **`AGENTS.md`:** change the MapLibre line to: "MapLibre GL JS for 2D maps and surface globes (EONET, ISS, Tiangong, Earth, Sun aurora); globe.gl (three.js) only for the Orbit console's 3D field. Neither needs an account or token." Add: "CelesTrak: one download per set per 2-hour update, CSV, stop on any non-200, never from the browser or tests."
- **Done when:** the app builds and the existing tests pass. The bundle doesn't grow yet, because nothing imports the new packages.

### Step 2: Pure parsers and orbital math (unit tests first)

- `gp-csv.ts`:
  - require all 17 header columns;
  - parse numbers with `Number()` (handles `.00047984` and `-.953712E-6`);
  - append `Z` to `EPOCH`;
  - per-row validation: finite `MEAN_MOTION`; `ECCENTRICITY` in [0, 1); `INCLINATION` in [0, 180]; integer `NORAD_CAT_ID` ≥ 1 with up to 9 digits and **no padding or truncation**; a parseable epoch;
  - drop up to 1% of rows, counted as `dropped`; more than that is `schema`.
- `classify.ts`: the four name rules in order, with SATCAT `OBJECT_TYPE` overriding when present.
- `compact.ts`: the column list from `orbit/CONTRACT.md` §1a. Keep source precision unless the size budget forces the documented rounding.
- `elements.ts`:
  - `a = (μ / n²)^(1/3)` with μ = 398,600.4418 and n in rad/s;
  - perigee and apogee = `a(1 ∓ e) − 6,378.137`;
  - period = `1,440 / n`;
  - altitude band: LEO < 2,000 km, GEO 35,586–35,986 km, MEO in between, otherwise Other;
  - `epochAge(now, epoch)`, which may be negative and is displayed as "in N h" or "in N d".
- `omm.ts` maps a compact row to an `OMMJsonObject`. Fill the fields the wire format drops with neutral values (`EPHEMERIS_TYPE: 0`, `CLASSIFICATION_TYPE: "U"`, `ELEMENT_SET_NO: 999`, `REV_AT_EPOCH: 0`). satellite.js documents its implementation as relaxed about required fields while its type is strict. If the type or the implementation turns out to need real values, add them to the compact columns instead.
- Unit tests:
  - header mismatch → `schema`;
  - leading-dot and exponent numbers;
  - 6-digit IDs survive unchanged (101512);
  - the `RS-44 & BREEZE-KM R/B` → payload rule;
  - `FREGAT R/B` → rocket body;
  - future epoch → "in 2 d";
  - perigee and apogee for an ISS-like element set within 1 km of a reference computed by hand;
  - `json2satrec` plus `propagate` on a fixture produce a position, and an obviously decayed element set returns `null` with `SatRecError.Decayed`.
- **Done when:** `npm run test:unit` covers all of the above.

### Step 3: Elements Route Handler and the shared set function

- `lib/server/sources/celestrak.ts`:
  - `getElementsSet(set)` for every set except `active`: `fetchSource` in text mode, with `expectedStatus: 200` (so a 301 is an `http` error and isn't followed) and `select` running `gp-csv` and `compact`.
  - `requestActiveSet()` uses Phase 0's `requestSource()` (the same User-Agent, compression, timeout, and test allowlist, without the data cache).
- `app/api/orbit/elements/[set]/route.ts`:
  - `export const revalidate = 7200` and `export async function generateStaticParams() { return []; }`;
  - an unknown set returns HTTP 404 **without** any upstream call;
  - the response body follows `orbit/CONTRACT.md` §1a exactly: `ready`, `empty`, or `error` with `nextAttemptAt = retrievedAt + 7,200 s`;
  - wrap everything in `try/catch` and never throw.
- Run `next build` and read its route table: the route must show ISR with a 2-hour revalidate, not dynamic. If it shows dynamic, check the docs again rather than adding `force-static` blindly.
- Measure the `active` response (uncompressed and gzip) with the full fixture. Keep it ≤ 1.5 MB gzipped (CONTRACT §1a). If it's larger, apply the documented rounding.
- **Done when** these e2e tests pass:
  - AC-ORB-09: the build makes no mock request; the first route request makes exactly one upstream call; a second request within the window makes none;
  - HTTP 403 → an error payload with `nextAttemptAt`, and a reload makes no new upstream request (the server half of AC-ORB-01);
  - an unknown set → 404 with no upstream call.

### Step 4: Worker spike (prove it before building UI)

- `app/panels/orbit-field/propagate.worker.ts`:
  - receives `{ set, rows }`;
  - builds `satrec`s once;
  - every 1,000 ms (or on demand) propagates all of them at `new Date()` and converts with `eciToGeodetic(position, gstime(date))`;
  - posts `{ set, lat: Float32Array, lng: Float32Array, altKm: Float32Array, ids: Int32Array, failed: number }` with transferable buffers.
- Create it with `new Worker(new URL("./propagate.worker.ts", import.meta.url), { type: "module" })`. The local Next docs list `new Worker()` among bundler-handled expressions. Confirm with `next build` plus `next start` that the worker loads in production.
- Measure the full `active` fixture (about 17,000 objects) in the worker. Target < 200 ms per tick (`orbit/PRD.md` NFR). Record the number in the PR.
- **Done when:** a temporary dev-only page logs the tick time and failure count. Delete the page at the end of the step.

### Step 5: The 3D field with stations and the brightest objects

- `orbit-globe.client.tsx` (loaded from `orbit-field.client.tsx` via `next/dynamic(() => import("./orbit-globe.client"), { ssr: false })`):
  - `new Globe(el, { animateIn: false, rendererConfig: { antialias: true, alpha: true } })`;
  - `.globeImageUrl("/assets/orbit-textures/blue-marble-2048.jpg")`;
  - dim with `globeMaterial().color.setScalar(0.55)` and tune it beside the MapLibre maps;
  - `backgroundColor("rgba(0,0,0,0)")` so the glass panel shows through;
  - `showAtmosphere(true)`.
  - **Particles:** one particle set per class (`station`, `payload`, `rocket-body`, `debris`, `unknown`):
    - `particlesSizeAttenuation(false)`, with sizes from `orbit/CONTENT.md` (6, 2.5, 3, 1.75, 1.75 px);
    - colors from the CSS tokens (`--orbit-payload` and so on), read once with `getComputedStyle`;
    - `particleAltitude = altKm / 6371`.
  - **View presets:** "Low Earth orbit" is `pointOfView({ altitude: 2.2 }, 1000)` and "Geostationary belt" is `pointOfView({ altitude: 9 }, 1000)`. Both are instant (0 ms) under reduced motion. If the GEO ring is clipped at that distance, raise `controls().maxDistance` and the camera far plane.
  - **Lifecycle:** `pauseAnimation()` while the tab is hidden; on unmount, pause, dispose the renderer, and remove the canvas (prefer a documented destructor if the README has one).
- `orbit-field.client.tsx`:
  - loads `stations` and `visual` first, and shows a per-chip spinner, error glyph, or count;
  - legend with class swatches, counts, and checkboxes;
  - the "Positions computed live from orbital elements · Elements updated {newestEpoch} (CelesTrak)" line;
  - a pause button.
  - **WebGL check:** try `canvas.getContext("webgl2") ?? canvas.getContext("webgl")`. If it fails, or the dynamic import rejects, render the table fallback with `data-render="table"`.
  - **Reduced motion:** reposition every 10 s and offer an "Update positions" button.
- `panel.tsx` (server): `PanelFrame` with `id="orbit-field"`. The text alternative is a searchable table of the loaded objects (name, NORAD ID, class, set, altitude).
- **Done when:**
  - AC-ORB-08 passes: launch Chromium with WebGL disabled (a dedicated Playwright project with `launchOptions.args` such as `--disable-webgl` or `--disable-3d-apis`; assert in the test that `getContext("webgl")` really returns `null`) → table fallback, `data-state="ready"`;
  - with WebGL on, a smoke test sees the canvas and the legend counts for the stations and visual fixtures;
  - the field is interactive on a mid-range laptop.

### Step 6: Active set, filters, bands, search, and adaptive budget

- **Chips:** Stations (on), Brightest (on), Active satellites (on on desktop), Launched in last 30 days, Potential decays, and the four debris sets. A chip toggles loading its set. The worker keeps a satrec cache per set.
- **Altitude band control** (All, LEO, MEO, GEO, Other): filters particles by the computed perigee and apogee band.
- **Search:**
  - "Find a satellite by name or catalog number" across loaded sets;
  - results list (name, NORAD ID, class, set);
  - arrow keys move, Enter selects;
  - `/` focuses search when the globe region has focus.
- **Adaptive budget:** measure the average frame time over the first 5 s with the active set on. If it's over 25 ms, unload `active`, show "Showing stations, brightest, and debris only for smoother motion" with a button to force it back on, and remember the choice for the session only (in memory).
- **Stale notice** per set when its newest epoch is more than 3 days old (AC-ORB-04). Count propagation failures for the census (AC-ORB-05).
- **CelesTrak paused banner** (client half of AC-ORB-01): when a set returns `status: "error"` with `nextAttemptAt`, its chip shows the error and the banner reads "CelesTrak paused our access (HTTP {code}). Next attempt after {time}." Its Retry stays disabled until then. Other sets keep moving.
- **Done when:** AC-ORB-01, AC-ORB-04, and AC-ORB-05 pass in e2e with fixtures.

### Step 7: Selection, drawer, orbit path, and SATCAT details

- Build `components/console/object-drawer.client.tsx`: a right-side drawer on desktop and a bottom sheet below 768 px, with a focus trap. Esc closes it and returns focus to the trigger. Near-Earth reuses it.
- **Selection:**
  - `onParticleClick`, a search result, or a table row selects an object;
  - the drawer shows the name, NORAD ID, international designator, and class;
  - current position (latitude, longitude, altitude) and speed from the worker;
  - period, inclination, and perigee and apogee (computed);
  - epoch and its age (future-safe; AC-ORB-07);
  - the accuracy disclosure.
- **Orbit path:**
  - ask the worker for the next 90 minutes at 30 s steps;
  - draw `pathsData` twice: at altitude (`pathPointAlt = altKm / 6371`, `accent-soft`) and on the surface (altitude 0.001, dashed);
  - mark the selected object with the `orbit-icons/satellite-marker.png` HTML marker.
- **SATCAT** (`app/api/orbit/satcat/[catnr]/route.ts`):
  - validate `catnr` as 1–9 digits (anything else → 404 with no upstream call);
  - fetch `satcat/records.php?CATNR={id}&FORMAT=csv` through `getSatcat()`, with revalidate 86,400 s and `generateStaticParams() → []`;
  - the fields aren't live-tested (CONTRACT §3): **inspect the first real response and update the contract**, then show owner, launch date and site, object type, and status. `OBJECT_TYPE` overrides the name class.
- **Done when:** AC-ORB-03 passes (search "101512" → SHENZHOU-24, the drawer shows `NORAD 101512`), AC-ORB-07 passes, and keyboard-only selection works.

### Step 8: ISS in the console and the Tiangong panel (MapLibre)

- `iss` keeps every shipped behavior and acceptance criterion. Add a dashed forward ground track for the next 90 minutes, labeled "Predicted". Compute it client-side from the `stations` set (25544) with satellite.js, drawn distinct from the existing "Recent positions" track.
- `app/panels/orbit-tiangong/`:
  - the same layout as the ISS panel, on the Phase 0 map base;
  - SGP4 from `stations` (`48274` CSS (TIANHE));
  - marker `orbit-icons/tiangong-marker.png`;
  - readout of latitude, longitude, altitude, speed, and elements epoch, labeled "Computed" (not "Live");
  - crew count is a link to Launches & Crew, not computed here.
  - `stations` ready without 48274 → `empty`: "Tiangong elements not in this update". It inherits `stations` errors.
- **Done when:** `iss.spec.ts` passes unchanged (on `/consoles/orbit` and `/panels/iss`), plus Tiangong ready, empty, and error tests.

### Step 9: Conjunction Watch (SOCRATES)

- `socrates-html.ts` (parse5):
  - find the results table;
  - require header labels containing `TCA`, `Range`, `Relative Speed`, and `Max Prob` (case-insensitive substring);
  - read 13-cell groups (a cell count not divisible by 13 → `schema`);
  - parse the metadata line (data time, computation window, threshold, primaries, secondaries, conjunctions);
  - drop pairs below 0.5 km/s and count them.
- `getSocrates(query)`: `fetchSource` in text mode, revalidate 21,600 s, tag `celestrak-socrates`, stop-on-error. The default query is the documented top 25 by minimum range. The ISS sub-table (`CATNR=25544`) is requested only by the expanded view.
- Panel:
  - columns per `orbit/CONTENT.md`, with status markers explained as words in tooltips;
  - meters below 1 km;
  - max probability in scientific notation, labeled "Max. probability (SOCRATES)";
  - the expandable explainer;
  - the footer "Excluded: N formation-flying pair(s) (relative speed < 0.5 km/s)".
  - Row click selects both objects on the globe if they're loaded, and otherwise shows "Object not in the loaded sets" with a link to SOCRATES.
- **Done when:** AC-ORB-02 passes, plus the header-mismatch `schema` test and the valid empty table (clear-orbit illustration).

### Step 10: Reentry Watch, Debris clouds, and Census

- **`orbit-reentry`** (server, `getElementsSet("decaying")`):
  - name, NORAD ID, class, computed perigee, and elements age, sorted by perigee ascending;
  - no dates;
  - footer links to Aerospace Corporation and ESA reentry predictions;
  - empty → `no-reentries.png`;
  - AC-ORB-06.
- **`orbit-debris-clouds`** (server, the four debris sets):
  - one card per cloud, with the date and the neutral one-line story from `orbit/CONTENT.md`;
  - "Tracked pieces with current elements: N" counts ` DEB` names, and the parent object is mentioned separately;
  - Cosmos 1408 must read well with N = 2 (measured 2026-12-20);
  - "Show on globe" turns on the set, fits the camera to the cloud's inclination band, and highlights it for 3 s (static under reduced motion);
  - each card fails independently.
- **`orbit-census`:**
  - SOCRATES totals ("16,954 active satellites screened this week", "33,071 objects screened", with the run time) from the server;
  - "Loaded right now" counts per class and set, plus propagation failures, from the client field. Share them through a small client store, or render the census client part inside the field's context;
  - highest catalog number loaded, with a tooltip about the 2026-07-11 five-digit rollover;
  - "Launched in the last 30 days: N" (`last-30-days`), linking to Launches & Crew;
  - the altitude histogram (100 km bands from 200 to 2,000 km, plus MEO and GEO bars), with its text table.
- **Done when:** each panel's states from the table below have tests.

### Step 11: Console page and Overview integration

- `app/consoles/orbit/page.tsx`:
  - `ConsoleShell` with the `orbit/CONTENT.md` layout (field 8 + census 4; conjunctions 6 + reentry 6; iss 6 + tiangong 6; debris clouds 12);
  - the attribution footer: "Orbital data: CelesTrak", "Imagery: NASA GIBS (Blue Marble)", "ISS position: WhereTheISS.at", and the satellite.js and globe.gl credits.
- **Overview Part B:**
  - `summary.ts`: the primary source is SOCRATES metadata ("16,954 active satellites"); lines are "Closest approach this week: 9 m at 14.3 km/s" and "141 objects may reenter soon" (via `getElementsSet("decaying")`);
  - add the tile;
  - remove `iss` from the home "Panels" section and move its home tests;
  - set `shipped: true`.
- **Assets** per `orbit/CONTENT.md`: `mission-patches/orbit.webp` (family A); `orbit-icons/clear-orbit.png`, `no-reentries.png`, and `catalog-paused.png` (C); `orbit-icons/tiangong-marker.png` and `satellite-marker.png`, each with `@2x` (E); and the 16 px glyphs.
- **Bundle check:** run `next build` and record the Orbit route's first-load JS before and after the 3D chunk. The globe.gl chunk must load only on `/consoles/orbit`, not on `/`.
- **Done when:** Orbit appears in the navigation, the home page has the Orbit tile and no `iss` panel, and AC-OVR-01 passes for Orbit.

### Step 12: Promote and clean up

- Move `orbit/CONTRACT.md` into the root contract (or `contracts/orbit.md`), keeping the ISS section.
- Fold the `orbit-*` tokens and the texture note into `DESIGN.md`.
- Resolve or carry forward the open questions (full catalog, SATCAT fields).
- Delete `todo/orbit/`.

## Panel states

From `orbit/CONTRACT.md`:

| Panel | `ready` | `empty` | `error` and special cases |
|---|---|---|---|
| `orbit-field` | ≥ 1 set ready with ≥ 1 propagated object | Every requested set valid and empty | Per-set chip errors while the others render. All failing → panel error. CelesTrak backoff → paused banner plus disabled Retry. Stale (> 3 days) notice per set. No WebGL or a failed 3D chunk → table fallback (`data-render="table"`), not an error. |
| `orbit-census` | SOCRATES metadata parsed or ≥ 1 set ready | — | Each source fails independently, with inline errors |
| `orbit-conjunctions` | ≥ 1 pair after the filter | Valid table, zero pairs after the filter | `schema` on header mismatch; `http`/`request` with backoff |
| `orbit-reentry` | ≥ 1 decaying object | Valid empty CSV | request, http, parse, schema; backoff |
| `orbit-tiangong` | 48274 present and propagates | `stations` ready without 48274 | Inherits `stations` errors |
| `iss` | Root contract | Root contract | Root contract |
| `orbit-debris-clouds` | Per card: set ready | Per card: set valid but empty | Per-card error |

## Test plan and defaults

- **Unit:** CSV parsing and validation, classification, compact round-trip, orbital math, future epochs, OMM mapping plus propagation, SOCRATES HTML parsing and filtering, SATCAT parsing (after inspecting a real response).
- **E2E:**
  - AC-ORB-01 to AC-ORB-09;
  - the route handler's 404, error caching, and no-build-download behavior;
  - WebGL-off fallback (dedicated Playwright project with WebGL disabled);
  - ISS spec unchanged;
  - Tiangong states;
  - conjunction filtering;
  - debris cards;
  - tile states;
  - no-added-load.
- **No real CelesTrak traffic in tests, ever.** The harness allowlist enforces this. During development, the dev server's cache limits real requests to one per set per 2 h. If you restart with a cleared `.next/cache`, remember that each restart can cost one download per set.
- **Defaults:**
  - default sets: stations, visual, and active (desktop);
  - propagation at 1 Hz (10 s under reduced motion);
  - orbit path 90 min at 30 s steps;
  - stale after 3 days;
  - formation-flyer filter at 0.5 km/s;
  - camera altitude 2.2 (LEO) and 9 (GEO) globe radii;
  - texture dim factor 0.55 (tune visually).
