# Sky Console — Data & Computation Contract

Status: proposed contract for the Sky console. Checked on 2026-12-20. Shared rules in `todo/README.md` apply. This console has **no upstream calls of its own**. It consumes two location-free internal sources and computes everything else in the browser.

## Privacy contract (binding)

- The viewer's coordinates exist only in browser memory (and in `localStorage` under the key `spacejunk.sky.location`, only when "Remember on this device" is checked).
- No request made by the page includes coordinates in its path, query, headers, or body. This includes requests to our own server, tiles, and images.
- Coordinates never appear in the URL, `document.title`, logs, error messages, or error-reporting payloads.
- Geolocation is requested only from the "Use my location" click handler, with `enableHighAccuracy: false`, `timeout: 10000`, `maximumAge: 600000`.
- Displayed and computed coordinates are rounded to 2 decimal places.
- A Playwright test sets a location and records every request for 60 seconds (including the 30-second dashboard refresh), then asserts that none contains the latitude or longitude string at 1–4 decimal places.

## 1. Internal inputs (location-free)

### 1a. Orbital elements

- **Source:** the Orbit console's Route Handler `GET /api/orbit/elements/{set}` for `stations`, `visual`, `last-30-days` (see [Orbit contract](../../contracts/orbit.md) §1a for the response shape and states).
- **Use:** convert rows back to OMM objects and build `satrec` with satellite.js `json2satrec`.
- **Staleness:** an elements `epoch` older than 3 days excludes that object from pass predictions and shows the stale notice.

### 1b. OVATION aurora grid

- **Source:** the Sun console's reduced grid ([Sun contract](../../contracts/sun.md) §5), exposed either as server-component props on `/consoles/sky` or as a Route Handler `GET /api/sun/ovation` (revalidate 300 s, same cache tag `swpc-ovation`). The grid is identical for every visitor and carries no location.
- **Lookup (browser):** nearest grid cell to the rounded (lat, lon). Grid cells are at 1° resolution (65,160 cells = 360 × 181); longitude converted to −180–180 by the reducer. "Within 5° poleward" = max over cells with |Δlon| ≤ 5 and latitude between the location and 5° toward the pole.
- **Missing cells:** the reducer drops cells below 3, so a missing cell means "< 3%". Render it as "< 3%", never as an error.

## 2. Computation libraries

### 2a. astronomy-engine (new dependency)

API confirmed in the library docs ([cosinekitty/astronomy](https://github.com/cosinekitty/astronomy), JavaScript README):

| Need | Function | Notes |
|---|---|---|
| Observer | `new Observer(lat, lon, heightMeters)` | Height 0 unless provided |
| Sunrise, sunset, moonrise, moonset | `SearchRiseSet(body, observer, direction, dateStart, limitDays)` | direction +1 rise, −1 set; returns `AstroTime` or **`null`** (polar day or night, or a moon "skip day") |
| Twilight | `SearchAltitude(Body.Sun, observer, direction, dateStart, limitDays, altitude)` | Civil −6°, nautical −12°, astronomical −18°; not refraction-corrected (fine for twilight) |
| Moon phase | `MoonPhase(date)` | Ecliptic longitude difference 0–360°: 0 new, 90 first quarter, 180 full, 270 third quarter |
| Moon quarters (calendar) | `SearchMoonQuarter(date)` / `NextMoonQuarter(mq)` | Verified 2026-12-20: returns `{ quarter, time }`, where `quarter` 0 = new, 1 = first quarter, 2 = full, 3 = third quarter and `time` is an `AstroTime` |
| Illuminated fraction and planet magnitude | `Illumination(body, date)` | Verified 2026-12-20: returns `IlluminationInfo` with `mag`, `phase_angle`, `phase_fraction` (0–1), `helio_dist`, `geo_dist`, and `ring_tilt` (Saturn only) |
| Planet altitude and azimuth | `Equator(body, date, observer, true, true)` → `Horizon(date, observer, ra, dec, "normal")` | Refraction "normal" |
| Lunar eclipses | `SearchLunarEclipse(date)` / `NextLunarEclipse` | Then check the Moon's altitude at peak for local visibility |
| Local solar eclipses | `SearchLocalSolarEclipse(date, observer)` / `NextLocalSolarEclipse` | Gives local kind, obscuration, and peak times |
| Sun vector (for satellite shadow) | `GeoVector(Body.Sun, date, true)` | Geocentric vector in au |

Library license: MIT (npm `astronomy-engine` 2.1.19, checked 2026-12-20).

### 2b. satellite.js (shared with Orbit)

`json2satrec`, `propagate`, `gstime`, `eciToEcf`, `eciToGeodetic`, `geodeticToEcf`, `ecfToLookAngles`, `degreesToRadians`, `radiansToDegrees` (confirmed in the satellite.js docs). `propagate` returns `null` on failure; skip that object.

## 3. Algorithms

### 3a. Visible pass prediction (Web Worker)

1. For each object, step from now to +72 h (stations) or +48 h (others) at **30 s**. Compute look angles via `ecfToLookAngles(observerGeodetic, positionEcf)`.
2. A pass = a contiguous run with elevation > 0°. Refine the rise, set, and peak by bisection to 1 s.
3. **Visible** when, at the peak or for at least 60 s within the pass: (a) the Sun's altitude at the observer < −6°; (b) the satellite is sunlit (cylindrical Earth-shadow test: with Sun direction ŝ and satellite position r (ECI, km), the satellite is eclipsed when `r·ŝ < 0` and `|r − (r·ŝ)ŝ| < 6,371`); (c) peak elevation ≥ 10°.
4. Report the visible portion's start and end (clipped to sunlit and dark-sky intervals), the peak time and elevation, azimuths at start, peak, and end, and the duration.
5. **Budget:** ≤ 50 objects; ISS and Tiangong first (posting results as soon as they're ready), then the rest. Abort and restart the worker on location change.
6. Accuracy statement: SGP4 plus a cylindrical shadow is accurate to about ±1 minute for stations with fresh elements.

### 3b. Overhead now

- Every 1 s (10 s under reduced motion): propagate the loaded sets, keep elevation > 0°, plot azimuth and elevation on an azimuthal equidistant dome (radius ∝ 90° − elevation; N up, E left).
- Sunlit flag from the shadow test in 3a.

### 3c. Tonight

- Day window: from local noon today to local noon tomorrow (browser time zone).
- Planets list: Mercury, Venus, Mars, Jupiter, Saturn at civil dusk + 1 h; include when altitude ≥ 10° and magnitude ≤ 3 (from `Illumination`).

## 4. Curated meteor shower list (in-repo)

- **File:** `app/panels/sky-calendar/meteor-showers.ts`, typed as `{ name, code, activity: [from, to], peakDate, peakNoteUtc?, zhr: number | "Var", radiant: { raDeg, decDeg }, validFor: 2027, source: "IMO Meteor Shower Calendar 2027, Table 5" }`.
- **Initial entries: the major showers from the IMO 2027 Working List (Table 5; verified from the PDF on 2026-12-20; maximum dates are accurate only for 2027):**

| Shower | IMO code | Activity | Peak (2027) | ZHR | Radiant α, δ |
|---|---|---|---|---|---|
| Quadrantids | 010 QUA | Dec 28 – Jan 12 | Jan 04 (IMO text: "shortly after 03h UT") | 80+ | 230°, +49° |
| April Lyrids | 006 LYR | Apr 14 – Apr 30 | Apr 23 (IMO text: 01h 40m UT) | 18 | 271°, +34° |
| η-Aquariids | 031 ETA | Apr 19 – May 28 | May 06 | 50 | 338°, −01° |
| Southern δ-Aquariids | 005 SDA | Jul 12 – Aug 23 | Jul 31 | 25 | 340°, −16° |
| α-Capricornids | 001 CAP | Jul 03 – Aug 15 | Jul 31 | 5 | 307°, −10° |
| Perseids | 007 PER | Jul 17 – Aug 24 | Aug 13 | 110+ | 48°, +58° |
| Draconids | 009 DRA | Oct 06 – Oct 10 | Oct 09 | 5 | 263°, +56° |
| Orionids | 008 ORI | Oct 02 – Nov 07 | Oct 22 | 20 | 95°, +16° |
| Southern Taurids | 002 STA | Sep 20 – Nov 20 | Nov 06 | 7 | 52°, +15° |
| Northern Taurids | 017 NTA | Oct 20 – Dec 10 | Nov 13 | 5 | 58°, +22° |
| Leonids | 013 LEO | Nov 06 – Nov 30 | Nov 18 | 15+ | 152°, +22° |
| Geminids | 004 GEM | Dec 04 – Dec 20 | Dec 14 | 150 | 112°, +33° |
| Ursids | 015 URS | Dec 17 – Dec 26 | Dec 23 (IMO text: 4h UT) | 10 | 217°, +76° |

- IMO's introduction notes that the 2027 Geminid peak is near the Full Moon. Compute Moon interference per peak rather than hard-coding notes.
- The ZHR is the rate for an ideal dark sky with the radiant overhead. Always say "up to about N per hour under ideal conditions".
- 2026 showers still ahead on 2026-12-20 (the 2026 Ursids) are not covered: the 2026 calendar wasn't checked. Add them from IMO's 2026 calendar or leave them out.
- **Source:** [IMO Meteor Shower Calendar 2027 (PDF)](https://www.imo.net/files/meteor-shower/cal2027.pdf) · [IMO calendar page](https://www.imo.net/meteor-shower-calendar-2027/)

## 5. Bundled city list (in-repo)

- **File:** `app/panels/sky-location/cities.json`, an array of `{ name, country, lat, lon }` for about 1,000 most-populous cities, coordinates rounded to 2 decimals.
- **Source candidate:** Natural Earth "populated places" (public domain). Confirm the license and record the download date in the file's header. GeoNames would also work (CC BY 4.0, which needs attribution).
- **Size budget:** ≤ 60 KB gzipped; loaded only when the city picker opens.

## Panel states

These panels compute rather than fetch, so their states differ from the server panels.

| Panel | `ready` | `empty` | `error` and special cases |
|---|---|---|---|
| `sky-location` | Location set | No location yet (default): shows the inputs | Geolocation denied, timed out, or unavailable → an inline message (not `role="alert"`; it's a user choice) |
| `sky-tonight` | Computed | Shows `location-off` until a location is set | Library error → `error` with the message "Couldn't compute tonight's sky." |
| `sky-passes` | ≥ 1 visible pass | No visible pass in the window (valid) → `no-passes` copy | Elements route errors (from Orbit) pass through with their cause and `nextAttemptAt`; stale elements → notice plus exclusion |
| `sky-overhead` | Computed (even with zero satellites up: "No tracked satellites above your horizon right now") | No location | Elements errors pass through |
| `sky-aurora` | Grid available | Grid valid but all cells < 3 → "Aurora activity is low right now" | OVATION errors pass through from the Sun contract |
| `sky-calendar` | ≥ 1 event in 60 days | — | Meteor list outside `validFor` → "Shower calendar needs updating for {year}" (the list stays hidden, not wrong) |

## Browser-verifiable acceptance criteria

### AC-SKY-01: Location never leaves the browser

**Given** the visitor enters 39.74, −104.99 and waits 60 s:
- No captured request URL, header, or body contains "39.74", "-104.99", "104.99", "39.7", or "-105.0".

### AC-SKY-02: No prompt without a click

**Given** a fresh visit:
- `navigator.geolocation.getCurrentPosition` is not called until "Use my location" is clicked (assert with a stub).

### AC-SKY-03: Denied permission is not an error state

**Given** geolocation is denied:
- The bar shows "Location permission was denied. Pick a city or enter coordinates instead.", no panel shows `data-state="error"`, and the city picker remains usable.

### AC-SKY-04: Polar night is handled

**Given** the location is 78.22° N, 15.65° E in mid-December:
- Tonight shows "The Sun doesn't rise today" with no rise time and no error.

### AC-SKY-05: An eclipsed pass is not "visible"

**Given** a computed ISS pass where the satellite is in Earth's shadow for the whole pass:
- It doesn't appear in the visible passes list.

### AC-SKY-06: Remember is opt-in and Forget removes it

**Given** a location is set without checking "Remember":
- After reload, no location is set. With "Remember" checked, after reload, it is restored. After "Forget", `localStorage` has no `spacejunk.sky.location` key.
