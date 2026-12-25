# Data Source Contract

This contract covers the read-only Overview and the original panels. Linked console contracts cover specialized sources and derived data.

The Overview uses APOD, JPL CAD, WhereTheISS.at, and shared data for the Sun, Orbit, Earth, Launches & Crew, Deep Space, Near-Earth, and Sky tiles, Spotlight teaser, Now rows, agency alert strip, cross-console timeline, and Wall mode (`/wall`), documented in the [Overview and Wall mode contract](contracts/overview.md). The [Sun data contract](contracts/sun.md) covers NOAA SWPC, NASA DONKI, SDO, and SOHO. The [Orbit data contract](contracts/orbit.md) covers CelesTrak GP, SOCRATES, and SATCAT. The [Earth data contract](contracts/earth.md) covers the globe imagery, hazards, vital signs, and EPIC photography. The [Launches & Crew data contract](contracts/launches-crew.md) covers Launch Library 2 schedules, outcomes, active stations, crew roster, and spaceflight events. The [Deep Space data contract](contracts/deep-space.md) covers NASA DSN Now, JPL Horizons distances, the curated Observatory Spotlight, Mars raw rover feeds, and the NASA Exoplanet Archive. The [Near-Earth data contract](contracts/near-earth.md) covers JPL Solar System Dynamics Close Approach Data (CAD), Sentry, Scout, Fireballs, and the Small-Body Database (SBDB). The [Sky data & computation contract](contracts/sky.md) covers browser-only astronomy and pass predictions, the location-free `/api/sun/ovation` route, the IMO 2027 meteor shower list, and the Natural Earth bundled city picker.

## Privacy contract (Sky console — binding)

- The viewer's coordinates exist only in browser memory (and in `localStorage` under `spacejunk.sky.location`, only when `"Remember on this device"` is checked; `"Forget"` deletes it).
- No request made by any page includes coordinates in its path, query, headers, or body — including requests to Space Junk's own server, Route Handlers, map tiles, and images.
- Coordinates never appear in the URL, `document.title`, logs, error messages, or error-reporting payloads.
- Browser geolocation is requested only from the explicit `"Use my location"` click handler (`enableHighAccuracy: false`, `timeout: 10000`, `maximumAge: 600000`), never on page load.
- Displayed and computed coordinates are rounded to 2 decimal places, and `tests/e2e/sky-privacy.spec.ts` enforces zero coordinate leakage over a 60-second refresh cycle on both `/consoles/sky` and `/`.

## Shared request and state rules

- Fetch upstream data in Server Components (or public ISR Route Handlers where specified) through Next.js `fetch` caching. Do not call structured upstream APIs from client code or store user data.
- The application uses zero credentials. Every upstream endpoint is public and keyless; deduplicate and cache requests through `lib/server/fetch-source.ts` according to the provider intervals and retry rules in `lib/server/politeness.ts`.
- Preserve the panel contract: `ready` means usable data; `empty` means a valid response has no displayable data; `error` means request, parsing, or upstream failure. Rate limiting (HTTP 429) remains a distinct error cause and must not be rendered as empty data.
- Record the provider request time and any `Retry-After` metadata server-side when needed to render a reset time.

## Expanded panel views

- Panels opt in with an expanded route and `PanelFrame`'s `expandedHref`. The title becomes a keyboard-accessible link. The shared `/panels` layout provides the full-page shell and Back to dashboard (or parent console) action, preserving query parameters in both directions.
- Keep the same server-side data source, fetch cache, and `ready`, `empty`, and specific `error` outcomes in both views. Expanded content must have a page heading, preserve media alternatives and Retry, and allow the full explanation to flow in the document without a clipped or internally scrolling text region.
- APOD opts in at `/panels/apod`, reusing its panel renderer with `view="expanded"`. Show the complete image with `object-fit: contain`, a larger media area, the full explanation, the article link, and the same date navigation and boundaries. Preserve `?apod=YYYY-MM-DD` through expansion, refresh, and returning to the dashboard.

## 1. APOD

- **Endpoint:** `GET https://science.nasa.gov/wp-json/wp/v2/apod-basic`; use the list endpoint for the latest item or `per_page=1&date_from={YYMMDD}&date_to={YYMMDD}` for a single date. Keyless.
- **Render fields:** `date`, `title`, `media_type`, `explanation`, `hdurl` when available, and `permalink` or `url` as the article link. `url` and `permalink` identify the article; `hdurl` is the featured image URL. Use `media_type` to distinguish images from video/iframe entries.
- **Limit:** The APOD Basic guide publishes no request-rate limit.
- **Documentation:** [NASA APOD overview](https://www.nasa.gov/get-involved/astronomy-picture-of-the-day-apod/) · [APOD archive](https://apod.nasa.gov/apod/astropix.html)

### APOD date navigation

- Keep the selected calendar date in `?apod=YYYY-MM-DD`. With no selection, show the latest published item. Left and right chevrons move exactly one calendar day, using UTC date arithmetic across month/year boundaries and leap days.
- Bound navigation to `1995-06-16` through the current UTC date. NASA identifies June 16, 1995 as the first APOD. The header clock continues to use the viewer's local time. [NASA APOD overview](https://www.nasa.gov/get-involved/astronomy-picture-of-the-day-apod/)
- At the earliest date, disable Previous day and show muted `Start of archive` text. At the current date, disable Next day and show muted `Today · UTC` text. Keep the available article visible. These boundaries are navigation metadata alongside the existing `ready`, `empty`, and `error` states.
- Clamp valid dates outside the archive range to the nearest boundary before fetching. Ignore malformed date selections and use the latest item. Disabled boundary controls issue no request.
- For a selected date, fetch the list endpoint with `per_page=1`, `date_from={YYMMDD}`, and `date_to={YYMMDD}`. Cache each URL through Next.js fetch caching. A valid empty array for a date inside the archive remains `empty`; do not infer an archive boundary from a missing entry.
- Keep request, HTTP, rate-limit, JSON parsing, and schema failures distinct. A returned article with a different date from the requested date is a schema failure. Keep date navigation and Retry available as appropriate while displaying an empty or error result.

## 2. Close Approach Data (JPL CAD) — panel `neows` (Close approaches)

- **Endpoint:** `GET {JPL_SSD}/cad.api?dist-max=10LD&date-min=now&date-max=%2B60&diameter=true&fullname=true&sort=date` (default `{JPL_SSD}` is `https://ssd-api.jpl.nasa.gov`, overridable via server-only `JPL_SSD_BASE_URL`). Keyless.
- **PHA flags:** `GET {JPL_SSD}/cad.api?dist-max=10LD&date-min=now&date-max=%2B60&pha=true`. A row is flagged `PHA` when its `des` appears in this response. Failure of this call alone hides the flags with a `"PHA flags unavailable"` footer note; it never fails the panel.
- **Signature:** `{"version": "1.5", "source": "NASA/JPL SBDB Close Approach Data API"}`. Log a warning on version mismatch and continue only if all required column names exist in `fields`.
- **Fields (read by name from `fields`, never by fixed index):** `des`, `orbit_id`, `jd` (TDB Julian date), `cd` (`"2026-Dec-27 10:02"`, **TDB**), `dist` (au, nominal), `dist_min`, `dist_max` (au, 3-sigma), `v_rel` (km/s), `v_inf` (km/s), `t_sigma_f` (time uncertainty), `h` (absolute magnitude), `diameter` (km or `null`), `diameter_sigma`, `fullname` (left-padded with spaces; trim it). Drop rows with non-numeric strings in required numeric columns; > 10% dropped is a `schema` error.
- **Empty result:** `{"signature":{…},"count":0}` with **no `fields` and no `data`**. Treat `count === 0` as a valid `empty`; require `fields` and `data` only when `count > 0`.
- **Conversions:** `km = au × 149,597,870.7`; `LD = km / 384,400`. TDB → UTC: subtract `69.184 s` and display `"≈UTC"` with tooltip `"JPL reports TDB, about 69 seconds ahead of UTC."` When `diameter` is `null`, compute `D_km = 1329 / √p × 10^(−H/5)` for albedo `p = 0.25` to `0.05` and label `"est."`.
- **Cache:** revalidate `3,600 s`; tags `jpl-cad-60d`, `jpl-cad-pha-60d` (Apophis 2029 query uses `86,400 s` and `jpl-cad-apophis`). HTTP 503 surfaces `"JPL SSD service temporarily unavailable (HTTP 503)."`; HTTP 429 surfaces `rate_limit` (`"JPL rate limit reached"`).
- **Documentation:** [JPL CAD API](https://ssd-api.jpl.nasa.gov/doc/cad.html) · [Near-Earth data contract](contracts/near-earth.md)

## 3. DONKI

- **Endpoint:** `GET https://ccmc.gsfc.nasa.gov/DONKI-API/get/{CME|FLR|GST}?startDate={YYYY-MM-DD}&endDate={YYYY-MM-DD}`. CCMC says endpoint response formats and input parameters were retained during the September 2026 migration from the old host. Keyless.
- **Date parameters:** CME, FLR, and GST queries support a maximum 60-day window. Supply both dates for all three; the CME reference marks them required while also describing defaults, and the FLR and GST references describe defaults without marking them required. [Sources: CME](https://ccmc.gsfc.nasa.gov/DONKI-API/swagger-ui/index.html#/DONKI%20API/getCMEs) · [FLR](https://ccmc.gsfc.nasa.gov/DONKI-API/swagger-ui/index.html#/DONKI%20API/getFLRs) · [GST](https://ccmc.gsfc.nasa.gov/DONKI-API/swagger-ui/index.html#/DONKI%20API/getGSTs)
- **Render fields:** The schema depends on event type. For CME, use `activityID`, `startTime`, `sourceLocation`, `cmeAnalyses[].type`, `cmeAnalyses[].speed`, `note`, and `link`. For solar flares, use `flrID`, `beginTime`, `peakTime`, `endTime`, `classType`, `sourceLocation`, `note`, and `link`. For geomagnetic storms, use `allKpIndex[].kpIndex` and `allKpIndex[].observedTime`. Storm history lists distinct observations by timestamp, latest first. [Sources: CME](https://ccmc.gsfc.nasa.gov/DONKI-API/swagger-ui/index.html#/DONKI%20API/getCMEs) · [FLR](https://ccmc.gsfc.nasa.gov/DONKI-API/swagger-ui/index.html#/DONKI%20API/getFLRs) · [GST schema](https://ccmc.gsfc.nasa.gov/DONKI-API/v3/api-docs)
- **Limit:** The CCMC DONKI API docs publish no request-rate limit. Keep DONKI behind server-side caching per `lib/server/politeness.ts`.
- **Documentation:** [CCMC migration announcement](https://ccmc.gsfc.nasa.gov/news/major-updates/) · [Current DONKI API reference](https://ccmc.gsfc.nasa.gov/DONKI-API/swagger-ui/index.html)

### Storm history

- Request GST for the latest 30 UTC dates. Cache for 300 seconds with tag `donki-gst`. Show the five most recent distinct observations in the Sun console and the full list in the expanded view.
- A successful empty list shows “No geomagnetic storms in the last 30 days.” A nonempty list without usable observations is a schema error. Request, HTTP, parse, and schema errors retain their specific messages and offer Retry.
- The current Kp gauge lives in Space Weather Now and uses [NOAA SWPC's one-minute estimate](contracts/sun.md#2a-1-minute-estimated-kp-gauge-value).

## 4. NASA EONET (Earth Events)

- **Endpoint:** `GET https://eonet.gsfc.nasa.gov/api/v3/events/geojson?status=open&days=30&limit=50`. Use the GeoJSON response directly as the MapLibre source and cache it server-side for five minutes.
- **Render fields:** Per feature, `properties.id`, `properties.title`, optional `properties.description`, `properties.link`, `properties.closed`, `properties.categories[].title`, `properties.sources[].id`/`url`, and optional `properties.magnitudeValue`/`magnitudeUnit`/`magnitudeDescription`; use top-level `geometry.type` and `geometry.coordinates` for the map. The live GeoJSON example uses `id` and `url` for embedded sources; the separate source catalog has a different shape. [Sources: GeoJSON example](https://eonet.gsfc.nasa.gov/api/v3/events/geojson?limit=5) · [EONET v3 documentation](https://eonet.gsfc.nasa.gov/docs/v3)
- **Geometry dates:** Use `properties.date` where available. For a LineString, `properties.geometryDates` contains dates corresponding to the coordinates. A `null` `closed` value means the event is open. [Source: EONET v3 documentation](https://eonet.gsfc.nasa.gov/docs/v3)
- **Markers and count:** Count each mappable open event once by `properties.id`. Use the latest dated Point or Polygon for an event when available and a LineString when it only has a track. Style the original features in MapLibre. Use the custom markers for `wildfires`, `severeStorms`, `volcanoes`, and `seaLakeIce`, with a neutral marker for other categories. In the expanded view, selecting a marker shows a dismissible panel with the selected event’s available details.
- **States:** Show the Earth Events patch and an empty-state message when a valid response has no mappable open events. Keep request, HTTP, parse, and schema errors distinct and offer Retry.
- **Limit:** EONET’s v3 docs define `limit` as the maximum number of events returned, not a request-rate limit. No request-rate limit is published in the EONET docs, and no API key is required.
- **Documentation:** [EONET v3 API documentation](https://eonet.gsfc.nasa.gov/docs/v3) · [EONET API overview](https://eonet.gsfc.nasa.gov/)

The Earth console uses this cached EONET response for its Earth Events panel, globe overlay, and Overview tile. DSCOVR full-disk photographs come from the separate keyless [NASA EPIC feed](contracts/earth.md#9-nasa-epic-dscovr).

## 5. WhereTheISS.at

- **Endpoint:** `GET https://api.wheretheiss.at/v1/satellites/25544` for the current ISS position.
- **Render fields:** `latitude`, `longitude`, `altitude`, `velocity`, `visibility`, `timestamp`, `units`, `footprint` (coverage diameter), `solar_lat`, and `solar_lon`. **Observed** reflects when the server retrieved the telemetry, including when serving a cached reading. Display ISS timestamps in the viewer’s local time zone.
- **Limit:** Roughly one request per second. The service says to monitor its `X-Rate-Limit` response headers. No authentication is required.
- **Failure signal:** By default, success is HTTP 2xx; failure is a non-2xx status plus a JSON object with `error` and `status`. With `suppress_response_codes=true`, the HTTP response is forced to 200, so a body `error` property is the failure signal.
- **Documentation:** [WhereTheISS.at developer documentation](https://wheretheiss.at/w/developer)
- **Predicted ground track:** the Orbit console labels its next 90 minutes of ISS positions “Predicted” and derives them in the browser from cached CelesTrak OMM elements for catalog number 25544. The existing recent trail still uses observed positions. The tracker retains its observed readout when orbital elements are unavailable.

## Browser-verifiable acceptance criteria

These criteria define visible UI states independently of implementation details. A browser check exercises the stated upstream response and verifies the listed text, marker appearance, and available action. Console-specific acceptance criteria live in each console contract under `contracts/`.

### AC-ISS-01 — Successful response with no current position

**Given** the position request succeeds but contains no usable current latitude/longitude:

- If a prior valid position exists, the map shows that last-known point dimmed, labels it `LAST KNOWN` with its timestamp, and shows `SIGNAL LOST` and `OUT OF TRACKING RANGE`. It must not present the point as live.
- If no prior valid position exists, show `NO POSITION` and `OUT OF TRACKING RANGE`, and render no ISS map entry/marker.
- When a later successful response contains valid coordinates, remove the stale/out-of-range labels and restore the normal live marker.

This is an application-level no-position state; WhereTheISS.at does not document `OUT OF TRACKING RANGE` as a provider diagnosis. Use `ready` with a visibly stale last-known point, or `empty` when there is no point to display.

### AC-ISS-02 — Failed position request

**Given** the ISS request fails outright (non-2xx response, network failure, or invalid response data):

- Show the `error` state with a specific visible error detail (HTTP status/provider error when available, otherwise the network/parsing cause) and a `Retry` action.
- Do not render the failure as `SIGNAL LOST`, `OUT OF TRACKING RANGE`, `NO POSITION`, or a valid empty result. A retry triggers a new request and replaces the error state with the resulting state.

### AC-NEO-01 — Close approaches works with no credential

**Given** the server starts with no credentials in the environment and JPL CAD returns rows within 10 LD:

- `[data-panel="neows"]` reaches `data-state="ready"` titled **Close approaches** with all returned rows.
- Upstream requests hit `/cad.api` only; no request path contains `api_key` or `/neo/rest/`.
- If CAD returns HTTP 429, show `JPL rate limit reached` with `Retry` (`data-error-kind="rate_limit"`), never the empty copy; if CAD returns `{"signature":{…},"count":0}`, show `data-state="empty"` (`No asteroids predicted within 10 lunar distances in the next 60 days.`). See [contracts/near-earth.md](contracts/near-earth.md) for `AC-NEO-01` through `AC-NEO-07`.
