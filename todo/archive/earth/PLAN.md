# Build the Earth console

## Summary

Build `/consoles/earth`, a living portrait of the planet. The hero, `earth-now`, is a layered MapLibre globe:

- today's NOAA-20 true-color imagery;
- night lights on the nightside, behind a computed day/night line;
- EONET events and the past day's M4.5+ earthquakes;
- optional GDACS alerts, tropical cyclones, aurora (shared with the Sun console), IMERG precipitation, and place labels.

Around it are focused panels:

- `earth-quakes` (USGS)
- `earth-disasters` (GDACS)
- `earth-storms` (NHC plus GDACS TC)
- `eonet` (shipped, unchanged)
- `earth-vitals` (CO₂, global temperature, Arctic sea ice)
- `earth-epic` (the DSCOVR full-disk photo)

Everything is keyless and location-free. The Earth globe stays on MapLibre (globe.gl is only for Orbit's 3D field; decided 2026-12-20).

## Before you start

- Phase 0 and Overview Part A are complete.
- The Sun console's `getOvationGrid()` and `lib/sources/solar/terminator.ts` exist (Sun steps 7–8). If the Sun isn't built yet, build the terminator here and add the aurora layer when the Sun ships.
- Read `earth/PRD.md`, `earth/CONTENT.md`, and `earth/CONTRACT.md`, plus the root `CONTRACT.md` EONET section.
- Next.js docs (`node_modules/next/dist/docs/app/`):
  - `api-reference/functions/use-search-params.md` and `use-router.md` (`?layers=` state)
  - `guides/streaming.md`
  - `getting-started/images.md` (EPIC images)
- Library docs: MapLibre GL raster sources with `{time}` in URLs, GeoJSON sources with circle and symbol layers, custom layers (`type: "custom"`) for the spike, and `setFilter` / `setLayoutProperty` for toggles. Also fast-xml-parser, added here for GIBS GetCapabilities (Deep Space reuses it).

## Structure and data flow

```text
lib/sources/
  usgs/feed.ts                    GeoJSON validation, count check, type filter
  gdacs/events.ts                 iscurrent string boolean, reduction
  nhc/storms.ts                   string → integer parsing, per-storm schema drops
  gibs/capabilities.ts            layer <Default> extraction for the handful of layers we use
  gml/co2.ts  gistemp/csv.ts  nsidc/seaice.ts  epic/natural.ts
lib/server/sources/
  usgs.ts  gdacs.ts  nhc.ts  gibs.ts  gml.ts  gistemp.ts  nsidc.ts  epic.ts
components/maps/layers/
  truecolor.ts  night-lights.ts  terminator.ts  eonet.ts  quakes.ts  gdacs.ts  cyclones.ts  aurora.ts  imerg.ts  labels.ts
components/console/layer-toggle.client.tsx     first built here
app/panels/
  earth-now/{panel.tsx, data.ts, earth-globe.client.tsx, layers-panel.client.tsx, page.tsx}
  earth-quakes/  earth-disasters/  earth-storms/  earth-vitals/  earth-epic/
  eonet/                          unchanged; its cached response also feeds the globe layer
app/consoles/earth/{page.tsx, summary.ts}
public/assets/earth-icons/{earthquake,tropical-cyclone,flood,drought,tsunami,no-storms,quiet-quakes}.png
```

- **Server side:** `earth-now/data.ts` gathers display-ready data for every layer in parallel from cached adapters:
  - GIBS layer dates;
  - EONET (the same cached call as the `eonet` panel, tag `eonet-open-events`);
  - USGS, GDACS, NHC;
  - `getOvationGrid()`.
  - Each layer carries its own `PanelResult`, so one failure never blanks the globe.
- **Browser side:** `earth-globe.client.tsx` receives that data as props, adds sources and layers through the Phase 0 map base and layer registry, and loads GIBS tiles directly (CORS `*`, verified).
  - Layer visibility comes from `?layers=` (no storage).
  - The terminator recomputes every 60 s.
- Hazard panels call the same adapters as the globe, so each source is fetched once per cache window.

## Build order

### Step 1: Register sources and politeness

- **Harness entries:**
  - `USGS_FEED_BASE_URL`, `GDACS_API_URL`, `NHC_STORMS_URL`;
  - `GIBS_WMTS_BASE_URL` (tiles and `wmts.cgi` GetCapabilities);
  - `GML_CO2_DAILY_URL`, `GISTEMP_URL`, `NSIDC_SEAICE_BASE_URL`;
  - `EPIC_API_URL`, `EPIC_ARCHIVE_URL`;
  - existing `EONET_API_URL`.
  - Default replies are valid empties: USGS `FeatureCollection` with `count: 0`, GDACS `FeatureCollection` with no features, NHC `{"activeStorms": []}`, header-only CSVs for the vital signs, EPIC `[]`, and a tiny GetCapabilities XML containing the six layers.
- **Politeness:** `usgs` 300 s; `gdacs` and `nhc` 900 s; `gibs-capabilities` 86,400 s (timeout 20 s; the file is 6.5 MB); `gml` and `nsidc` 43,200 s; `gistemp` 86,400 s; `epic` 3,600 s.
- Playwright: keep stubbing GIBS tile requests in the browser (`page.route` on the GIBS tile pattern), as the shipped map tests do.
- **Done when:** the harness serves every Earth path and the existing tests pass.

### Step 2: GIBS layer dates

- Install fast-xml-parser after reading its docs.
- `lib/sources/gibs/capabilities.ts` extracts `<Default>` for:
  - `VIIRS_NOAA20_CorrectedReflectance_TrueColor`
  - `VIIRS_Black_Marble`
  - `IMERG_Precipitation_Rate_30min`
  - `BlueMarble_ShadedRelief_Bathymetry` and `Reference_Labels` (no time dimension)
- `getGibsLayerDates()`: `fetchSource` in text mode with `select` → `{ truecolor: "2026-12-20", … }`. The output must be under 1 KB; the size guard protects you if the select fails to reduce.
- **Rule:** if the true-color default is more than 3 days before today (UTC), the globe uses Blue Marble with "Today's imagery unavailable: showing Blue Marble" (AC-EAR-03).
- Never use `VIIRS_SNPP_*`, `MODIS_Terra_CorrectedReflectance_TrueColor`, or `AMSRU2_*`: they went stale in 2025–2026 (CONTRACT §4).
- Unit tests: extraction from a trimmed real-shaped XML fixture; the 3-day fallback rule at the boundary.
- **Done when:** the unit tests pass.

### Step 3: Spike: night lights on the nightside only

MapLibre has no built-in way to clip a raster to a polygon, so prove an approach before building the hero.

- **Option A** is a custom layer (`type: "custom"`, WebGL) that samples both rasters and blends by solar zenith angle per pixel. It looks best, but it's more code. Check MapLibre's custom-layer docs for globe-projection support first.
- **Option B:** true color on top of night lights, with a translucent dark nightside fill (the terminator polygon from `lib/sources/solar/terminator.ts`) whose opacity ramps across a 6° twilight band, and night lights at low opacity underneath so they show through mainly where the fill darkens the surface. It's simpler, but the lights show faintly on the dayside under bright clouds.
- Timebox it to one or two days. Pick B unless A works cleanly on the globe projection. Record the choice and screenshots in the PR. If you pick B, update `earth/CONTENT.md` (Night lights) to describe what actually ships.
- **Done when:** a decision is recorded, and a throwaway branch or page shows the chosen approach on the globe.

### Step 4: `earth-now` base globe

- `earth-globe.client.tsx` on the Phase 0 map base (globe projection):
  - true color: the GIBS WMTS template from CONTRACT §4 with the date from step 2, `GoogleMapsCompatible_Level9`, `.jpg`;
  - night lights: the static 2016 composite, Level8 `png`;
  - the terminator (step 3 approach), recomputed every 60 s; under reduced motion, positions update with no animation;
  - EONET: GeoJSON from the cached EONET result, reusing the EONET category icons.
- Build `components/console/layer-toggle.client.tsx`: a labeled checkbox list showing name, source, and freshness, with a per-layer error and Retry slot.
- `layers-panel.client.tsx`:
  - the collapsible layer list from `earth/CONTENT.md` with the specified defaults;
  - `?layers=truecolor,night,terminator,eonet,quakes` read with `useSearchParams` and written with `router.replace` (no scroll), with invalid IDs ignored;
  - the legend;
  - click popups using the EONET card pattern;
  - a "View as list" link to the hazard panels.
- **Done when:**
  - AC-EAR-03 passes (stale true-color date → Blue Marble plus notice plus the toggle shows the date);
  - the layer URL round-trips on reload;
  - the `eonet` panel spec still passes.

### Step 5: Earthquakes (`earth-quakes`, plus the globe layer)

- `usgs/feed.ts`:
  - validate the `FeatureCollection`;
  - `metadata.count === features.length`, else `schema`;
  - keep `properties.type === "earthquake"`;
  - depth is the third coordinate.
- `usgs.ts`: `getQuakes("4.5_day" | "4.5_week" | "significant_month")`, revalidate 300 s, tags per CONTRACT §1.
- Panel, per `earth/CONTENT.md`:
  - rows show magnitude (with the type in a tooltip), the place verbatim, depth, relative time (with the UTC time in `title`), a PAGER chip with the word, the tsunami tag "Tsunami flag: see official warnings" with a link, and felt reports;
  - empty → `quiet-quakes.png`;
  - expanded tabs: past day, past 7 days, significant 30 days.
- Globe layer:
  - circles sized by magnitude with a labeled size legend (M4.5, M6, M7+);
  - M6+ outlined in `warning`;
  - a marker `aria-label` with the quake summary.
- Selecting a list row pans the globe and opens its popup.
- **Done when:** AC-EAR-04 passes (USGS HTTP 500 → toggle error plus Retry; imagery and EONET still render; the panel shows its error), AC-EAR-06 passes (tsunami wording), plus the count-mismatch `schema` test.

### Step 6: Disaster alerts (`earth-disasters`, plus the globe layer)

- `gdacs/events.ts`:
  - `GET {GDACS}/Events/geteventlist/SEARCH?eventlist=EQ,TC,FL,VO,DR,WF&alertlevel=Orange;Red`;
  - keep features where `iscurrent === "true"` (a **string**);
  - drop `htmldescription` and icon URLs;
  - under 30 KB.
- The `SEARCH` date parameters are unverified (CONTRACT §2). Filter in `select`, and verify them in the GDACS docs before adding any.
- HTTP 400 is `http` with the provider's `message`.
- Cards: Red first, a family B type icon, name, alert chip (word always printed), severity text verbatim, date range or "Ongoing since {date}", and a "GDACS report" link. Plus the explainer about alert levels.
- Globe layer: Orange and Red point markers (off by default).
- **Done when:** AC-EAR-02 passes (only `"iscurrent": "true"` shows), plus the empty and HTTP 400 tests.

### Step 7: Tropical cyclones (`earth-storms`, plus the globe layer)

- `nhc/storms.ts`:
  - parse `intensity` and `pressure` strings to integers;
  - a non-numeric value drops that storm and counts it (a `schema` error for that storm only).
  - Confirm the `movementSpeed` unit in NHC's documentation before labeling it; the contract notes it as unverified.
- Global section: current GDACS `TC` events from step 6's cached result, with no new request.
- **Empty:** NHC `activeStorms: []` with no GDACS TC → `no-storms.png`, "No active tropical cyclones in NHC basins.", plus the season note outside Jun 1–Nov 30.
- NHC and GDACS fail independently, each with an inline error.
- Globe layer: storm markers with the classification word.
- **Done when:** AC-EAR-01 passes, plus tests for the one-source-failing case and a dropped malformed storm.

### Step 8: Aurora, precipitation, and labels layers

- Aurora: `getOvationGrid()` from the Sun adapter (same tag `swpc-ovation`, no new request), drawn with the same ramp as `sun-aurora`. It's off by default. The legend reads "Forecast aurora intensity".
- IMERG: the GIBS `IMERG_Precipitation_Rate_30min` template with its default time, Level6 `png` (tile verified 2026-12-20). Off by default.
- Labels: `Reference_Labels`, Level9 `png`. Off by default.
- At most three raster layers visible at once (`earth/PRD.md` NFR): turning on a fourth raster turns off the oldest optional raster, with a short note.
- RainViewer is **not** built unless you accept its terms (`earth/PRD.md` open question 1; the recommendation is IMERG only).
- **Done when:** the toggles work, their freshness labels show provider times, and an aurora grid error shows on its toggle only.

### Step 9: Vital signs (`earth-vitals`)

- **`gml/co2.ts`:** skip `#` lines; rows are `year,month,day,decimal_date,co2_ppm`; keep the last 400 days. "Vs a year ago" uses the nearest value within ±3 days, or is omitted. Label recent data preliminary. Cite NOAA GML.
- **`gistemp/csv.ts`:** line 1 is the title and line 2 the header; `***` means missing; keep the last 36 monthly values. Baseline text: "vs 1951–1980 average".
- **`nsidc/seaice.ts`** (layout verified 2026-12-20; CONTRACT §8):
  - skip two header rows;
  - trim space-padded fields;
  - use a CSV-aware split, because `Source Data` can be a quoted field with commas;
  - use only the first five columns;
  - keep the last 400 days.
  - Climatology: skip the `std Years` line and the header; the median is the `50th` column, keyed by day of year (`DOY`). Handle leap years by mapping Dec 31 of a leap year to DOY 366.
  - The daily file is 1.92 MB, near the cap, so the reduction must happen in `select`.
  - Antarctic: confirm the south file's columns match on first download, then add the row (`earth/PRD.md` open question 2, recommended yes).
- Each row is a `StatTile` with a sparkline, value, unit, date, change, baseline, and source.
- **Stale:** CO₂ or sea ice older than 45 days, or GISTEMP older than 75 days.
- Neutral copy only.
- **Done when:** AC-EAR-05 passes (GISTEMP shows the sign, °C, the month, and "vs 1951–1980 average"), plus parser unit tests for all three files (including the quoted-commas sea-ice row) and a per-tile error test.

### Step 10: EPIC (`earth-epic`)

- `epic/natural.ts`: the array from `{EPIC_API}/natural`; `date` (UTC, a space separator); `centroid_coordinates`; image URL `{EPIC_ARCHIVE}/natural/{YYYY}/{MM}/{DD}/jpg/{image}.jpg`.
- This is the keyless `epic.gsfc.nasa.gov` host, never `api.nasa.gov`.
- Panel:
  - a circular frame showing the latest frame;
  - a time scrubber (a slider whose arrow-key steps announce the frame time);
  - a play button for a time-lapse, off by default and hidden under reduced motion;
  - the caption with the centroid coordinates;
  - "Latest available day: {date}", never "live".
- Image `onError` shows a frame placeholder; an empty list shows "No EPIC images published for this date yet."
- If you use `next/image`, add `epic.gsfc.nasa.gov` to `remotePatterns`; otherwise use `unoptimized`.
- **Done when:** ready, empty, image-failure, and request-error tests pass.

### Step 11: Console page and Overview integration

- `app/consoles/earth/page.tsx`: the `earth/CONTENT.md` layout (globe 8 + EPIC 4; quakes, disasters, and storms at 4 each; EONET 6 + vitals 6), plus the attribution footer:
  - "Imagery: NASA GIBS (NOAA-20 VIIRS, VIIRS Black Marble, IMERG)"
  - USGS
  - "Disaster alerts: GDACS (European Commission, UN)"
  - NOAA NHC
  - NOAA SWPC (aurora)
  - "Data: NOAA Global Monitoring Laboratory (Mauna Loa Observatory)"
  - NASA GISS GISTEMP
  - NSIDC
  - NASA EPIC
  - NASA EONET
- **Overview Part B:**
  - `summary.ts`: the primary source is the EONET count ("N active natural events", a live count); lines are the largest quake in 24 h plus the GDACS count, and "CO₂ 431.32 ppm (Dec 18)"-style text from the latest value;
  - add the tile;
  - remove `eonet` from the home "Panels" section and move its home tests;
  - set `shipped: true`.
- **Assets:**
  - `earth-icons/earthquake.png`, `tropical-cyclone.png`, `flood.png`, `drought.png`, and `tsunami.png` (family B);
  - `earth-icons/no-storms.png` and `quiet-quakes.png` (family C);
  - the 16 px glyphs (`co2`, `thermometer`, `sea-ice`, `terminator`, `layers`, `epic`);
  - the patch reuses `earth-events.webp`.
- **Done when:** Earth appears in the navigation, and AC-OVR-01 passes for Earth. The Overview alert strip can start now (Overview Part C1), since Sun and Earth exist.

### Step 12: Promote and clean up

- Promote `earth/CONTRACT.md`, update the root contract's EPIC migration note (EPIC is added beside EONET, not replacing it), fold the layer and legend decisions into `DESIGN.md`, and delete `todo/earth/`.

## Panel states

From `earth/CONTRACT.md`:

| Panel | `ready` | `empty` | `error` and special cases |
|---|---|---|---|
| `earth-now` | Base imagery renders | — | Each overlay fails independently on its toggle. A stale true-color date → Blue Marble plus a notice. Tile load failures aren't panel errors. |
| `earth-quakes` | ≥ 1 earthquake | Valid feed, zero events | request, http, parse, schema (including a count mismatch) |
| `earth-disasters` | ≥ 1 current Orange or Red | Valid, none current | request, http (HTTP 400 with the provider message), parse, schema |
| `earth-storms` | ≥ 1 storm from NHC or GDACS TC | Both valid and empty | NHC and GDACS fail independently |
| `earth-vitals` | Each tile independently | — | Per-tile error; stale past 45 days (CO₂, sea ice) or 75 days (GISTEMP) |
| `earth-epic` | ≥ 1 image | Valid empty list | request, http, parse, schema; image failure → frame placeholder |
| `eonet` | Root contract | Root contract | Root contract |

## Test plan and defaults

- **Unit:** GIBS default extraction and the 3-day rule, USGS validation, GDACS string boolean, NHC parsing and drops, the CO₂ year-ago lookup, GISTEMP `***`, NSIDC two-row header and quoted commas, the climatology median by DOY (including leap years), terminator geometry (shared with Sun), and the raster-limit logic.
- **E2E:** AC-EAR-01 to AC-EAR-06; layer URL persistence; the per-layer failure isolation; EPIC states; tile states; no-added-load. GIBS tiles are always stubbed in the browser.
- **Defaults:** layers on by default: true color, night lights, day/night line, EONET, and quakes. Everything else is off. Quakes M4.5+ for the past day. GDACS Orange and Red current only. IMERG for precipitation (no RainViewer). The terminator updates every 60 s.
