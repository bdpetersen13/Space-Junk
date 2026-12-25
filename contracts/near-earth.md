# Near-Earth Console — Data Source Contract

Authoritative contract for `/consoles/near-earth`, `/panels/neows`, and `/api/neo/sbdb/[des]`. Verified live on 2026-12-19 and 2026-12-20. **Option B shipped:** `neows` reads JPL Close Approach Data (CAD), and the project has zero credentials.

## Shared rules for this console

- The JPL Solar System Dynamics (SSD) APIs are keyless and share one response style: a `signature` object `{ source, version }`, and for list APIs (`cad.api`, `fireball.api`), a `fields` array naming the columns of each `data` row. **Read columns by name from `fields`**, never by position, because optional parameters add columns (for example `diameter=true` adds `diameter`, `diameter_sigma`).
- Values in `data` rows are **strings** (or `null`), including numbers. Parse each column explicitly. A non-numeric string in a numeric column is a `schema` error for that row. Drop the row and count it; more than 10% dropped is a panel `schema` error.
- Check `signature.version` against the version recorded below. On a mismatch, log a warning and continue only if every required field name is still present.
- JPL docs list HTTP 400 (bad request), 405, 500 (database unavailable), and 503 (overloaded or maintenance) as errors. Treat 503 as `http` with the detail `"JPL SSD service temporarily unavailable (HTTP 503)."` and don't retry automatically inside the cache window.
- No CORS headers: server-side only.
- **Test override:** `JPL_SSD_BASE_URL` (default `https://ssd-api.jpl.nasa.gov`), registered in `tests/e2e/support/sources.ts`.

## 1. Close Approach Data (CAD) — panels `neows`, `neo-ruler`, `neo-apophis`

- **Endpoint:** `GET {JPL_SSD}/cad.api?dist-max=10LD&date-min=now&date-max=%2B60&diameter=true&fullname=true&sort=date`
- **PHA flags:** `GET {JPL_SSD}/cad.api?dist-max=10LD&date-min=now&date-max=%2B60&pha=true`. A row is flagged `PHA` when its `des` appears in this response. Failure of this call alone hides the flags with a `"PHA flags unavailable"` footer note; it never fails the panel.
- **Apophis 2029:** `GET {JPL_SSD}/cad.api?des=99942&date-min=2029-01-01&date-max=2029-12-31&dist-max=0.01&fullname=true` → `99942 Apophis (2004 MN4)`, `cd` `2029-Apr-13 21:46`, `dist` `0.000254090910419299` au (≈ 38,011 km), `v_rel` `7.4225` km/s, `v_inf` `5.8414` km/s, `h` `19.09`, `t_sigma_f` `"< 00:01"`.
- **Signature:** `{"version": "1.5", "source": "NASA/JPL SBDB Close Approach Data API"}`.
- **Fields:** `des`, `orbit_id`, `jd` (TDB Julian date), `cd` (`"2026-Dec-27 10:02"`, **TDB**), `dist` (au, nominal), `dist_min`, `dist_max` (au, 3-sigma), `v_rel` (km/s), `v_inf` (km/s), `t_sigma_f` (time uncertainty), `h` (absolute magnitude), `diameter` (km or `null`), `diameter_sigma`, `fullname` (left-padded with spaces; trim it).
- **Empty result:** `{"signature":{…},"count":0}`, with **no `fields` and no `data`**. Treat `count === 0` as a valid `empty`. Require `fields` and `data` only when `count > 0`; missing them then is a `schema` error.
- **Conversions:** `km = au × 149,597,870.7`; `LD = km / 384,400`. TDB → UTC: subtract `69.184 s`. Display `"≈UTC"` with tooltip `"JPL reports TDB, about 69 seconds ahead of UTC."`
- **Estimated diameter (when `diameter` is null):** `D_km = 1329 / √p × 10^(−H/5)` for albedo `p` from `0.05` to `0.25`, labeled `"est."`.
- **Cache:** revalidate `3,600 s`; tags `jpl-cad-60d`, `jpl-cad-pha-60d`, `jpl-cad-apophis` (Apophis: `86,400 s`).
- **Docs:** [CAD API](https://ssd-api.jpl.nasa.gov/doc/cad.html)

## 2. Sentry (impact monitoring) — panel `neo-sentry`

- **Endpoint:** `GET {JPL_SSD}/sentry.api`
- **Signature:** `{"version": "2.0", "source": "NASA/JPL Sentry Data API"}`.
- **Object fields (JSON objects in `data`):** `des`, `fullname`, `id`, `ps_cum` (cumulative Palermo), `ps_max`, `ts_max` (Torino maximum; **may be absent or null**), `ip` (cumulative impact probability), `n_imp` (potential impacts), `range` (`"2027-2126"`), `diameter` (km), `h`, `v_inf`, `last_obs`, `last_obs_jd`.
- **Reduction & display:** Reduce inside `fetchSource`'s `select` to `{ count, aboveZeroCount, highest, rows: top10ByPsCum }`. `"1 in N" = round(1 / ip)` to 2 significant figures with raw `ip` in tooltip. Missing `ts_max` renders as `"—"`. `last_obs` older than 10 years renders `"few recent observations"`.
- **Cache:** revalidate `21,600 s`; tag `jpl-sentry`.
- **Docs:** [Sentry API](https://ssd-api.jpl.nasa.gov/doc/sentry.html) · [Palermo scale (CNEOS)](https://cneos.jpl.nasa.gov/sentry/palermo_scale.html)

## 3. Scout (NEO Confirmation Page objects) — panel `neo-scout`

- **Endpoint:** `GET {JPL_SSD}/scout.api`
- **Object fields:** `objectName`, `neoScore` (0–100), `phaScore`, `H`, `nObs`, `arc` (days), `rating`, `caDist` (LD), `vInf`, `lastRun`. Numbers arrive mixed as strings or numbers; coerce each explicitly.
- **Display:** Default filter `neoScore ≥ 50` with `"Show all"` toggle; sort by `neoScore` descending; show `"Scout run {lastRun}"` and the unconfirmed banner.
- **Cache:** revalidate `3,600 s`; tag `jpl-scout`.
- **Docs:** [Scout API](https://ssd-api.jpl.nasa.gov/doc/scout.html)

## 4. Fireballs — panel `neo-fireballs`

- **Endpoint:** `GET {JPL_SSD}/fireball.api?limit=10`
- **Signature:** `{"version": "1.2", "source": "NASA/JPL Fireball Data API"}`.
- **Fields (read by name from `fields`):** `date` (UTC), `energy` (10¹⁰ J), `impact-e` (kt), `lat`, `lat-dir` (`N`/`S`), `lon`, `lon-dir` (`E`/`W`), `alt` (km), `vel` (km/s; nullable). Location fields may be `null`.
- **Conversions:** signed latitude = `lat × (S → −1)`; signed longitude = `lon × (W → −1)`. Unlocated records appear in the list with `"Location not reported"` and receive no map marker.
- **Cache:** revalidate `21,600 s`; tag `jpl-fireball`.
- **Docs:** [Fireball API](https://ssd-api.jpl.nasa.gov/doc/fireball.html)

## 5. Small-Body Database (object details) — `/api/neo/sbdb/[des]`

- **Endpoint:** `GET {JPL_SSD}/sbdb.api?sstr={designation}&phys-par=true`
- **Signature:** `{"source": "NASA/JPL Small-Body Database (SBDB) API", "version": "1.3"}`.
- **Fields used:** `object` (`fullname`, `des`, `neo`, `pha`, `orbit_class` `{ name, code }`, `orbit_id`); `orbit` (`moid`, `data_arc`, `n_obs_used`, `last_obs`); `phys_par[]` (`H`, `diameter`, `sigma`, `units`).
- **Route Handler:** `GET /api/neo/sbdb/[des]`, `revalidate = 86400`, `generateStaticParams() → []`. Allow only URL-decoded letters, digits, and spaces up to 40 characters (anything else returns HTTP 404 without calling upstream). Never throws; returns typed `SbdbResponse` JSON.
- **Docs:** [SBDB API](https://ssd-api.jpl.nasa.gov/doc/sbdb.html)

## Panel states

| Panel | `ready` | `empty` | `error` and special cases |
|---|---|---|---|
| `neows` (Close approaches) | ≥ 1 row within 10 LD / 60 days | Valid `count: 0` | request, http (including 503), parse, schema, `rate_limit` (HTTP 429 only). PHA call failing alone → `ready` without chips plus `"PHA flags unavailable"` footer note. |
| `neo-ruler` | Reuses CAD; renders reference marks, Apophis 2029 marker, and approaches | Reference-only ruler + Apophis marker with `"No approaches within 10 LD in the next 60 days"` | Inherits CAD errors while retaining reference marks and showing an inline error |
| `neo-apophis` | Apophis row present | — (absence is a `schema` error: the row is expected) | Live countdown continues from the target epoch when cached/known; upstream error surfaces retryable `PanelState` when uncached |
| `neo-sentry` | `count` ≥ 1 | Valid `count: 0` | request, http, parse, schema |
| `neo-scout` | ≥ 1 object passing filter | Valid `count: 0`, or none `≥ 50` with filter on (`"No high-likelihood NEO candidates right now"`) | request, http, parse, schema |
| `neo-fireballs` | ≥ 1 record | Valid `count: 0` | request, http, parse, schema |

## Browser-verifiable acceptance criteria

- **AC-NEO-01 (No credential):** Server starts with no `NASA_API_KEY`; CAD returns rows within 10 LD → `[data-panel="neows"]` is `ready` titled **Close approaches**; mock request log shows `/cad.api` calls only with no `api_key` or `/neo/rest/`.
- **AC-NEO-02 (Columns by name):** Reordered `fields` in CAD still render exact designation, date, and distance per row.
- **AC-NEO-03 (TDB vs UTC):** CAD row `cd: "2026-Dec-27 10:02"` renders `"Dec 27 10:01 ≈UTC"` with a tooltip explaining TDB.
- **AC-NEO-04 (Missing Torino):** Sentry object without `ts_max` renders `"—"` in the Torino column, never `0`.
- **AC-NEO-05 (Unconfirmed Scout label):** Scout renders `"Unconfirmed: these orbits are preliminary and often change or disappear."` and each row shows `arc` and `nObs`.
- **AC-NEO-06 (Unlocated fireball):** Fireball with `lat: null` renders in the list with `"Location not reported"` and gets no map marker.
- **AC-NEO-07 (PHA join & graceful degradation):** Only designations in `pha=true` receive the `PHA` chip; if `pha=true` returns HTTP 500, rows render without chips, footer says `"PHA flags unavailable"`, and `data-state="ready"` is preserved.
