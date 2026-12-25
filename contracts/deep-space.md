# Deep Space Console — Data Source Contract

Active contract for `/consoles/deep-space`, its Overview tile, and the Observatory Spotlight teaser on the Overview. Checked live on 2026-12-19, 2026-12-20, and 2026-12-23 (`scripts/check-spotlight-links.mjs` verified HTTP 200 across all 15 NASA Spotlight image and article URLs). The APOD section of the [root contract](../CONTRACT.md#1-apod) remains authoritative for `apod`.

## Shared rules for this console

- All sources are keyless and fetched server-side through `fetchSource`, except press and raw rover images, which load from NASA's URLs (`www.nasa.gov` and `mars.nasa.gov` configured in `next.config.ts` `images.remotePatterns`).
- **Test overrides:** `DSN_FEED_URL` (default `https://eyes.nasa.gov/dsn/data/dsn.xml`), `DSN_CONFIG_URL` (default `https://eyes.nasa.gov/dsn/config.xml`), `HORIZONS_API_URL` (default `https://ssd.jpl.nasa.gov/api/horizons.api`), `EXOPLANET_TAP_URL` (default `https://exoplanetarchive.ipac.caltech.edu/TAP/sync`), `MARS_RAW_FEED_URL` (default `https://mars.nasa.gov/rss/api/`).

## 1. DSN Now feed

- **Endpoint:** `GET {DSN_FEED_URL}` (`text/xml`, ~7 KB). Undocumented feed backing NASA's [DSN Now](https://eyes.nasa.gov/apps/dsn-now/dsn.html) page; validated strictly.
- **Structure & order-preserving parser:** root `<dsn>` containing sibling `<station>` and `<dish>` elements followed by `<timestamp>`. Parsed in `select` with `fast-xml-parser` (`{ preserveOrder: true, ignoreAttributes: false, parseAttributeValue: false }`) so each `<dish>` joins the most recent preceding `<station>`. A missing `<station>`, a `<dish>` appearing before any `<station>`, or missing required attributes (`name`, `activity`, signal `active`) is a `schema` error.
- **Rules:**
  - Placeholder targets `DSN` and `TEST` (and `id="99"`) are excluded from the distinct tracked-spacecraft count; their dishes display their `activity` plus `"(no spacecraft)"`.
  - `-1` range values (`uplegRange`, `downlegRange`, `rtlt`) are suppressed to `null` and never displayed.
  - Only signals with `active="true"` are kept. `dataRate` (bits/s) formats to 3 significant figures in `bps`, `kbps`, or `Mbps`; an active uplink with `dataRate="0"` displays `"carrier"`.
  - Complex local time uses `timeUTC + timeZoneOffset`. Complex day/night uses site coordinates (from `config.xml` if supplied, else NASA JPL 810-005 Module 301 coordinates: Goldstone `35.4267° N, 116.8900° W`; Madrid `40.4314° N, 4.2481° W`; Canberra `35.4014° S, 148.9817° E`) and `subsolarPoint`.
- **Cache:** revalidate 30 s; tag `dsn-now`.

## 2. DSN configuration

- **Endpoint:** `GET {DSN_CONFIG_URL}` (`text/xml`, ~19 KB).
- **Mapping:** case-insensitive spacecraft code → `friendlyName` (`JNO` ↔ `jno` → `"Juno"`), and dish code → `friendlyName` and `type` (`70M` → `"70 m"`, `34M` → `"34 m"`, `34MHEF` → `"34 m (high efficiency)"`).
- **Cache:** revalidate 86,400 s; tag `dsn-config`. If config fails while the feed succeeds, `dsn-now` remains `ready` with raw codes and the status note `"Spacecraft names unavailable"`.

## 3. JPL Horizons (distances and light-time)

- **Endpoint:** `GET {HORIZONS}?format=json&COMMAND=%27{id}%27&OBJ_DATA=%27NO%27&MAKE_EPHEM=%27YES%27&EPHEM_TYPE=%27OBSERVER%27&CENTER=%27500%40399%27&START_TIME=%27{YYYY-MM-DD}%27&STOP_TIME=%27{YYYY-MM-DD+1}%27&STEP_SIZE=%271d%27&QUANTITIES=%2720%27`.
- **Fleet IDs:** Voyager 1 (`-31`), Voyager 2 (`-32`), New Horizons (`-98`), Lucy (`-49`), Juno (`-61`), Parker Solar Probe (`-96`), Psyche (`-255`), Solar Orbiter (`-144`), Europa Clipper (`-159`), James Webb Space Telescope (`-170`).
- **Parsing & math:** requires `Target body name:` matching the expected spacecraft, a header line with `delta` and `deldot`, and rows between `$$SOE` and `$$EOE`. Light-time (s) = `delta × 499.004784`; km = `delta × 149,597,870.7`; **one light-day = 173.145 au** (`"Beyond one light-day"` milestone chip shown when `delta >= 173.145`).
- **Cache:** revalidate 86,400 s per spacecraft (`horizons-range-{id}`), timeout 20 s, fetched **sequentially** to avoid Horizons 503 overload.

## 4. Observatory Spotlight manifest

- Typed in-repo manifest at `app/panels/deep-space-spotlight/manifest.ts` holding the eight Nancy Grace Roman Space Telescope first-light entries released 2026-12-07 (`roman-first-seven`, `roman-carina`, `roman-milky-way-core`, `roman-lmc`, `roman-fornax-a`, `roman-abell-3128`, `roman-orion`, and coronagraph video entry `roman-beta-carinae`), with APOD cross-links on `2026-12-08` and `2026-12-10`.
- An image load failure unmounts the `<img>` and degrades the slide to a text card with title, credit, summary, and article link (`AC-DSP-05`).
- `scripts/check-spotlight-links.mjs` checks every `src` and `articleUrl` outside page loads.

## 5. NASA Exoplanet Archive (TAP)

- **Endpoint:** `GET {EXOPLANET_TAP}?query={ADQL}&format=json` across three queries (`pscomppars` total, grouped by `discoverymethod`, and grouped by `disc_year >= 2024`). Never query `rowupdate` or `releasedate` on `pscomppars`.
- **Error mapping:** VOTable XML error bodies (`QUERY_STATUS="ERROR"`, whether returned with HTTP 200 or HTTP 400) map to `schema` with the Oracle error excerpt.
- **Cache:** revalidate 86,400 s; tags `exo-total`, `exo-methods`, `exo-years`.

## 6. Mars raw images

- **Endpoints:** Perseverance `GET {MARS_RAW}?feed=raw_images&category=mars2020&feedtype=json&num=6`; Curiosity `GET {MARS_RAW}?feed=raw_images&category=msl&feedtype=json&num=6`.
- **Validation & `sample_type`:** validates top-level `images[]` and required image keys (`imageid`, `sol`, `date_taken_utc` normalized with `Z` when zoneless, `camera.instrument`, `image_files.small`/`large`). Known `sample_type` values include `"Full"`, `"Subframe"`, `"Thumbnail"`, and `"Downsampled"`; `"Thumbnail"` duplicates are filtered out when full/standard frames are present, preferring `"Full"` frames first. Never label raw rover frames `"live"`.
- **Cache:** revalidate 3,600 s, timeout 20 s; tags `mars-raw-m2020`, `mars-raw-msl`.

## Panel states and acceptance criteria

| Panel | `ready` | `empty` | `error` and special cases |
|---|---|---|---|
| `dsn-now` | ≥ 1 real spacecraft tracked | Valid feed, 0 real spacecraft targets → `"No spacecraft being tracked at this moment"` | request, http, parse, schema. Config failure alone → `ready` with raw codes and `"Spacecraft names unavailable"`. |
| `deep-space-distances` | ≥ 1 spacecraft parsed | — | Per-row `"Unavailable"`; all 10 failing → panel `error` |
| `deep-space-spotlight` | Manifest has ≥ 1 entry | — | Image load error → text card (`AC-DSP-05`) |
| `deep-space-mars` | ≥ 1 rover has ≥ 1 image | Both rovers valid with 0 images | Per-rover independent `empty` and `error` states |
| `deep-space-exoplanets` | Total and methods parsed | Both valid with 0 records | Per-query error; VOTable `QUERY_STATUS="ERROR"` → `schema` |
