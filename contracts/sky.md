# Sky Console — Data & Computation Contract

Authoritative contract for `/consoles/sky`, `/api/sun/ovation`, and the Sky Overview tile. Checked on 2026-12-20 and promoted on 2026-12-24. This console makes **no upstream calls of its own**; it consumes two location-free internal sources and computes everything else in the browser.

## Privacy contract (binding)

- The viewer's coordinates exist only in browser memory (and in `localStorage` under the key `spacejunk.sky.location`, only when `"Remember on this device"` is checked).
- No request made by the page includes coordinates in its path, query, headers, or body. This includes requests to Space Junk's own server, tiles, and images.
- Coordinates never appear in the URL, `document.title`, logs, error messages, or error-reporting payloads.
- Geolocation is requested only from the `"Use my location"` click handler, with `{ enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 }`.
- Displayed and computed coordinates are rounded to 2 decimal places.
- `tests/e2e/sky-privacy.spec.ts` sets a remembered location (`39.74, -104.99`), records every request for 60+ seconds (covering two 30-second dashboard refreshes) across `/consoles/sky` and `/`, and asserts that zero requests contain the latitude or longitude string (`39.74`, `-104.99`, `104.99`, `39.7`, `-105.0`).

## 1. Internal inputs (location-free)

### 1a. Orbital elements

- **Source:** `/api/orbit/elements/{stations|visual|last-30-days}` (see [Orbit contract](orbit.md) §1a).
- **Use:** convert compact rows back to OMM objects via `lib/sources/orbit/omm.ts` and build `satrec` with `satellite.js` `json2satrec`.
- **Staleness:** an elements `epoch` older than 3 days excludes that object from pass predictions and surfaces the stale elements notice.

### 1b. OVATION aurora grid

- **Route Handler:** `GET /api/sun/ovation` (`revalidate = 300`, shared `swpc-ovation` cache tag via `getOvationGrid()`). Accepts no query parameters and never throws.
- **Lookup (browser):** nearest 1° grid cell to rounded `(lat, lon)`. `"Within 5° north/south"` = maximum over cells with `|Δlon| ≤ 5°` and latitude between the location and 5° toward the pole.
- **Missing cells:** cells below `3` are omitted by the reducer, so a missing cell renders `"< 3%"`, never an error.

## 2. Computation libraries

- **`astronomy-engine` (MIT):** `Observer`, `SearchRiseSet`, `SearchAltitude` (−6°, −12°, −18°), `MoonPhase`, `SearchMoonQuarter` / `NextMoonQuarter`, `Illumination` (`phase_fraction`, `mag`), `Equator` → `Horizon(..., "normal")`, `SearchLunarEclipse` / `NextLunarEclipse`, `SearchLocalSolarEclipse` / `NextLocalSolarEclipse`, and `GeoVector(Body.Sun, date, true)`.
- **`satellite.js` (MIT, JS engine via `lib/sources/orbit/sgp4.ts`):** `json2satrec`, `propagate`, `gstime`, `eciToEcf`, `ecfToLookAngles`, `degreesToRadians`, `radiansToDegrees`.

## 3. Algorithms

### 3a. Visible pass prediction (Web Worker)

1. Scan from `now` to `+72 h` (`stations`) or `+48 h` (`visual`, `last-30-days`) at `30 s` steps using `ecfToLookAngles`, precomputing GMST and 5-minute interpolated solar altitude/direction vectors.
2. Refine horizon rise, set, peak, and visible start/end transitions by bisection / ternary search to `1 s`.
3. **Visible** when, at the horizon peak or for at least `60 s` within the pass: (a) solar altitude at observer `< −6°`; (b) satellite is sunlit (`!(r·ŝ < 0 && |r − (r·ŝ)ŝ| < 6,371 km)`); (c) visible peak elevation `≥ 10°`.
4. **Budget & measurement:** capped at `≤ 50` objects (`≤ 25` on narrow viewports); ISS (`25544`) and Tiangong (`48274`) compute first and post immediately. Measured batch runtime for 50 objects over 72 h: **~565 ms** (budget `≤ 3,000 ms`). Worker terminates and restarts on location change.

### 3b. Overhead now

- Propagates loaded sets every `1 s` (`10 s` under `prefers-reduced-motion: reduce`, without interpolation), keeping `elevation > 0°` on an azimuthal-equidistant dome (`r ∝ 90° − elevation`; `N` up, **`E` left**).

### 3c. Tonight

- Window: mean solar noon to mean solar noon at the chosen longitude, so distant locations get their own night. Times display in the browser's time zone. Planets (`Mercury`, `Venus`, `Mars`, `Jupiter`, `Saturn`) evaluated 1 hour after civil dusk (or `now` during polar night) and included when `altitude ≥ 10°` and `mag ≤ 3`.

## 4. Curated meteor shower list & bundled cities

- **Meteor showers:** `app/panels/sky-calendar/meteor-showers.ts`, 13 major showers from the IMO 2027 Working List (Table 5), `validFor: 2027`. Outside `validFor`, showers stay hidden and `"Shower calendar needs updating for {year}"` is shown. **Yearly refresh reminder:** update `meteor-showers.ts` from the IMO 2028 calendar before late October 2027 (when the 60-day window enters 2028).
- **Bundled city list:** `app/panels/sky-location/cities.json` (1,000 most-populous cities from Natural Earth 1:10m Populated Places, Public Domain, 15 KB gzipped, lazy-loaded via dynamic `import()` when the city combobox opens; documented in `app/panels/sky-location/cities.source.md`).

## Browser-verifiable acceptance criteria

- **AC-SKY-01:** Entering `39.74, -104.99` and waiting 60+ seconds across `/consoles/sky` and `/` emits zero requests containing `39.74`, `-104.99`, `104.99`, `39.7`, or `-105.0` in URL, headers, or body.
- **AC-SKY-02:** `navigator.geolocation.getCurrentPosition` is never called before clicking `"Use my location"`.
- **AC-SKY-03:** Denied geolocation renders `"Location permission was denied. Pick a city or enter coordinates instead."` inline without putting any panel into `data-state="error"`.
- **AC-SKY-04:** `78.22° N, 15.65° E` in mid-December renders `"The Sun doesn't rise today"` with no error.
- **AC-SKY-05:** Passes completely inside Earth's shadow or daytime (`Sun ≥ −6°`) are excluded from visible passes.
- **Station passes:** an object whose visible start, peak, and end fall within 15 s of an ISS or Tiangong pass, peaking within 3° of it, is folded into that station's row as `"+N docked or alongside"`; expanding the row names each one.
- **AC-SKY-06:** Location is memory-only by default (cleared on reload); checking `"Remember on this device"` persists to `localStorage["spacejunk.sky.location"]`, and `"Forget"` deletes the key.
