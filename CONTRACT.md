# Data Source Contract

This contract covers the read-only Overview and the original panels. Linked console contracts cover specialized sources and derived data.

The Overview uses APOD, NeoWs, EONET, WhereTheISS.at, the shared NOAA space-weather feeds, and the Orbit summary. The [Orbit data contract](contracts/orbit.md) covers CelesTrak GP, SOCRATES, and SATCAT. The [Sun console data contract](contracts/sun.md) covers NOAA SWPC, NASA DONKI, SDO, and SOHO. **EONET replaces EPIC** as the Earth-events source. EPIC is recorded below for migration traceability, but is not an active panel contract.

## Shared request and state rules

- Fetch upstream data in server components through Next.js `fetch` caching. Do not call these sources from client code. Do not return a NASA credential to the browser or store user data.
- APOD and NeoWs share one server-side NASA credential configuration. The application budgets calls to APOD, NeoWs, and DONKI conservatively at 1,000 per rolling hour. Deduplicate/cache requests before they reach a provider; do not keep per-panel copies of the key.
- NASA documents a default limit of 1,000 requests per rolling hour per API key across `api.nasa.gov`; `DEMO_KEY` is limited to 30 requests/hour and 50/day per IP. NASA documents `X-RateLimit-Limit` and `X-RateLimit-Remaining` headers. These are provider limits for `api.nasa.gov` traffic. Current APOD and DONKI endpoints have moved to other hosts, and their current docs do not confirm that they consume this NASA key quota. The shared 1,000/hour budget for all three panels is therefore an application guardrail; do not describe it as a confirmed shared upstream quota.
- Use the server-side NASA credential only on an endpoint that documents/requires it. Never add it to a client request.
- Preserve the panel contract: `ready` means usable data; `empty` means a valid response has no displayable data; `error` means request, parsing, or upstream failure. Rate limiting remains a distinct error cause and must not be rendered as empty data.
- Record the provider request time and any rate-limit metadata server-side when needed to render a reset time. NASA’s public rate-limit docs describe a rolling hourly counter but do not document a reset-time header.

## Expanded panel views

- Panels opt in with an expanded route and `PanelFrame`'s `expandedHref`. The title becomes a keyboard-accessible link. The shared `/panels` layout provides the full-page shell and Back to dashboard action, preserving query parameters in both directions.
- Keep the same server-side data source, fetch cache, and `ready`, `empty`, and specific `error` outcomes in both views. Expanded content must have a page heading, preserve media alternatives and Retry, and allow the full explanation to flow in the document without a clipped or internally scrolling text region.
- APOD opts in at `/panels/apod`, reusing its panel renderer with `view="expanded"`. Show the complete image with `object-fit: contain`, a larger media area, the full explanation, the article link, and the same date navigation and boundaries. Preserve `?apod=YYYY-MM-DD` through expansion, refresh, and returning to the dashboard.

## 1. APOD

- **Endpoint:** `GET https://science.nasa.gov/wp-json/wp/v2/apod-basic`; use the list endpoint for the latest item or `/apod-basic/{YYMMDD}` for a single date. NASA announced that the legacy `https://api.nasa.gov/planetary/apod` endpoint would be archived on 2026-12-01; the announcement does not confirm its current availability. [Source: NASA Open APIs](https://api.nasa.gov/)
- **Render fields:** `date`, `title`, `media_type`, `explanation`, `hdurl` when available, and `permalink` or `url` as the article link. `url` and `permalink` identify the article; `hdurl` is the featured image URL. Use `media_type` to distinguish images from video/iframe entries.
- **Limit:** The current APOD Basic guide publishes no request-rate limit. Do not assume the `api.nasa.gov` key quota applies to this `science.nasa.gov` endpoint.
- **Documentation:** [NASA Open APIs — APOD](https://api.nasa.gov/#APOD) · [APOD Feed and API User Guide](https://api.nasa.gov/assets/files/apod/APOD-APIs-and-RSS-info.pdf)

### APOD date navigation

- Keep the selected calendar date in `?apod=YYYY-MM-DD`. With no selection, show the latest published item. Left and right chevrons move exactly one calendar day, using UTC date arithmetic across month/year boundaries and leap days.
- Bound navigation to `1995-06-16` through the current UTC date. NASA identifies June 16, 1995 as the first APOD. The header clock continues to use the viewer's local time. [NASA APOD overview](https://www.nasa.gov/get-involved/astronomy-picture-of-the-day-apod/)
- At the earliest date, disable Previous day and show muted `Start of archive` text. At the current date, disable Next day and show muted `Today · UTC` text. Keep the available article visible. These boundaries are navigation metadata alongside the existing `ready`, `empty`, and `error` states.
- Clamp valid dates outside the archive range to the nearest boundary before fetching. Ignore malformed date selections and use the latest item. Disabled boundary controls issue no request.
- For a selected date, fetch the list endpoint with `per_page=1`, `date_from={YYMMDD}`, and `date_to={YYMMDD}`. NASA documents these filters. Cache each URL through Next.js fetch caching. A valid empty array for a date inside the archive remains `empty`; do not infer an archive boundary from a missing entry. [APOD Feed and API User Guide](https://api.nasa.gov/assets/files/apod/APOD-APIs-and-RSS-info.pdf)
- Keep request, HTTP, rate-limit, JSON parsing, and schema failures distinct. A returned article with a different date from the requested date is a schema failure. Keep date navigation and Retry available as appropriate while displaying an empty or error result.

## 2. NeoWs

- **Endpoint:** `GET https://api.nasa.gov/neo/rest/v1/feed?start_date={YYYY-MM-DD}&end_date={YYYY-MM-DD}&api_key={server-key}`. NASA documents `end_date` as defaulting to seven days after `start_date`; this contract supplies both dates. [Source: NASA Open APIs — NeoWs](https://api.nasa.gov/#NeoWS)
- **Render fields:** `element_count` for the count; asteroid records are grouped by date in `near_earth_objects`. Per asteroid, use `name`, `close_approach_data[].close_approach_date`, `close_approach_data[].relative_velocity.kilometers_per_hour`, `close_approach_data[].miss_distance.kilometers`, `estimated_diameter.kilometers.estimated_diameter_min`, `estimated_diameter.kilometers.estimated_diameter_max`, and `is_potentially_hazardous_asteroid`. `nasa_jpl_url` may link to asteroid details. [Source: NASA NeoWs example response](https://api.nasa.gov/neo/rest/v1/feed?start_date=2015-09-07&end_date=2015-09-08&api_key=DEMO_KEY)
- **Limit:** Uses the shared `api.nasa.gov` key quota above: 1,000 calls per rolling hour by default, or the lower `DEMO_KEY` limits. The quota is shared across API calls made with that key.
- **Documentation:** [NASA Open APIs — NeoWs](https://api.nasa.gov/#NeoWS) · [NASA authentication and rate limits](https://api.nasa.gov/assets/html/authentication.html)

## 3. DONKI

- **Endpoint:** `GET https://ccmc.gsfc.nasa.gov/DONKI-API/get/{CME|FLR|GST}?startDate={YYYY-MM-DD}&endDate={YYYY-MM-DD}`. CCMC says endpoint response formats and input parameters were retained during the September 2026 migration from the old host.
- **Date parameters:** CME, FLR, and GST queries support a maximum 60-day window. Supply both dates for all three; the CME reference marks them required while also describing defaults, and the FLR and GST references describe defaults without marking them required. [Sources: CME](https://ccmc.gsfc.nasa.gov/DONKI-API/swagger-ui/index.html#/DONKI%20API/getCMEs) · [FLR](https://ccmc.gsfc.nasa.gov/DONKI-API/swagger-ui/index.html#/DONKI%20API/getFLRs) · [GST](https://ccmc.gsfc.nasa.gov/DONKI-API/swagger-ui/index.html#/DONKI%20API/getGSTs)
- **Render fields:** The schema depends on event type. For CME, use `activityID`, `startTime`, `sourceLocation`, `cmeAnalyses[].type`, `cmeAnalyses[].speed`, `note`, and `link`. For solar flares, use `flrID`, `beginTime`, `peakTime`, `endTime`, `classType`, `sourceLocation`, `note`, and `link`. For geomagnetic storms, use `allKpIndex[].kpIndex` and `allKpIndex[].observedTime`. Storm history lists distinct observations by timestamp, latest first. [Sources: CME](https://ccmc.gsfc.nasa.gov/DONKI-API/swagger-ui/index.html#/DONKI%20API/getCMEs) · [FLR](https://ccmc.gsfc.nasa.gov/DONKI-API/swagger-ui/index.html#/DONKI%20API/getFLRs) · [GST schema](https://ccmc.gsfc.nasa.gov/DONKI-API/v3/api-docs)
- **Limit:** The current CCMC DONKI API docs publish no request-rate limit. They also do not establish that current DONKI calls consume the `api.nasa.gov` key quota. Keep DONKI behind the shared server-side cache/budget as an application policy.
- **Documentation:** [NASA Open APIs — DONKI](https://api.nasa.gov/#DONKI) · [CCMC migration announcement](https://ccmc.gsfc.nasa.gov/news/major-updates/) · [Current DONKI API reference](https://ccmc.gsfc.nasa.gov/DONKI-API/swagger-ui/index.html)

### Storm history

- Request GST for the latest 30 UTC dates. Cache for 300 seconds with tag `donki-gst`. Show the five most recent distinct observations in the Sun console and the full list in the expanded view.
- A successful empty list shows “No geomagnetic storms in the last 30 days.” A nonempty list without usable observations is a schema error. Request, HTTP, parse, and schema errors retain their specific messages and offer Retry.
- The current Kp gauge lives in Space Weather Now and uses [NOAA SWPC's one-minute estimate](contracts/sun.md#2a-1-minute-estimated-kp-gauge-value).

## 4. EONET (replaces EPIC)

- **Endpoint:** `GET https://eonet.gsfc.nasa.gov/api/v3/events/geojson?status=open&days=30&limit=50`. Use the GeoJSON response directly as the MapLibre source and cache it server-side for five minutes.
- **Render fields:** Per feature, `properties.id`, `properties.title`, optional `properties.description`, `properties.link`, `properties.closed`, `properties.categories[].title`, `properties.sources[].id`/`url`, and optional `properties.magnitudeValue`/`magnitudeUnit`/`magnitudeDescription`; use top-level `geometry.type` and `geometry.coordinates` for the map. The live GeoJSON example uses `id` and `url` for embedded sources; the separate source catalog has a different shape. [Sources: GeoJSON example](https://eonet.gsfc.nasa.gov/api/v3/events/geojson?limit=5) · [EONET v3 documentation](https://eonet.gsfc.nasa.gov/docs/v3)
- **Geometry dates:** Use `properties.date` where available. For a LineString, `properties.geometryDates` contains dates corresponding to the coordinates. A `null` `closed` value means the event is open. [Source: EONET v3 documentation](https://eonet.gsfc.nasa.gov/docs/v3)
- **Markers and count:** Count each mappable open event once by `properties.id`. Use the latest dated Point or Polygon for an event when available and a LineString when it only has a track. Style the original features in MapLibre. Use the custom markers for `wildfires`, `severeStorms`, `volcanoes`, and `seaLakeIce`, with a neutral marker for other categories. In the expanded view, selecting a marker shows a dismissible panel with the selected event’s available details.
- **States:** Show the Earth Events patch and an empty-state message when a valid response has no mappable open events. Keep request, HTTP, parse, and schema errors distinct and offer Retry.
- **Limit:** EONET’s v3 docs define `limit` as the maximum number of events returned, not a request-rate limit. No request-rate limit is published in the EONET docs. The endpoint has no `api.nasa.gov` key parameter.
- **Documentation:** [EONET v3 API documentation](https://eonet.gsfc.nasa.gov/docs/v3) · [EONET API overview](https://eonet.gsfc.nasa.gov/)

### EPIC migration note

EPIC is not an active source. The previously reviewed EPIC metadata fields were `image`, `date`, and `caption` (with `centroid_coordinates` optional for a map); its docs published no EPIC-specific rate limit. Calls through the `api.nasa.gov` mirror would use that service’s shared key quota. Replace the EPIC panel/feed with EONET rather than building a new EPIC integration.

## 5. WhereTheISS.at

- **Endpoint:** `GET https://api.wheretheiss.at/v1/satellites/25544` for the current ISS position.
- **Render fields:** `latitude`, `longitude`, `altitude`, `velocity`, `visibility`, `timestamp`, `units`, `footprint` (coverage diameter), `solar_lat`, and `solar_lon`. **Observed** reflects when the server retrieved the telemetry, including when serving a cached reading. Display ISS timestamps in the viewer’s local time zone.
- **Limit:** Roughly one request per second. The service says to monitor its `X-Rate-Limit` response headers. No authentication is required.
- **Failure signal:** By default, success is HTTP 2xx; failure is a non-2xx status plus a JSON object with `error` and `status`. With `suppress_response_codes=true`, the HTTP response is forced to 200, so a body `error` property is the failure signal.
- **Documentation:** [WhereTheISS.at developer documentation](https://wheretheiss.at/w/developer)
- **Predicted ground track:** the Orbit console labels its next 90 minutes of ISS positions “Predicted” and derives them in the browser from cached CelesTrak OMM elements for catalog number 25544. The existing recent trail still uses observed positions. The tracker retains its observed readout when orbital elements are unavailable.

## Browser-verifiable acceptance criteria

These criteria define visible UI states independently of implementation details. A later browser check should exercise the stated upstream response and verify the listed text, marker appearance, and available action.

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

### AC-NEO-01 — Rate limit versus a live empty date band

**Given** the NEO panel is showing a selected date band:

- If the request is identified as rate-limited, show `DATA PAUSED`, `RATE LIMIT REACHED`, and `Resets at {time}` with its timezone. Derive the time from reliable retry/rate-window data; if it cannot be derived, show `RESET TIME UNAVAILABLE` rather than inventing one. Do not show `Empty Sky` for this response.
- If the request succeeds and returns no asteroids for that band, show `EMPTY SKY` together with `LIVE` and the selected date band. Do not show paused, limit-reached, error, or reset-time messaging.
