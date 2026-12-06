# Data Source Contract

Status: source and UI contract for the five read-only dashboard panels. Documentation checked 2026-12-05.

The active sources are APOD, NeoWs, DONKI, EONET, and WhereTheISS.at. **EONET replaces EPIC** as the Earth-events source. EPIC is recorded below for migration traceability, but is not an active panel contract.

## Shared request and state rules

- Fetch upstream data in server components through Next.js `fetch` caching. Do not call these sources from client code. Do not return a NASA credential to the browser or store user data.
- APOD, NeoWs, and DONKI share one server-side NASA credential configuration, request/cache boundary, and conservative application budget of 1,000 upstream calls per rolling hour. Deduplicate/cache requests before they reach a provider; do not keep per-panel copies of the key.
- NASA documents a default limit of 1,000 requests per rolling hour per API key across `api.nasa.gov`; `DEMO_KEY` is limited to 30 requests/hour and 50/day per IP. NASA documents `X-RateLimit-Limit` and `X-RateLimit-Remaining` headers. These are provider limits for `api.nasa.gov` traffic. Current APOD and DONKI endpoints have moved to other hosts, and their current docs do not confirm that they consume this NASA key quota. The shared 1,000/hour budget for all three panels is therefore an application guardrail; do not describe it as a confirmed shared upstream quota.
- Use the server-side NASA credential only on an endpoint that documents/requires it. Never add it to a client request.
- Preserve the panel contract: `ready` means usable data; `empty` means a valid response has no displayable data; `error` means request, parsing, or upstream failure. Rate limiting remains a distinct error cause and must not be rendered as empty data.
- Record the provider request time and any rate-limit metadata server-side when needed to render a reset time. NASA’s public rate-limit docs describe a rolling hourly counter but do not document a reset-time header.

## 1. APOD

- **Endpoint:** `GET https://science.nasa.gov/wp-json/wp/v2/apod-basic`; use the list endpoint for the latest item or `/apod-basic/{YYMMDD}` for a single date. The legacy `https://api.nasa.gov/planetary/apod` endpoint went offline on 2026-12-01.
- **Render fields:** `date`, `title`, `media_type`, `explanation`, `hdurl` when available, and `permalink` or `url` as the article link. `url` and `permalink` identify the article; `hdurl` is the featured image URL. Use `media_type` to distinguish images from video/iframe entries.
- **Limit:** The current APOD Basic guide publishes no request-rate limit. Do not assume the `api.nasa.gov` key quota applies to this `science.nasa.gov` endpoint.
- **Documentation:** [NASA Open APIs — APOD](https://api.nasa.gov/#APOD) · [APOD Feed and API User Guide](https://api.nasa.gov/assets/files/apod/APOD-APIs-and-RSS-info.pdf)

## 2. NeoWs

- **Endpoint:** `GET https://api.nasa.gov/neo/rest/v1/feed?start_date={YYYY-MM-DD}&end_date={YYYY-MM-DD}&api_key={server-key}`.
- **Render fields:** `element_count` for the count; per asteroid, `name`, `close_approach_data[].close_approach_date`, `relative_velocity.kilometers_per_hour`, `miss_distance.kilometers`, `estimated_diameter.kilometers.estimated_diameter_min`, `estimated_diameter.kilometers.estimated_diameter_max`, and `is_potentially_hazardous_asteroid`. `nasa_jpl_url` may link to asteroid details.
- **Limit:** Uses the shared `api.nasa.gov` key quota above: 1,000 calls per rolling hour by default, or the lower `DEMO_KEY` limits. The quota is shared across API calls made with that key.
- **Documentation:** [NASA Open APIs — NeoWs](https://api.nasa.gov/#NeoWS) · [NASA authentication and rate limits](https://api.nasa.gov/assets/html/authentication.html)

## 3. DONKI

- **Endpoint:** `GET https://ccmc.gsfc.nasa.gov/DONKI-API/get/{CME|FLR|GST}?startDate={YYYY-MM-DD}&endDate={YYYY-MM-DD}`. CCMC says endpoint response formats and input parameters were retained during the September 2026 migration from the old host.
- **Render fields:** The schema depends on event type. For CME, use `activityID`, `startTime`, `sourceLocation`, `cmeAnalyses[].type`, `cmeAnalyses[].speed`, `note`, and `link`. For solar flares, use `flrID`, `beginTime`, `peakTime`, `endTime`, `classType`, `sourceLocation`, `note`, and `link`. For geomagnetic storms, use `gstID`, `startTime`, `allKpIndex[].kpIndex`, `note`, and `link`.
- **Limit:** The current CCMC DONKI API docs publish no request-rate limit. They also do not establish that current DONKI calls consume the `api.nasa.gov` key quota. Keep DONKI behind the shared server-side cache/budget as an application policy.
- **Documentation:** [NASA Open APIs — DONKI](https://api.nasa.gov/#DONKI) · [CCMC migration announcement](https://ccmc.gsfc.nasa.gov/news/major-updates/) · [Current DONKI API reference](https://ccmc.gsfc.nasa.gov/DONKI-API/swagger-ui/index.html)

## 4. EONET (replaces EPIC)

- **Endpoint:** `GET https://eonet.gsfc.nasa.gov/api/v3/events/geojson?status=open&limit={N}`. Version 3 is the current stable API. Use the GeoJSON endpoint for map features; the plain events endpoint is also available at `/api/v3/events`.
- **Render fields:** Per feature, `properties.id`, `properties.title`, optional `properties.description`, `properties.link`, `properties.closed`, `properties.categories[].title`, `properties.sources[].title`/`link`, and optional `properties.magnitudeValue`/`magnitudeUnit`/`magnitudeDescription`; use top-level `geometry.type` and `geometry.coordinates` for the map. Use the event geometry date/time where available. A `null` `closed` value means the event is open.
- **Limit:** EONET’s v3 docs define `limit` as the maximum number of events returned, not a request-rate limit. No request-rate limit is published in the EONET docs. The endpoint has no `api.nasa.gov` key parameter.
- **Documentation:** [EONET v3 API documentation](https://eonet.gsfc.nasa.gov/docs/v3) · [EONET API overview](https://eonet.gsfc.nasa.gov/)

### EPIC migration note

EPIC is not an active source. The previously reviewed EPIC metadata fields were `image`, `date`, and `caption` (with `centroid_coordinates` optional for a map); its docs published no EPIC-specific rate limit. Calls through the `api.nasa.gov` mirror would use that service’s shared key quota. Replace the EPIC panel/feed with EONET rather than building a new EPIC integration.

## 5. WhereTheISS.at

- **Endpoint:** `GET https://api.wheretheiss.at/v1/satellites/25544` for the current ISS position.
- **Render fields:** `latitude`, `longitude`, `altitude`, `velocity`, `visibility`, `timestamp`, and `units`; `footprint` is optional when showing ground coverage.
- **Limit:** Roughly one request per second. The service says to monitor its `X-Rate-Limit` response headers. No authentication is required.
- **Failure signal:** By default, success is HTTP 2xx; failure is a non-2xx status plus a JSON object with `error` and `status`. With `suppress_response_codes=true`, the HTTP response is forced to 200, so a body `error` property is the failure signal.
- **Documentation:** [WhereTheISS.at developer documentation](https://wheretheiss.at/w/developer)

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
