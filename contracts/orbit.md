# Orbit Console — Data Source Contract

This contract covers the Orbit console and its Overview tile. The [root ISS contract](../CONTRACT.md#5-wheretheissat) covers observed ISS telemetry. GP shapes were checked on 2026-12-20, and SOCRATES and SATCAT shapes were checked during Orbit implementation.

## Shared rules for this console

- **CelesTrak usage policy** ([celestrak.org/usage-policy.php](https://celestrak.org/usage-policy.php), updated 2026-11-16). These rules are binding:
  - Download each dataset at most once per update. GP data updates every 2 hours; SATCAT once or twice a day; SOCRATES runs every 14+ hours.
  - Use `FORMAT=csv` (JSON is about 3× larger). Request compressed transfer (gzip or brotli are supported).
  - On **any** non-200 response (301, 403, 404, 5xx), stop querying that URL. Never retry a 301 or 404 with the same URL. On 500 or 503, stop all CelesTrak requests for at least 15 minutes. CelesTrak may firewall IPs that ignore errors. The outage pause covers new requests in the same server instance. Per-query error responses inherit their data or ISR cache lifetime.
  - Directory endpoints (`jsonDir.php`) no more than once per hour.
  - Never call CelesTrak from the browser. CORS is `*`, but every visitor's browser would count as a separate client and multiply load.
- **Catalog numbers passed 99,999 on 2026-07-11.** TLE and 3LE formats can't represent new objects; requesting GP data with `FORMAT=tle` can return 404 under the new policy. Store NORAD IDs as integers of up to 9 digits; never pad or truncate to 5. The stations set already contains 6-digit IDs (for example `100057 SOYUZ-MS 29`, `101512 SHENZHOU-24`).
- **Propagation:** browser Web Worker using satellite.js `json2satrec(omm)` and `propagate(satrec, date)`, then `eciToGeodetic(position, gstime(date))`. `propagate` returns `null` on failure, with the reason in `satrec.error` (for example decayed). Drop that object from the frame and count it as "propagation failed" in the census. ([satellite.js docs](https://github.com/shashwatak/satellite-js))
- **2 MB cache cap:** the active set **is** over 2 MB as CSV (2,557,993 bytes measured 2026-12-20). Serve elements to the browser from a Route Handler cached as ISR output (response cache), not through `unstable_cache`. Keep server-component data (SOCRATES, counts) small.
- **Test overrides:** `CELESTRAK_BASE_URL` (default `https://celestrak.org`), existing `ISS_API_URL`.

## 1. CelesTrak GP (orbital elements)

- **Endpoint:** `GET {CELESTRAK}/NORAD/elements/gp.php?{QUERY}={VALUE}&FORMAT=csv`. `{QUERY}` must be upper case: `GROUP`, `NAME`, `CATNR`, `INTDES`, or `SPECIAL`.
- **CSV columns (verified, header row present):** `OBJECT_NAME, OBJECT_ID, EPOCH, MEAN_MOTION, ECCENTRICITY, INCLINATION, RA_OF_ASC_NODE, ARG_OF_PERICENTER, MEAN_ANOMALY, EPHEMERIS_TYPE, CLASSIFICATION_TYPE, NORAD_CAT_ID, ELEMENT_SET_NO, REV_AT_EPOCH, BSTAR, MEAN_MOTION_DOT, MEAN_MOTION_DDOT`. These are OMM keyword names, which is what `json2satrec` expects.
- **Value formats (verified):** `EPOCH` is ISO 8601 without a zone, UTC, with microseconds (`2026-12-19T22:09:03.421728`). Numbers may start with a dot and use exponents (`.00047984`, `.39650468E-3`, `-.953712E-6`); JavaScript `Number()` parses these. `OBJECT_ID` is the international designator (`1998-067A`).
- **Sets used:**

| Set id | Query | Verified size | Class rule | Load |
|---|---|---|---|---|
| `stations` | `GROUP=stations` | 17 objects (7.2 KB as JSON) | `25544` ISS and `48274` CSS (TIANHE) are stations; the rest (modules, docked vehicles) are payloads co-located with them, hidden by default | Default |
| `visual` | `GROUP=visual` | 155 objects, 23 KB CSV | By name | Default |
| `active` | `GROUP=active` | **16,949 objects, 2,557,993 B CSV, 958,113 B transferred compressed** (2026-12-20); 11,138 Starlink; 1,204 six-digit IDs; max ID 101,715 | Payload, except the name rules below | Default on desktop; on demand on low-end devices |
| `last-30-days` | `GROUP=last-30-days` | 155 objects, 23,721 B CSV (all six-digit IDs; max 101,716) | By name | On demand |
| `decaying` | `SPECIAL=DECAYING` | 141 objects, 23 KB CSV | By name | Reentry panel; on demand on the globe |
| `fengyun-1c-debris` | `GROUP=fengyun-1c-debris` | 1,996 objects, 305,352 B (1,995 `DEB` + parent `FENGYUN 1C` 25730) | Debris | On demand |
| `iridium-33-debris` | `GROUP=iridium-33-debris` | 108 objects, 16,786 B (107 `DEB` + parent `IRIDIUM 33` 24946) | Debris | On demand |
| `cosmos-2251-debris` | `GROUP=cosmos-2251-debris` | 578 objects, 89,643 B (577 `DEB` + parent `COSMOS 2251` 22675) | Debris | On demand |
| `cosmos-1408-debris` | `NAME=COSMOS 1408 DEB` (URL-encode spaces as `%20`) | **2 objects**, 546 B (50032, 50621) | Debris | On demand |

Each set above was downloaded exactly once on 2026-12-20 (within the policy), with HTTP 200 for all six measured queries.

- **Group names verified** on the CelesTrak current-data page (2026-12-20): `active`, `stations`, `visual`, `last-30-days`, `starlink`, `oneweb`, `kuiper`, `qianfan`, `hulianwang`, `gnss`, `gps-ops`, `glo-ops`, `galileo`, `beidou`, `geo`, `weather`, `science`, `cubesat`, `fengyun-1c-debris`, `iridium-33-debris`, `cosmos-2251-debris`, and others.
- **Class rules by name** (from CelesTrak SATCAT naming conventions): a name containing ` DEB` → debris; a name containing `R/B` **and** `&` (a payload still attached to its stage, for example `RS-44 & BREEZE-KM R/B`, seen in `active`) → payload; any other name containing `R/B` → rocket body (for example `FREGAT R/B`); otherwise the set's default class; `unknown` if no rule applies. SATCAT's `OBJECT_TYPE` (`PAY`, `R/B`, `DEB`, `UNK`) overrides name rules when fetched for the selected object (section 3).
- **Epochs can be in the future.** 18 `active` objects had epochs ahead of the download time (for example `CXO` 25867 at 2026-12-23T03:14, about 2.4 days ahead). Compute age as now − epoch and display negative ages as "in N h" / "in N d". A future epoch is not stale and not an error.
- **Full catalog:** the GP directory (`/NORAD/elements/jsonDir.php`) lists `gp-data.csv`, 4,946,556 bytes, updated 2026-12-20 04:05 UTC. **No documented query URL for it was found.** Don't guess one. Full catalog coverage remains open until CelesTrak publishes a supported query.
- **Docs:** [GP data formats and queries](https://celestrak.org/NORAD/documentation/gp-data-formats.php) · [Current data (groups)](https://celestrak.org/NORAD/elements/)

### 1a. Elements Route Handler (our contract to the browser)

- **Route:** `GET /api/orbit/elements/{set}` where `{set}` is one of the set ids above. Unknown set → HTTP 404 with no upstream call.
- **File:** `app/api/orbit/elements/[set]/route.ts`.
- **Caching:** route segment `export const revalidate = 7200` (ISR; valid because this project doesn't enable Cache Components) and `export async function generateStaticParams() { return []; }`. The local docs (`node_modules/next/dist/docs/app/api-reference/functions/generate-static-params.md`, "Good to know") say an empty array is required to revalidate (ISR) paths at runtime, and it also means no set is downloaded at build time, so deploys and preview builds never touch CelesTrak. The active upstream fetch uses `cache: "no-store"`. The segment uses `force-static` so the compact active response is still generated and cached as ISR output. Permanent query stops retain a small data-cache record alongside the ISR response. Confirm with `next build`: the route must be listed as ISR with a 2 h revalidate, not as dynamic.
- **Never throw from the handler.** The ISR guide (`app/guides/incremental-static-regeneration.md`, "Handling uncaught exceptions") says a thrown error during revalidation keeps the old response and retries on the **next request**. Against CelesTrak that would mean retrying on every visitor request after a failure, which its policy forbids. Catch everything and return the cached `error` payload below, which holds for the full 2 h window.
- **Response (ready):** HTTP 200,

```json
{
  "status": "ready",
  "set": "stations",
  "source": "CelesTrak GP",
  "retrievedAt": "2026-12-20T05:12:44Z",
  "newestEpoch": "2026-12-19T22:16:08.988Z",
  "count": 17,
  "columns": ["id","name","intdes","class","epoch","n","e","i","raan","argp","m","bstar","ndot","nddot"],
  "rows": [[25544,"ISS (ZARYA)","1998-067A","station","2026-12-19T18:30:02.689Z",15.5,0.0004,51.64,0,0,0,0.0003,0,0]]
}
```

  The row in this example is shape only, not real data. Numbers keep the source precision. The browser maps each row back to OMM keys for `json2satrec`.
- **Response (error):** HTTP 200 with `{ "status": "error", "kind": "http" | "request" | "parse" | "schema", "detail": "...", "nextAttemptAt": "<ISO>" }`. `nextAttemptAt` = `retrievedAt` + 7,200 s. Provider Retry-After can extend the deadline. HTTP failures include `httpStatus`, and permanent query stops include `permanent: true`. Keep the error response cached for the full revalidate window.
- **Response (empty):** valid CSV with a header and no rows → `{ "status": "empty", ... }`.
- **Schema checks:** the header must contain all 17 columns. Every row needs a finite `MEAN_MOTION`, `ECCENTRICITY` in [0,1), `INCLINATION` in [0,180], an integer `NORAD_CAT_ID` ≥ 1, and a parseable `EPOCH`. Up to 1% of invalid rows are dropped and counted (`dropped`); more than that is a `schema` error.
- **Size budget:** ≤ 1.5 MB gzipped per set response. If `active` exceeds it, round angles to 4 decimals and mean motion to 8 significant digits (still below SGP4 error), and drop `nddot`.

## 2. CelesTrak SOCRATES (conjunctions)

- **Endpoint:** `GET {CELESTRAK}/socrates/table-socrates.php?NAME=,&ORDER=MINRANGE&MAX=25` (documented "top 25 by minimum range" example). ISS sub-table: `?CATNR=25544,&ORDER=MINRANGE&MAX=25`.
- **Format:** HTML table only for queries. The raw CSV (`/SOCRATES/sort-minRange.csv`, 19,403,051 bytes) is far over budget; don't use it.
- **Verified page content:**
  - A metadata line: `Data current as of 2026 Dec 19 12:29:39 UTC  Computation Interval: Start = 2026 Dec 19 14:00:00 UTC, Stop = 2026 Dec 26 14:00:00 UTC  Computation Threshold: 5.0 km  Considering: 16,954 Primaries, 33,071 Secondaries (171,599 Conjunctions)`.
  - Each conjunction spans 13 cells: `GP Data` (link), `NORAD_CAT_ID_1`, `OBJECT_NAME_1` (status marker in brackets, for example `COSMOS 2581 [+]`), `DSE_1` (days since epoch), `TCA` (`2026-12-20 16:07:22.573`, UTC), `TCA_RANGE` (km), `TCA_RELATIVE_SPEED` (km/s), a link cell, `NORAD_CAT_ID_2`, `OBJECT_NAME_2`, `DSE_2`, `MAX_PROB`, `DILUTION` (km).
- **Verified rows (run of 2026-12-19):** `62902 COSMOS 2581 [+]` ⟷ `62903 COSMOS 2582 [+]`, range 0.003 km, relative speed 0.000 km/s (formation flying; excluded by the filter); `59765 STARLINK-11106 [+]` ⟷ `57429`, TCA 2026-12-23 18:46:52.573, range 0.009 km, relative speed 14.296 km/s.
- **Parsing:** parse5 (already a dependency). Find the results table, confirm the header labels include `TCA`, `Range`, `Relative Speed`, `Max Prob` (case-insensitive substring match), and read 13-cell groups. A header mismatch or a cell count not divisible by 13 → `schema` error.
- **Filter:** drop pairs with relative speed < 0.5 km/s and report how many were dropped.
- **Cache:** revalidate 50,400 s (14 h, matching CelesTrak’s minimum run interval); tag `celestrak-socrates`. Same stop-on-non-200 rule.
- **Field meanings:** see [SOCRATES format documentation](https://celestrak.org/SOCRATES/socrates-format.php). `MAX_PROB` is a maximum probability under SOCRATES's assumptions, not a collision forecast. Show it in scientific notation with that label.

## 3. CelesTrak SATCAT (selected-object details)

- **Endpoint:** `GET {CELESTRAK}/satcat/records.php?CATNR={id}&FORMAT=csv` (documented query form).
- **Fields (from the SATCAT format documentation):** `OBJECT_NAME`, `OBJECT_ID`, `NORAD_CAT_ID`, `OBJECT_TYPE` (`PAY`, `R/B`, `DEB`, `UNK`), `OPS_STATUS_CODE`, `OWNER`, `LAUNCH_DATE`, `LAUNCH_SITE`, `DECAY_DATE`, `PERIOD` (min), `INCLINATION`, `APOGEE` (km), `PERIGEE` (km), `RCS` (m²), `DATA_STATUS_CODE`, `ORBIT_CENTER`, `ORBIT_TYPE`. A compressed CSV request for catalog number 25544 returned HTTP 200 with these fields. The ISS record returned the operational code `+`, owner `ISS`, launch site `TYMSC`, and a blank decay date.
- **Use:** drawer enrichment (owner, launch date and site, object type, status), loaded when an object is selected.
- **Route:** `GET /api/orbit/satcat/{catnr}` Route Handler, revalidate 86,400 s per catalog number. Only selected objects are requested, so volume stays low.
- **Bulk census by owner and type** needs the full SATCAT (`satcat.csv`, 6,830,546 bytes per the directory listing). No documented URL was found; deferred with the full-catalog question.
- **Docs:** [SATCAT format](https://celestrak.org/satcat/satcat-format.php)

## 4. WhereTheISS.at (unchanged)

As in the root `CONTRACT.md` §5. Roughly one request per second; `X-Rate-Limit` headers. ([developer docs](https://wheretheiss.at/w/developer))

## 5. 3D rendering: globe.gl (decision 2026-12-20)

- **Packages:** `globe.gl` 2.46.x (MIT; depends on `three` ≥ 0.179 and `three-globe`; ships `index.d.ts`). Check the current version and README before installing. If `npm run typecheck` reports missing three.js types, add `@types/three` matching the installed `three` minor version as a dev dependency.
- **APIs used (confirmed in the globe.gl README via Context7, 2026-12-20):** `new Globe(element, { animateIn, rendererConfig })`; `globeImageUrl`; `globeMaterial()`; `backgroundColor`; `showAtmosphere`; particles layer (`particlesData`, `particlesList`, `particleLat`, `particleLng`, `particleAltitude` in globe-radius units, `particlesSize`, `particlesSizeAttenuation`, `particlesColor`, `onParticleClick`, `onParticleHover`, `particleLabel`); paths layer (`pathsData`, `pathPoints`, `pathPointAlt`); `pointOfView({ lat, lng, altitude }, ms)`; `getCoords`, `toGeoCoords`; `pauseAnimation`, `resumeAnimation`; `enablePointerInteraction`; `controls()`, `renderer()`, `scene()`, `camera()`.
- **Altitude units:** globe-radius units. `altitude = heightKm / 6371`. GEO (35,786 km) is 5.62.
- **Server rendering:** the module touches `window`, so load the component with `next/dynamic(() => import(...), { ssr: false })` from a Client Component, per `node_modules/next/dist/docs/app/guides/lazy-loading.md` ("Skipping SSR").
- **Performance path:** start with one particle set per class (five sets) fed by worker output. If a frame takes > 16 ms at 20,000 points, switch to updating a single `THREE.Points` buffer added through `scene()`, positioned with the same convention as `getCoords` (verify with a unit test against `getCoords` for three known points).
- **Cleanup:** on unmount call `pauseAnimation()`, dispose the renderer (`renderer().dispose()`), and remove the canvas. Check the README for a destructor method at implementation time and prefer it if present.
- **Docs:** [globe.gl README](https://github.com/vasturiano/globe.gl) · [Satellites example](https://globe.gl/example/satellites/)

## 6. Globe imagery for the 3D field (one-time asset)

- **Source:** NASA GIBS WMS, the same `BlueMarble_ShadedRelief_Bathymetry` layer the MapLibre maps use (`components/maps/earth-imagery.ts`).
- **Generation (run once, commit the file):** `GET https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=BlueMarble_ShadedRelief_Bathymetry&STYLES=&CRS=EPSG:4326&BBOX=-90,-180,90,180&WIDTH=2048&HEIGHT=1024&FORMAT=image/jpeg`. Verified 2026-12-20 at 4096×2048: HTTP 200, `image/jpeg`, 939,458 B, equirectangular. Use 2048×1024 by default (smaller download); 4096×2048 for the expanded view if it looks soft.
- **Save as:** `public/assets/orbit-textures/blue-marble-2048.jpg`. Blue Marble has no time dimension, so the file never goes stale.
- **Why a file and not tiles:** one request, no tile seams, deterministic Playwright runs (no external tile traffic), and no runtime dependence on GIBS for the hero.
- **Dimming:** at render time, `globe.globeMaterial().color.setScalar(0.55)` as a starting point; tune it visually beside the MapLibre maps (which use `raster-brightness-max` 0.68 and `raster-saturation` −0.32) so both stacks look like one product.
- **Credit:** "Imagery: NASA GIBS (Blue Marble)" in the console footer, as for the MapLibre maps.

## 7. Derived values (computed, label them)

| Value | Formula | Label |
|---|---|---|
| Semi-major axis a | `a = (μ / n²)^(1/3)`, μ = 398,600.4418 km³/s², n = `MEAN_MOTION` × 2π / 86,400 rad/s | — |
| Perigee / apogee altitude | `a(1 − e) − 6,378.137`, `a(1 + e) − 6,378.137` km | "Perigee (computed)" |
| Period | `1,440 / MEAN_MOTION` minutes | "Period" |
| Elements age | now − `EPOCH` (may be negative: future epochs exist) | "Elements epoch … (N h old)" or "(in N h)" |
| Altitude band | from computed perigee and apogee | Filter labels |
| Current position, speed | SGP4 via satellite.js | "Computed" |
| globe.gl altitude | `heightKm / 6,371` | — |

## Panel states

| Panel | `ready` | `empty` | `error` and special cases |
|---|---|---|---|
| `orbit-field` | ≥ 1 set ready with ≥ 1 propagated object | Every requested set valid and empty (not expected) | Per-set errors show on their chips while the other sets render. All sets failing → panel `error`. CelesTrak backoff → "paused" banner with `nextAttemptAt` and Retry disabled. Elements older than 3 days → stale notice per set. No WebGL, or the 3D chunk fails to load → table fallback (`data-render="table"`), not an error. |
| `orbit-census` | SOCRATES metadata parsed or ≥ 1 set ready | — | Each source fails independently, with inline errors |
| `orbit-conjunctions` | ≥ 1 pair after the filter | Valid table, zero pairs after the filter → "No close approaches above 0.5 km/s in this run." | `schema` on header mismatch; `http`/`request` with backoff |
| `orbit-reentry` | ≥ 1 decaying object | Valid empty CSV | request, http, parse, schema; backoff |
| `orbit-tiangong` | `48274` present in `stations` and propagates | `stations` ready but `48274` absent → "Tiangong elements not in this update" | Inherits `stations` errors |
| `iss` | Root contract | Root contract | Root contract |
| `orbit-debris-clouds` | Each card independently: set ready | Set valid but empty → "No tracked pieces with current elements" | Per-card error |

## Browser-verifiable acceptance criteria

### AC-ORB-01: CelesTrak errors pause requests and disable Retry

**Given** the `active` set returns HTTP 403 from CelesTrak:
- The Active chip shows an error, and a banner says "CelesTrak paused our access (HTTP 403). Next attempt after {time}."
- The Retry control for that set is disabled until `nextAttemptAt`.
- Reloading the page within the window makes no new CelesTrak request (assert with the mock server's request log).
- The stations and visual sets keep moving.

### AC-ORB-02: Formation flyers are not reported as close approaches

**Given** SOCRATES returns a top pair with relative speed 0.000 km/s and a second pair at 14.296 km/s:
- The list's first row is the 14.296 km/s pair.
- The footer reads "Excluded: 1 formation-flying pair (relative speed < 0.5 km/s)".

### AC-ORB-03: Six-digit catalog numbers work end to end

**Given** the stations set includes `NORAD_CAT_ID` 101512:
- Searching "101512" finds SHENZHOU-24, and the drawer shows `NORAD 101512`.

### AC-ORB-04: Stale elements are labeled

**Given** a debris set whose newest `EPOCH` is 5 days old:
- Its points render, and the set shows "Elements 3+ days old: positions may be off by tens of km".

### AC-ORB-05: A propagation failure is not silent

**Given** one object in a set fails to propagate (decayed):
- It is omitted from the globe, and the census shows "Propagation failed: 1".

### AC-ORB-06: Reentry Watch invents no dates

**Given** the decaying set is valid:
- No row shows a predicted reentry date or time, and the footer links to external prediction sources.

### AC-ORB-07: A future epoch is not a negative age

**Given** an object whose `EPOCH` is 2 days after the test clock:
- Its drawer reads "Elements epoch {date} UTC (in 2 d)". No "-2 d", no stale notice, no error.

### AC-ORB-08: The globe degrades to a table without WebGL

**Given** a browser context where WebGL is unavailable:
- `[data-panel="orbit-field"]` has `data-state="ready"` and `data-render="table"`, the table lists the loaded objects with search, and the note "The interactive globe needs WebGL." is visible.

### Building the app downloads nothing from CelesTrak

**Given** `CELESTRAK_BASE_URL` points at the mock server during `next build`:
- The mock's request log is empty after the build finishes. The first request to `/api/orbit/elements/stations` after `next start` makes exactly one upstream call, and a second request within 2 h makes none.
