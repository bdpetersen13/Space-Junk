# Build the five-panel Space Junk dashboard

## Summary

The repo has no Next.js scaffold yet. Bootstrap a strict TypeScript App Router app with five panels: APOD, NeoWs, DONKI, EONET, and WhereTheISS.at. EONET replaces EPIC, per [CONTRACT.md](/Users/brandonpetersen/Developer/Space_Junk/CONTRACT.md).

## Structure and data flow

```text
app/
  layout.tsx
  page.tsx
  globals.css
  panels/
    apod/{panel.tsx,data.ts}
    neows/{panel.tsx,data.ts}
    donki/{panel.tsx,data.ts}
    eonet/{panel.tsx,data.ts,event-map.client.tsx}
    iss/{panel.tsx,data.ts,iss-map.client.tsx}
components/
  dashboard/{panel-frame.tsx,panel-state.tsx,dashboard-refresh.client.tsx}
  maps/map-base.client.tsx
lib/
  panel-result.ts
  server/fetch-json.ts
DESIGN.md
tests/e2e/
tests/fixtures/
```

- Each panel’s async Server Component calls its server-only data adapter. A shared `PanelResult<T>` union represents `ready`, `empty`, or typed `error` results; Next `Suspense` boundaries provide the transient loading skeleton.
- Keep NASA credentials in the server environment. Pass only normalized, display-ready data to MapLibre client components. The maps use public NASA GIBS imagery tiles without another credential; structured API data remains server-fetched. [GIBS access docs](https://nasa-gibs.github.io/gibs-api-docs/access-basics/)
- Set explicit Next fetch cache lifetimes with `next: { revalidate, tags }`; current Next docs say fetches are not cached by default. [Next.js fetch docs](https://nextjs.org/docs/app/api-reference/functions/fetch)
- Use the chosen balanced lifetimes: APOD 1 hour, NeoWs 15 minutes, DONKI 5 minutes, EONET 5 minutes, ISS 30 seconds. Refresh Server Component data every 30 seconds while the browser tab is visible; pause refresh in hidden tabs. A panel’s cache lifetime still controls upstream calls.
- Keep the shared APOD/NeoWs/DONKI cache boundary and treat 1,000 calls/hour as a conservative app budget without a separate global counter or storage service. NASA’s documented key quota is shared across `api.nasa.gov`; current APOD and DONKI endpoints do not document that they use that quota. Use the key only where required, currently NeoWs.
- A manual retry invalidates that source’s cache tag before refreshing. Cached last-good content remains visible during Next background revalidation; display an error when a failed request reaches the panel. For ISS, only a successful response with no usable coordinates triggers the signal-loss state.

## Build order and panel states

Build the shared scaffold, `DESIGN.md` tokens, panel frame/state components, result types, cache helper, and MapLibre base first. Then build:

1. **APOD:** simplest single-source integration; establishes the common data and panel-state pattern.
2. **NeoWs:** first keyed request; establishes the shared NASA quota handling and the distinction between no approaches and rate limiting.
3. **DONKI:** combines CME, flare, and storm feeds; validates partial-failure handling.
4. **EONET:** first geospatial event layer; validates GeoJSON rendering on the shared map.
5. **WhereTheISS.at:** reuses the map base and adds live coordinates, signal loss, recovery, and failed-call behavior.

All panels show loading, then detect their result as follows:

| Panel | `ready` | `empty` | `error` and specific states |
|---|---|---|---|
| APOD | Successful latest-item list with a valid article; `hdurl` is optional and blank explanation does not invalidate it. | Successful list contains no item. | Request, HTTP, parsing, or required-shape failure; show source-specific cause and Retry. |
| NeoWs | Valid feed contains at least one usable asteroid in the selected upcoming seven-day band. | Successful feed has no asteroids in that band; show `EMPTY SKY`, `LIVE`, and the band. | Request/parse/schema errors stay distinct. A rate-limit response or explicit exhausted-quota signal shows `DATA PAUSED`, `RATE LIMIT REACHED`, and a reset time when reliably known; otherwise show `RESET TIME UNAVAILABLE`. Never show `EMPTY SKY` for this case. |
| DONKI | At least one valid CME, flare, or storm event. If another feed fails, keep usable entries and show that feed’s specific error. | All three feeds succeed and return no events. | If no feed provides usable data and one or more fails, show source-specific errors; never convert partial failure into empty. |
| EONET | Successful GeoJSON response has at least one open event with renderable Point or Polygon geometry. | Valid response has no mappable open events; show no markers and the empty state. | Request, parse, or invalid top-level GeoJSON shape failure. |
| ISS | Successful response has finite in-range coordinates; render a normal live marker. | Successful no-position response and no prior valid point; show `NO POSITION` and `OUT OF TRACKING RANGE`, with no marker. | Failed HTTP/network/parse request shows the specific error and Retry, never signal loss. A successful no-position response with a prior point keeps it dimmed (`opacity: 0.35`), labeled `LAST KNOWN` with timestamp and `SIGNAL LOST` / `OUT OF TRACKING RANGE`; restore the live marker when coordinates return. |

Use `status: error` with a `kind` such as `request`, `http`, `parse`, `schema`, or `rate_limit`; ISS last-known is a `ready` freshness variant, while no prior position is `empty`. Include visible status text, `data-panel`/`data-state` attributes, accessible map markers, `role="alert"` errors, and labeled Retry buttons so a browser check can assert each state.

## Test plan and defaults

- Add Playwright browser tests backed by a local mock upstream server. Configure server-only source base URLs for tests so browser requests never need to intercept server-to-server fetches. Cover every row above, including DONKI partial failure and ISS loss → recovery.
- Assert visible state copy, panel state attributes, ISS marker dimming/removal/recovery, NEO reset copy, and Retry behavior. Stub GIBS tile requests in browser tests to avoid external tile dependence.
- Defaults: latest APOD item; NeoWs next seven days; DONKI last 30 days; EONET open events from the last 30 days with a 50-event limit; current ISS position. The NASA hourly budget is a cache-oriented app guardrail, not a hard distributed limiter. When NASA does not provide a reliable reset time, show it as unavailable rather than infer one.
