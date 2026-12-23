# Earth Console — Data Source Contract

Active contract for `/consoles/earth` and its Overview tile. The [root contract](../CONTRACT.md#4-nasa-eonet-earth-events) defines the EONET response.

## Shared rules for this console

- All sources are keyless. JSON and CSV are fetched server-side. GIBS tiles load in the browser through MapLibre (CORS `*`, no credential, re-verified 2026-12-20), as the shipped maps already do. The Earth globe stays on MapLibre: globe.gl is used only for the Orbit console's 3D field (decision 2026-12-20), because the Earth layers are surface rasters and GeoJSON, which MapLibre handles natively.
- The Earth console never uses the viewer's location.
- **Test overrides:** `USGS_FEED_BASE_URL` (default `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary`), `GDACS_API_URL` (default `https://www.gdacs.org/gdacsapi/api`), `NHC_STORMS_URL` (default `https://www.nhc.noaa.gov/CurrentStorms.json`), `GIBS_WMTS_BASE_URL` (default `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best`), `GML_CO2_DAILY_URL`, `GISTEMP_URL`, `NSIDC_SEAICE_BASE_URL`, `EPIC_API_URL` (default `https://epic.gsfc.nasa.gov/api`), `EPIC_ARCHIVE_URL` (default `https://epic.gsfc.nasa.gov/archive`), existing `EONET_API_URL`.

## 1. USGS earthquake feeds (GeoJSON)

- **Endpoints:** `GET {USGS}/4.5_day.geojson` (default), `{USGS}/4.5_week.geojson`, `{USGS}/significant_month.geojson`.
- **Shape (verified):** `FeatureCollection` with `metadata` { `generated` (ms), `url`, `title`, `status` (200), `api` (`"2.8.2"`), `count` }, `features[]` with `geometry` { `type: "Point"`, `coordinates: [lon, lat, depth_km]` } and `properties` { `mag`, `place`, `time` (ms), `updated` (ms), `tz`, `url`, `detail`, `felt`, `cdi`, `mmi`, `alert` (`null` or `"green"`, `"yellow"`, `"orange"`, `"red"`), `status`, `tsunami` (0 or 1), `sig`, `net`, `code`, `ids`, `sources`, `types`, `nst`, `dmin`, `rms`, `gap`, `magType`, `type`, `title` }.
- **Verified 2026-12-20:** past day M4.5+ `count: 16` (for example `M 4.6 - 264 km W of Tual, Indonesia`, depth 73.315 km). Significant month `count: 26` (including M 7.1 East of Hokkaido with `tsunami: 1`, alert yellow).
- **Notes:** filter `properties.type === "earthquake"` (feeds can include other seismic types). `metadata.count` must equal `features.length`, else `schema`. `tsunami: 1` means "a tsunami message may exist", not that a tsunami occurred. Link to official warnings.
- **Cadence:** "Updated every minute" (USGS docs). **Cache:** revalidate 300 s; tags `usgs-4.5-day`, `usgs-4.5-week`, `usgs-significant-month`.
- **Docs:** [USGS GeoJSON summary format](https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php)

## 2. GDACS (Global Disaster Alert and Coordination System)

- **Endpoint:** `GET {GDACS}/Events/geteventlist/SEARCH?eventlist=EQ,TC,FL,VO,DR,WF&alertlevel=Orange;Red`
- **Verified behavior:** the `MAP` endpoint without an event type returns HTTP 400 `{"message":"Eventtype is required."}`. The `SEARCH` call above returned HTTP 200 with a `FeatureCollection` of 77 features dated 2022-09-21 to 2026-12-19 (the default window is long).
- **Feature properties (verified):** `eventtype` (`EQ`, `TC`, `FL`, `VO`, `DR`, `WF`), `eventid`, `episodeid`, `eventname`, `glide`, `name`, `description`, `htmldescription`, `icon`, `iconoverall`, `url` { `geometry`, `report`, `details` }, `alertlevel` (`"Green"`, `"Orange"`, `"Red"`), `alertscore`, `episodealertlevel`, `episodealertscore`, `istemporary`, `iscurrent` (**the string** `"true"` or `"false"`), `country`, `fromdate`, `todate` (ISO without a zone), `datemodified`, `iso3`, `source`, `sourceid`, `polygonlabel`, `Class`, `affectedcountries` (array, may be empty), `severitydata` { `severity`, `severitytext`, `severityunit` }. Geometry: `Point` with `bbox`.
- **Current events seen (2026-12-20):** `EQ` "Earthquake in Turkey", Orange, M5.8; `DR` drought across Southeast Asia, Orange, ongoing since 2026-03-21.
- **Filtering:** keep features with `iscurrent === "true"` and an Orange or Red alert in the `select` step. The request uses the default date window to retain long-running events such as droughts.
- **Reduction (in cache):** current events only, with the event ID, type, name, alert, position, severity, dates, and report link. The cache limit is 30 KB.
- **Cache:** revalidate 900 s; tag `gdacs-current`.
- **Attribution:** "Disaster alerts: GDACS (European Commission, UN)". Link each event's `url.report`.
- **Docs:** [GDACS API quickstart](https://www.gdacs.org/Documents/2025/GDACS_API_quickstart_v2.pdf)

## 3. NOAA National Hurricane Center: active storms

- **Endpoint:** `GET {NHC_STORMS_URL}` (`https://www.nhc.noaa.gov/CurrentStorms.json`)
- **Verified 2026-12-20:** `{"activeStorms": []}`, a valid empty result.
- **Storm object (from NHC's sample file `productexamples/NHC_JSON_Sample.json`, verified):** `id` (`"al062023"`), `binNumber` (`"AT1"`), `name`, `classification` (for example `"TD"`, `"TS"`, `"HU"`), `intensity` (string, knots), `pressure` (string, mb), `latitude` (`"17.1N"`), `longitude` (`"58.4W"`), `latitudeNumeric`, `longitudeNumeric`, `movementDir` (degrees true north), `movementSpeed` (mph), `lastUpdate` (ISO Z), and product objects `publicAdvisory`, `forecastAdvisory`, `windSpeedProbabilities`, `forecastDiscussion`, `forecastGraphics`, … each with `advNum`, `issuance`, `fileUpdateTime`, `url`.
- **Notes:** covers NHC basins only (Atlantic, Eastern and Central Pacific). Global coverage comes from GDACS `TC`. `intensity` and `pressure` are strings: parse them to integers, and a non-numeric value is a `schema` error for that storm only (drop it and count it).
- **Cache:** revalidate 900 s; tag `nhc-current-storms`.
- **Docs:** [NHC data in GIS/JSON formats](https://www.nhc.noaa.gov/gis/) · [Sample JSON](https://www.nhc.noaa.gov/productexamples/NHC_JSON_Sample.json) · [JSON field reference](https://www.nhc.noaa.gov/productexamples/NHC_Tropical_Cyclone_Status_JSON_File_Reference.pdf)

## 4. NASA GIBS imagery (browser-loaded tiles)

Tile template (verified from GetCapabilities, epsg3857/best):
`{GIBS}/{Layer}/default/{Time}/{TileMatrixSet}/{z}/{y}/{x}.{ext}`

| Layer | TileMatrixSet | Format | Default time on 2026-12-20 | Status |
|---|---|---|---|---|
| `VIIRS_NOAA20_CorrectedReflectance_TrueColor` | `GoogleMapsCompatible_Level9` | `jpeg` (`.jpg` also served) | `2026-12-20` | Verified tile 200 |
| `VIIRS_Black_Marble` | `GoogleMapsCompatible_Level8` | `png` | `2016-01-01` (static composite) | Verified tile 200 |
| `BlueMarble_ShadedRelief_Bathymetry` | `GoogleMapsCompatible_Level8` | `jpeg` | No time dimension | In use today |
| `IMERG_Precipitation_Rate_30min` | `GoogleMapsCompatible_Level6` | `png` | `2026-12-20T00:30:00Z` | Verified tile 200 (`…/2026-12-20T00:30:00Z/GoogleMapsCompatible_Level6/2/1/1.png`, 8.9 KB) |
| `Reference_Labels` | `GoogleMapsCompatible_Level9` | `png` | No time dimension | Listed |
| `GHRSST_L4_MUR_Sea_Surface_Temperature_Anomalies` | `GoogleMapsCompatible_Level7` | `png` | `2026-12-18` | Listed (optional layer) |

**Do not use** (stale on 2026-12-20): `VIIRS_SNPP_*` (default 2026-11-02), `MODIS_Terra_CorrectedReflectance_TrueColor` (default 2026-12-02), `AMSRU2_Sea_Ice_Concentration_12km` (default 2025-09-01).

**Unverified:** `VIIRS_NOAA21_Thermal_Anomalies_375m_All` (fire detections, Mapbox vector tiles, `.mvt`) is listed with default `2026-12-20`, but every tile requested at zooms 0–8 returned HTTP 404. Don't ship it until a working request pattern is confirmed in GIBS documentation.

- **Choosing the date:** read each layer's `<Default>` from GetCapabilities on the server once a day (tag `gibs-layer-dates`, timeout 20 s). Reduce the 6.5 MB document to the supported layer defaults before caching, with a 1 KB limit. Use Blue Marble when the true-color date is missing or more than three UTC calendar days old.
- **Attribution:** "Imagery: NASA GIBS" (existing) plus the instrument ("NOAA-20 VIIRS", "VIIRS Black Marble", "IMERG").
- **Docs:** [GIBS API docs](https://nasa-gibs.github.io/gibs-api-docs/access-basics/) · [GetCapabilities (EPSG:3857, best)](https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/wmts.cgi?SERVICE=WMTS&REQUEST=GetCapabilities)

## 5. Day/night terminator (computed)

- Computed every 60 s from the shared solar position calculation. The day/night line marks the great circle 90° from the subsolar point.
- A MapLibre tile protocol applies solar altitude to each Black Marble tile’s alpha channel. Lights are transparent on the dayside and blend in across a 6° twilight band. The globe still uses a standard raster layer, and tile masking and the line update together once a minute. The browser test verifies the alpha mask and the subsequent update.
- The solar position is computed locally. Label it "Computed".

## 6. NOAA GML Mauna Loa CO₂ (daily)

- **Endpoint:** `GET https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_daily_mlo.csv`
- **Format (verified):** CSV with `#` comment lines (usage policy, contact, file creation time, preliminary-data note, a note that Mauna Loa measurements were suspended from Nov 29, 2022 and resumed in July 2023). Data rows: `year,month,day,decimal_date,co2_ppm` (for example `2026,12,18,2026.9616,431.32`). No header row besides the comments.
- **Reduction (in cache):** the last 400 days of `{date, ppm}`. Size 434 KB raw to about 10 KB.
- **Notes:** gaps are normal (the station's measurement days). "Vs a year ago" uses the nearest value within ±3 days of the same date last year, or omits the comparison.
- **Cache:** revalidate 43,200 s; tag `gml-co2-daily`.
- **Citation (required by the file's usage note):** "Data: NOAA Global Monitoring Laboratory (Mauna Loa Observatory)". Link `gml.noaa.gov/ccgg/trends/`.
- **Docs:** [GML trends data](https://gml.noaa.gov/ccgg/trends/data.html)

## 7. NASA GISS GISTEMP v4 (monthly global temperature)

- **Endpoint:** `GET https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv`
- **Format (verified):** line 1 is the title `Land-Ocean: Global Means`; line 2 is the header `Year,Jan,…,Dec,J-D,D-N,DJF,MAM,JJA,SON`; rows hold anomalies in °C with `***` for missing values (for example the 2026 row ends `1.72,***,***,…`: November 1.72, December missing).
- **Baseline:** 1951–1980 (GISTEMP convention); state it in the UI.
- **Reduction:** the last 36 monthly values. **Cache:** revalidate 86,400 s; tag `gistemp-monthly`.
- **Docs:** [GISTEMP](https://data.giss.nasa.gov/gistemp/)

## 8. NSIDC Sea Ice Index v4 (daily extent)

- **Files (verified, 2026-12-20):** `GET https://noaadata.apps.nsidc.org/NOAA/G02135/north/daily/data/N_seaice_extent_daily_v4.0.csv` (1,924,115 bytes on the second check; it grows daily) and `…/north/daily/data/N_seaice_extent_climatology_1981-2010_v4.0.csv` (34,520 bytes). The v3.0 path now returns 404.
- **Daily file layout (verified 2026-12-20):** two header rows, then data.
  - Row 1: `Year, Month, Day,     Extent,    Missing, Source Data`
  - Row 2 (units): `YYYY,    MM,  DD, 10^6 sq km, 10^6 sq km, Source data product web sites: …`
  - Data: `2026,    12,  19,     11.512,      0.000, ['/disks/…/NSIDC-0803_SEAICE_AMSR2_N_20261219_v2.0.nc']`
  - Fields are space-padded: trim every field. `Source Data` is sometimes a quoted field containing commas (`"['…', '…']"`), so split with a CSV-aware parser (quoted fields), not `split(",")`. Use only the first five columns. Extent and Missing are millions of km². Early years have gaps (every other day in 1978).
- **Climatology layout (verified):** row 1 `std Years = 1981-2010`; row 2 header `DOY,   Average Extent,   Std Deviation,      10th,      25th,      50th,      75th,      90th`; then 366 rows keyed by day of year (`001`…). The **median is the `50th` column**. Example: DOY 351 → median 12.944.
- **Antarctic:** the `…/south/daily/data/S_seaice_extent_daily_v4.0.csv` and `…/south/daily/data/S_seaice_extent_climatology_1981-2010_v4.0.csv` files share the verified daily and climatology column layouts. Both hemispheres use the same parsers.
- **Reduction (in cache):** the last 400 days and the median climatology by day of year, joined at the latest observation date. The raw daily file is near the 2 MB cap, so never cache it raw.
- **Cache:** revalidate 43,200 s; tags `nsidc-north-daily`, `nsidc-north-climatology`, `nsidc-south-daily`, and `nsidc-south-climatology`.
- **Docs:** [NSIDC Sea Ice Index](https://nsidc.org/data/g02135)

## 9. NASA EPIC (DSCOVR)

- **Endpoint:** `GET {EPIC_API}/natural` (latest date). Also `natural/date/{YYYY-MM-DD}` and `natural/available` (documented).
- **Shape (verified):** array (11 entries for 2026-12-17) of `identifier` (`"20261217000831"`), `caption`, `image` (`"epic_1b_20261217000831"`), `version`, `centroid_coordinates` { `lat`, `lon` }, `dscovr_j2000_position`, `lunar_j2000_position`, `sun_j2000_position`, `attitude_quaternions`, `date` (`"2026-12-17 00:03:42"`, UTC), `coords`.
- **Image URL (verified 200, 258 KB):** `{EPIC_ARCHIVE}/natural/{YYYY}/{MM}/{DD}/jpg/{image}.jpg`. `png` and `thumbs` variants exist per the docs; use `jpg` for display.
- **Notes:** The keyless `epic.gsfc.nasa.gov` host serves the full-disk images. EONET supplies the separate natural-events data.
- **Cache:** revalidate 3,600 s; tag `epic-natural`.
- **Docs:** [EPIC API](https://epic.gsfc.nasa.gov/about/api)

## 10. Overview tile

The headline uses the open-event count from EONET. The tile uses EONET's retrieval timestamp and becomes stale after 15 minutes. Secondary lines use the largest quake from the USGS daily feed, current Orange and Red GDACS counts, and the latest GML CO₂ measurement with its observation date. Each value comes from the same cached adapter the Earth console uses.

## 11. NASA EONET

Unchanged from the root `CONTRACT.md` §4. The globe layer reuses the same cached response (tag `eonet-open-events`). No second request.

## Panel states

| Panel | `ready` | `empty` | `error` and special cases |
|---|---|---|---|
| `earth-now` | Base imagery renders | — | Each overlay fails independently: its toggle shows the error cause and the rest render. True-color date stale → Blue Marble with a notice. Tile load failures are not panel errors. |
| `earth-quakes` | ≥ 1 earthquake | Valid feed, zero events | request, http, parse, schema (including a count mismatch) |
| `earth-disasters` | ≥ 1 current Orange or Red | Valid response, none current | request, http, parse, schema; HTTP 400 is `http` with the provider message |
| `earth-storms` | ≥ 1 storm from NHC or GDACS TC | Both valid and empty | NHC and GDACS fail independently (inline error per source) |
| `earth-vitals` | Each tile independently | Valid feed with no published observations | Per-tile error. A tile whose latest value is older than 45 days (CO₂, sea ice) or 75 days (GISTEMP) shows stale styling. |
| `earth-epic` | ≥ 1 image | Valid empty list | request, http, parse, schema; image load failure shows the frame placeholder |
| `eonet` | Root contract | Root contract | Root contract |

## Browser-verifiable acceptance criteria

### AC-EAR-01: An empty NHC list is empty, not an error

**Given** NHC returns `{"activeStorms": []}` and GDACS has no current TC:
- `earth-storms` shows "No active tropical cyclones in NHC basins." with `data-state="empty"`.

### AC-EAR-02: A GDACS string boolean is honored

**Given** GDACS returns two features, one with `"iscurrent": "true"` and one with `"iscurrent": "false"`:
- Only the first appears in `earth-disasters`.

### AC-EAR-03: Stale satellite imagery falls back

**Given** GetCapabilities reports the true-color layer's default date as 5 days ago:
- The globe shows Blue Marble with "Today's imagery unavailable: showing Blue Marble", and the layer toggle shows the stale date.

### AC-EAR-04: A failed overlay doesn't blank the globe

**Given** the USGS feed returns HTTP 500:
- The Earthquakes toggle shows "USGS returned HTTP 500." with Retry; the base imagery and EONET layer still render; `earth-quakes` shows the error state.

### AC-EAR-05: Vital signs show date and baseline

**Given** valid GISTEMP data:
- The temperature tile shows the value with a sign and °C, the month, and the text "vs 1951–1980 average".

### AC-EAR-06: A tsunami flag is worded carefully

**Given** a quake with `tsunami: 1`:
- Its row shows "Tsunami flag: see official warnings" with a link, and never "Tsunami occurred".
