# Sun Console — Data Source Contract

Status: proposed contract for the Sun console. Response shapes were checked live on 2026-12-20. The root `CONTRACT.md` stays authoritative for the shipped `donki` panel until this contract is promoted. Shared rules in `todo/README.md` apply.

## Shared rules for this console

- All sources are keyless. Fetch on the server through the shared helper; the browser loads only image URLs (SDO, SOHO, SWPC aurora images).
- SWPC products changed format under NWS Service Change Notice 26-21 (effective about 2026-03-31; RTSW removal about 2026-04-30). The shapes below are the post-change formats. Any array-of-arrays response from a K-index product is a `schema` error, not a format to support.
- SWPC numbers are numeric (not quoted) after the change, except `time_tag`. Treat quoted numbers as `schema` errors so a regression is visible.
- SWPC `time_tag` values without a zone suffix (for example `"2026-12-20T00:00:00"`) are UTC. Append `Z` before parsing. Values with `Z` parse as is.
- Reduce large payloads inside the cache boundary (`select`). Never cache raw RTSW 1-minute files (2.97 MB and 1.7 MB).
- Test overrides: `SWPC_BASE_URL` (default `https://services.swpc.noaa.gov`), `DONKI_BASE_URL` (default `https://ccmc.gsfc.nasa.gov/DONKI-API`), `SDO_IMAGE_BASE_URL` (default `https://sdo.gsfc.nasa.gov/assets/img/latest`), `SOHO_IMAGE_BASE_URL` (default `https://soho.nascom.nasa.gov/data/realtime`).

## 1. NOAA Space Weather Scales

- **Endpoint:** `GET {SWPC}/products/noaa-scales.json`
- **Shape (verified):** object with keys `"-1"` (previous day), `"0"` (current), `"1"`, `"2"`, `"3"` (forecast days). Each value: `DateStamp` (`YYYY-MM-DD`), `TimeStamp` (`HH:MM:SS`), `R` { `Scale`, `Text`, `MinorProb`, `MajorProb` }, `S` { `Scale`, `Text`, `Prob` }, `G` { `Scale`, `Text` }.
- **Verified sample:** key `0`: R `Scale "0"` `Text "none"`; key `1` (2026-12-20): G `Scale "1"` `Text "minor"`, R `MinorProb "1"`, S `Prob "1"`.
- **Notes:** `Scale` and the probabilities are strings or `null` in this product (it was not part of SCN 26-21). Parse `Scale` as an integer 0–5; `null` on a forecast day means "no level forecast" and renders as "—", not 0.
- **Cache:** revalidate 300 s; tag `swpc-scales`. Size about 1 KB.
- **Docs:** [NOAA Space Weather Scales](https://www.swpc.noaa.gov/noaa-scales-explanation) · [SWPC products directory](https://services.swpc.noaa.gov/products/)

## 2. Planetary K-index

### 2a. 1-minute estimated Kp (gauge value)

- **Endpoint:** `GET {SWPC}/json/planetary_k_index_1m.json`
- **Shape (verified):** array of about 358 objects: `time_tag` (no zone, UTC), `kp_index` (integer), `estimated_kp` (number, for example `1.67`), `kp` (string such as `"2M"`).
- **Use:** gauge value = `estimated_kp` of the object with the latest `time_tag`. Stale when that time is more than 15 minutes old.
- **Cache:** revalidate 60 s; tag `swpc-kp-1m`. Size about 28 KB.

### 2b. Official 3-hour Kp

- **Endpoint:** `GET {SWPC}/products/noaa-planetary-k-index.json`
- **Shape (verified, post-SCN 26-21):** array of objects: `time_tag`, `Kp` (number), `a_running` (number), `station_count` (number). Sample: `{"time_tag":"2026-12-20T00:00:00","Kp":1.67,"a_running":6,"station_count":7}`. The capital `K` in `Kp` is intentional.
- **Cache:** revalidate 300 s; tag `swpc-kp-3h`.

### 2c. Kp forecast

- **Endpoint:** `GET {SWPC}/products/noaa-planetary-k-index-forecast.json`
- **Shape (verified):** array of 81 objects: `time_tag`, `kp` (number, lower case here), `observed` (`"observed"`, `"estimated"`, or `"predicted"`), `noaa_scale` (`null` or a string such as `"G1"`).
- **Use:** the forecast strip shows blocks from now to +3 days. Style is keyed on `observed`.
- **Cache:** revalidate 900 s; tag `swpc-kp-forecast`.
- **Docs:** [NOAA Planetary K-index](https://www.swpc.noaa.gov/products/planetary-k-index) · [SCN 26-21 (format change)](https://www.weather.gov/media/notification/pdf_2026/scn26-21_Data_Format_Changes_Impacting_SWPC_Products.pdf)

### 2d. Gauge bands and G level (decided 2026-12-20)

- **Rule:** let `k = Math.round(kp)` (Kp is published in thirds: 4.67 is "5−", 5.33 is "5+").
  - Quiet: `k ≤ 3` (Kp ≤ 3.33; unchanged from the shipped contract).
  - Active: `k === 4` (Kp 3.67–4.33).
  - Storm: `k ≥ 5`, with G level `G = kp >= 9 ? 5 : Math.min(k - 4, 4)`: 4.67–5.33 → G1, 5.67–6.33 → G2, 6.67–7.33 → G3, 7.67–8.67 → G4 (NOAA: "Kp = 8, including a 9−"), 9.00 → G5.
- **Evidence:** NOAA SWPC's forecast product labels `kp` 4.67 and 5.00 as `noaa_scale` "G1", and every value ≤ 3.67 as `null` (`noaa-planetary-k-index-forecast.json`, all 81 rows checked 2026-12-20). The G3–G5 boundaries follow the [NOAA Space Weather Scales](https://www.swpc.noaa.gov/noaa-scales-explanation) table; spot-check them against the forecast product whenever a G2+ value appears.
- **Labels:** "Quiet", "Active", "Storm · G{n} {word}" with words minor, moderate, strong, severe, extreme.
- **Gauge geometry:** segment boundaries at Kp 3.5 and 4.5 (the midpoints between thirds), so 3.33 draws in Quiet, 3.67 in Active, 4.67 in Storm.
- **Forecast strip:** use each block's own `noaa_scale` field for its label; never recompute it.
- **Root contract change:** replace "values above 3.33 and below 6 as Active, and values from 6 through 9 as Storm" in root `CONTRACT.md` (Geomagnetic storm gauge) with this rule when `PLAN.md` step 2 ships.

## 3. GOES X-ray flux and flares

### 3a. Flux (chart)

- **Endpoint:** `GET {SWPC}/json/goes/primary/xrays-1-day.json` (expanded view: `xrays-7-day.json`, same shape)
- **Shape (verified):** array of 2,876 objects (two channels × 1,438 minutes): `time_tag` (ISO with `Z`), `satellite` (for example `18`), `flux` (W/m²), `observed_flux`, `electron_correction`, `electron_contaminaton` (sic: the provider's spelling), `energy` (`"0.1-0.8nm"` or `"0.05-0.4nm"`).
- **Use:** class from `flux` on the `0.1-0.8nm` channel: A < 10⁻⁷ ≤ B < 10⁻⁶ ≤ C < 10⁻⁵ ≤ M < 10⁻⁴ ≤ X. The class letter is followed by `flux / bandBase` to one decimal.
- **Reduction (in cache):** keep the 0.1–0.8 nm channel at 1-minute resolution for the last 24 hours (≤ 1,440 points × 2 numbers), plus the 0.05–0.4 nm channel downsampled to 5 minutes. Target under 60 KB.
- **Cache:** revalidate 120 s; tag `swpc-xray`. Raw size 656 KB.

### 3b. Latest flare and 7-day list

- **Endpoints:** `GET {SWPC}/json/goes/primary/xray-flares-latest.json`, `GET {SWPC}/json/goes/primary/xray-flares-7-day.json`
- **Shape (verified):** latest is a one-element array: `time_tag`, `satellite`, `current_class` (for example `"A9.9"`), `current_ratio`, `current_int_xrlong`, `begin_time`, `begin_class`, `max_time`, `max_class` (for example `"B2.7"`), `max_xrlong`, `end_time`, `max_ratio_time` (may be the string `"Unk"`), `max_ratio` (may be `null`). The 7-day list (29 entries seen) has the same flare fields plus `end_class`.
- **Notes:** `max_ratio_time` can be `"Unk"`. Treat any non-ISO value as unknown, never as a parse failure of the whole response.
- **Cache:** revalidate 300 s; tags `swpc-flares-latest`, `swpc-flares-7d`.

## 4. Solar wind (real-time, L1)

### 4a. Summary (gauge row and Overview tile)

- **Endpoints:** `GET {SWPC}/products/summary/solar-wind-speed.json`, `GET {SWPC}/products/summary/solar-wind-mag-field.json`, `GET {SWPC}/products/summary/10cm-flux.json`
- **Shape (verified, post-SCN 26-21):** one-element arrays: `[{"proton_speed":395,"time_tag":"2026-12-20T06:04:00Z"}]`, `[{"bt":4,"bz_gsm":1,"time_tag":"…Z"}]`, `[{"flux":84,"time_tag":"2026-12-19T20:00:00"}]`.
- **Cache:** revalidate 60 s; tags `swpc-wind-summary`, `swpc-mag-summary`, `swpc-f107`.

### 4b. 24-hour series (charts)

- **Endpoints:** `GET {SWPC}/json/rtsw/rtsw_wind_1m.json` (2.97 MB), `GET {SWPC}/json/rtsw/rtsw_mag_1m.json` (1.7 MB). These replace `/products/solar-wind/plasma-*.json` and `mag-*.json`, which now return HTTP 404 (verified).
- **Shape (verified):** wind objects: `time_tag`, `active` (boolean), `source` (seen: `"ACE"`, `"IMAP"`, `"SOLAR1"`), `proton_speed`, `proton_temperature`, `proton_density`, `proton_v*_gse`, `proton_v*_gsm` (often `null`), `alpha_*`, … Mag objects: `time_tag`, `active`, `source`, `bt`, `bx_gse`, `by_gse`, `bz_gse`, `theta_gse`, `phi_gse`, `bx_gsm`, `by_gsm`, `bz_gsm`, `theta_gsm`, `phi_gsm`, quality flags. The files are newest first and interleave multiple sources.
- **Field mapping from the old products (per SCN 26-21):** `density` → `proton_density`, `speed` → `proton_speed`, `temperature` → `proton_temperature`, `lon_gsm` → `phi_gsm`, `lat_gsm` → `theta_gsm`.
- **Reduction (in cache):** keep only `active === true`, last 24 hours, downsampled to 5-minute means, with fields `t`, `speed`, `density`, `bt`, `bz_gsm`, `source`. Target under 40 KB. A 5-minute bucket with no active sample is a gap (`null`), never interpolated.
- **Cache:** revalidate 300 s; tags `swpc-rtsw-wind`, `swpc-rtsw-mag`. A raw file over 2 MB must never reach the cache.
- **Docs:** [SCN 26-21](https://www.weather.gov/media/notification/pdf_2026/scn26-21_Data_Format_Changes_Impacting_SWPC_Products.pdf) · [SWPC JSON directory](https://services.swpc.noaa.gov/json/)

## 5. OVATION aurora forecast (shared with Earth and Sky)

- **Endpoint:** `GET {SWPC}/json/ovation_aurora_latest.json`
- **Shape (verified):** object: `"Observation Time"` (ISO Z), `"Forecast Time"` (ISO Z), `"Data Format"` (`"[Longitude, Latitude, Aurora]"`), `"type"` (`"MultiPoint"`), `"coordinates"` (65,160 triples `[lon 0–359, lat −90–90, aurora 0–100]`). Maximum seen: 21. The keys contain spaces.
- **Reduction (in cache):** drop cells with `aurora < 3`; convert longitude to −180–180; return `{ observedAt, forecastAt, cells: [lon, lat, value][] }`. Target under 150 KB (typically far less).
- **Sharing:** expose the reduced grid through one adapter (`lib/server/sources/swpc.ts → getOvationGrid()`). The Earth globe layer and the Sky console's Route Handler read the same cached value and tag.
- **Image fallback:** `GET {SWPC}/images/animations/ovation/north/latest.jpg` (verified 200, 116 KB). The south image uses the same path with `south`; verify it before shipping.
- **Cache:** revalidate 300 s; tag `swpc-ovation`. Raw size 919 KB.
- **States:** `ready` when at least one cell has `aurora ≥ 3`; `empty` when the grid is valid but every cell is below 3; `error` for request, HTTP, parse, or schema failure (missing keys, wrong triple length, out-of-range values).

## 6. SWPC alerts, watches, and warnings

- **Endpoint:** `GET {SWPC}/products/alerts.json`
- **Shape (verified):** array (36 seen) of `product_id`, `issue_datetime` (`"2026-12-18 14:57:31.720"`, a space separator, UTC), `message` (multi-line text containing `Space Weather Message Code: WATA20`, `Serial Number:`, `Issue Time:` …).
- **Codes seen:** `ALTEF3`, `WATA20`, `WARK04`, `ALTK04`, `ALTTP2`, `ALTTP4`, `ALTK05`, `WARK05`. Derive the type from the prefix: `WAT` watch, `WAR` warning, `ALT` alert, `SUM` summary.
- **Use:** show the code, type, issue time, and the first line that starts with `WATCH:`, `WARNING:`, `ALERT:`, `SUMMARY:`, or `CANCEL`. Show the full message verbatim in the expanded view.
- **Overview alert strip:** include watches and warnings issued in the last 24 hours with G, S, or R level ≥ 1 in their headline.
- **Cache:** revalidate 300 s; tag `swpc-alerts`.

## 7. Solar cycle and regions

- **Endpoints:** `GET {SWPC}/json/solar-cycle/observed-solar-cycle-indices.json` (513 KB), `GET {SWPC}/json/solar-cycle/predicted-solar-cycle.json`, `GET {SWPC}/json/solar_regions.json`
- **Shapes (verified):** observed: `"time-tag"` (`"2026-11"`, a hyphen in the key), `ssn`, `smoothed_ssn`, `observed_swpc_ssn`, `smoothed_swpc_ssn`, `"f10.7"`, `"smoothed_f10.7"`; `-1.0` means missing. Predicted (55 months, 2026-06 to 2030-12): `"time-tag"`, `predicted_ssn`, `high_ssn`, `low_ssn`, `high25_ssn`, `low25_ssn`, `high75_ssn`, `low75_ssn`, plus matching `*_f10.7`. Regions (142 rows over about 30 days): `observed_date`, `region`, `latitude`, `longitude`, `location` (for example `"S01W66"`), `area`, `spot_class`, `mag_class`, `number_spots`, `c_xray_events`, `m_xray_events`, `x_xray_events`, `proton_events`, `status`.
- **Reduction:** observed series from 2019-12 (the cycle 25 start) onward only; regions where `observed_date` equals the latest date in the file.
- **Cache:** revalidate 86,400 s for the cycle files and 3,600 s for regions; tags `swpc-cycle`, `swpc-regions`.

## 8. Solar imagery (browser-loaded)

| Tab | URL | Verified |
|---|---|---|
| AIA 193 Å | `{SDO}/latest_1024_0193.jpg` | 200, 138 KB |
| AIA 171 Å | `{SDO}/latest_1024_0171.jpg` | 200, 174 KB |
| HMI intensitygram | `{SDO}/latest_1024_HMIIC.jpg` | 200, 206 KB |
| LASCO C3 | `{SOHO}/c3/1024/latest.jpg` | 200, 812 KB |

- No CORS headers, which doesn't matter for `<img>`. If `next/image` is used, add `sdo.gsfc.nasa.gov` and `soho.nascom.nasa.gov` to `images.remotePatterns`; otherwise use `unoptimized`. The browser loads these directly, so they don't count against our cache.
- Cache-bust at most every 15 minutes (`?t=<floor(now/900s)>`) so the image updates without hammering the server.
- There is no machine-readable capture time. Never fabricate one.
- **Docs:** [SDO data](https://sdo.gsfc.nasa.gov/data/) · [SOHO real-time](https://soho.nascom.nasa.gov/data/realtime-images.html)

## 9. NASA DONKI (CCMC)

The host and parameters match the root `CONTRACT.md` (CCMC migration, 60-day maximum window).

- **CME:** `GET {DONKI}/get/CME?startDate={YYYY-MM-DD}&endDate={YYYY-MM-DD}`. Verified for 30 days: 99 records, 319 KB. Fields: `activityID`, `catalog`, `startTime`, `instruments`, `sourceLocation`, `activeRegionNum`, `note`, `cmeAnalyses[]`, `linkedEvents`, `link`, `submissionTime`. Analysis fields: `isMostAccurate`, `time21_5`, `latitude`, `longitude`, `halfAngle`, `speed`, `type`, `measurementTechnique`, `note`, `link`, `enlilList`.
  - **Reduction:** keep one analysis per CME (`isMostAccurate === true`, else the latest `submissionTime`). Drop `enlilList` until verified (below).
  - **Not verified:** `enlilList[]` contents (shock arrival times, Earth impact flags). Before showing arrival predictions, fetch a CME with Earth impact, document its fields here, and label them "Model prediction (WSA-Enlil)".
- **FLR:** `GET {DONKI}/get/FLR?...`. Verified for 30 days: 11 records. Fields: `flrID`, `catalog`, `instruments`, `beginTime` (`"2026-11-26T04:58Z"`), `peakTime`, `endTime`, `classType` (`"B6.4"`), `sourceLocation` (`"S12E90"`), `activeRegionNum`, `note`, `link`, `linkedEvents`.
- **GST:** unchanged from the root contract (Storm history panel).
- **Notifications (optional):** `GET {DONKI}/get/notifications?startDate=…&endDate=…&type=all`. Verified: `messageType` (for example `"RBE"`), `messageID`, `messageURL`, `messageIssueTime`, `linkedEvents`, `messageBody`.
- **Cache:** revalidate 900 s; tags `donki-cme`, `donki-flr`, `donki-gst` (existing).
- **Docs:** [DONKI API (CCMC Swagger)](https://ccmc.gsfc.nasa.gov/DONKI-API/swagger-ui/index.html)

## Panel states

| Panel | `ready` | `empty` | `error` and special cases |
|---|---|---|---|
| `sun-now` | Scales and Kp parsed | — (an empty array is `schema`) | Scales and Kp fail independently. One failure shows an inline error for that part while the other renders. Both failing gives a panel `error` naming both causes. Kp older than 15 min is `ready` with stale styling. |
| `sun-imagery` | Image loaded | — | Image load failure: the `image-unavailable` state with a retry link. Not a server error kind. |
| `sun-xray` | Flux series parsed | No C+ flares in 7 days → the chart plus "No C-class or stronger flares" (still `ready`, because the flux exists) | A flux failure is a panel error; a flare-list failure is an inline error with the chart kept |
| `sun-wind` | Reduced series has ≥ 1 active sample in 24 h | — | No active sample in 24 h → `schema` error "No active solar wind source in the last 24 hours". Latest sample older than 15 min → stale styling. |
| `sun-aurora` | Grid has a cell ≥ 3 | Valid grid, all cells < 3 | Grid error with the image available → image fallback plus an inline error; both failing → panel error |
| `sun-cme` | ≥ 1 CME | Valid empty array | request, http, parse, schema |
| `sun-alerts` | ≥ 1 message in 7 days | No messages in 7 days | request, http, parse, schema |
| `sun-cycle` | Observed and predicted parsed | — | Regions failing alone → inline error |
| `donki` (Storm history) | As root contract | As root contract | As root contract |

## Browser-verifiable acceptance criteria

### AC-SUN-01: The current Kp comes from SWPC, not storm records

**Given** the 1-minute Kp product returns a latest `estimated_kp` of 1.67 observed 4 minutes ago and DONKI GST returns an empty array:
- The gauge shows `1.67` and `Quiet` with no stale styling.
- The Storm history panel shows "No geomagnetic storms in the last 30 days."
- No text on the console says "No data".

### AC-SUN-02: A stale Kp is labeled, not hidden

**Given** the latest 1-minute sample is 40 minutes old:
- The gauge is muted, the hourglass appears, and the label reads "Last estimate {time} UTC".

### AC-SUN-03: A partial failure stays partial

**Given** `noaa-scales.json` returns HTTP 503 and the Kp products succeed:
- The scale chips are replaced by an inline error "NOAA SWPC scales returned HTTP 503." with Retry.
- The Kp gauge and forecast strip render normally.

### AC-SUN-04: The old solar-wind format is rejected

**Given** `rtsw_wind_1m.json` returns quoted numbers (`"proton_speed":"395.2"`):
- `sun-wind` shows a `schema` error, not a chart of zeros or `NaN`.

### AC-SUN-05: Quiet aurora is empty, not an error

**Given** the OVATION grid is valid and every cell is below 3:
- `sun-aurora` shows "Aurora activity is low right now." with `data-state="empty"`, and the globe still renders.

### AC-SUN-06: Unknown flare times don't break the list

**Given** `xray-flares-latest.json` has `"max_ratio_time": "Unk"`:
- The latest flare renders with its class and times, and the ratio time is omitted.

### AC-SUN-07: Bands match NOAA's G-scale

**Given** the latest 1-minute `estimated_kp` is each of the values below, the gauge shows:

| `estimated_kp` | `data-band` | Visible label |
|---|---|---|
| 3.33 | `quiet` | Quiet |
| 3.67 | `active` | Active |
| 4.33 | `active` | Active |
| 4.67 | `storm` | Storm · G1 minor |
| 5.33 | `storm` | Storm · G1 minor |
| 6.00 | `storm` | Storm · G2 moderate |
| 8.67 | `storm` | Storm · G4 severe |
| 9.00 | `storm` | Storm · G5 extreme |

### AC-SUN-08: An estimate above NOAA's official level is labeled

**Given** `estimated_kp` 5.33 and `noaa-scales.json` key `"0"` with G `Scale "0"`:
- The gauge shows "Storm · G1 minor (estimated)" and the G chip shows "G0 none". No alert strip item appears on the Overview (see `overview/CONTRACT.md` AC-OVR-03).
