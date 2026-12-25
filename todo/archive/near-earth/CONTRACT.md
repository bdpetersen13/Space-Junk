# Near-Earth Console — Data Source Contract

Status: proposed contract for the Near-Earth console. Checked live on 2026-12-19 and 2026-12-20. **Option B was chosen on 2026-12-20:** when `PLAN.md` step 2 ships, §1 replaces the NeoWs section of the root `CONTRACT.md` for the `neows` panel. Until then the root NeoWs section stays authoritative. Shared rules in `todo/README.md` apply.

## Shared rules for this console

- The JPL Solar System Dynamics (SSD) APIs are keyless and share one response style: a `signature` object { `source`, `version` }, and for list APIs, a `fields` array naming the columns of each `data` row. **Read columns by name from `fields`**, never by position, because optional parameters add columns (for example `diameter=true` adds `diameter`, `diameter_sigma`).
- Values in `data` rows are **strings** (or `null`), including numbers. Parse each column explicitly. A non-numeric string in a numeric column is a `schema` error for that row. Drop the row and count it; more than 10% dropped is a panel `schema` error.
- Check `signature.version` against the version recorded below. On a mismatch, log a warning and continue only if every required field name is still present.
- JPL docs list HTTP 400 (bad request), 405, 500 (database unavailable), and 503 (overloaded or maintenance) as errors. Treat 503 as `http` with the detail "JPL SSD service temporarily unavailable (HTTP 503)" and don't retry automatically inside the cache window.
- No CORS headers: server-side only (as with every source here).
- **Test overrides:** `JPL_SSD_BASE_URL` (default `https://ssd-api.jpl.nasa.gov`). `NEOWS_API_URL` and `NASA_API_KEY` are deleted in `PLAN.md` step 2, including from the Playwright harness.

## 1. Close Approach Data (CAD) — panel `neows` (Close approaches)

- **Endpoint:** `GET {JPL_SSD}/cad.api?dist-max=10LD&date-min=now&date-max=%2B60&diameter=true&fullname=true&sort=date`
- **PHA flags:** `GET {JPL_SSD}/cad.api?dist-max=10LD&date-min=now&date-max=%2B60&pha=true` (same window, `pha=true` limits results to potentially hazardous asteroids; verified 2026-12-20 with `dist-max=0.05`, which returned 1 row, `2020 OP3`, on 2027-01-28). A row is flagged `PHA` when its `des` appears in this response. Failure of this call alone hides the flags with a footer note; it never fails the panel.
- **Parameters (from the docs):** `dist-max` accepts au or `LD` (for example `10LD`, `0.05`); `date-min`/`date-max` accept dates, `now`, or `+N` days (URL-encode `+` as `%2B`); `body` defaults to `Earth`; `sort` accepts `date`, `dist`, `dist-min`, …; `diameter=true` adds `diameter` and `diameter_sigma`; `fullname=true` adds `fullname`; `des={designation}` selects one object.
- **Signature verified:** `{"version": "1.5", "source": "NASA/JPL SBDB Close Approach Data API"}`.
- **Fields (verified):** `des`, `orbit_id`, `jd` (TDB Julian date), `cd` (`"2026-Dec-27 10:02"`, **TDB**), `dist` (au, nominal), `dist_min`, `dist_max` (au, 3-sigma), `v_rel` (km/s), `v_inf` (km/s), `t_sigma_f` (time uncertainty, `"00:32"`, `"< 00:01"`, or `"06:10"`; may include days), `h` (absolute magnitude), `diameter` (km or `null`), `diameter_sigma`, `fullname` (left-padded with spaces; trim it).
- **Top-level:** `count` (a JSON number: rows returned), `total` (rows matching before `limit`; present only when `limit` is used). Verified: `count: 5, total: 14` with `limit=5`.
- **Empty result (verified 2026-12-20):** the response is only `{"signature":{…},"count":0}`, with **no `fields` and no `data`**. Treat `count === 0` as a valid `empty`. Require `fields` and `data` only when `count > 0`; missing them then is a `schema` error.
- **Verified rows (2026-12-20):** `2026 YP` 2026-Dec-27 10:02, dist 0.00362984 au (543,016 km, 1.41 LD), v_rel 2.32 km/s, h 29.405, diameter `null`. `2026 XP5` 2027-Jan-03 14:05, 0.00558763 au. `2026 YV` 2026-Dec-21 10:02, 0.00682706 au. The broader query `dist-max=0.05&date-max=+30` returned `count: 27`. The 10 LD / 60-day count moved from 14 to 15 between two checks on 2026-12-20 (`2026 YF` entered the window): counts change daily, so tests use fixtures, never live numbers.
- **Apophis (verified):** `cad.api?des=99942&date-min=2029-01-01&date-max=2029-12-31&dist-max=0.01&fullname=true` → `99942 Apophis (2004 MN4)`, `cd` `2029-Apr-13 21:46`, dist 0.000254090910419299 au (≈ 38,011 km), v_rel 7.4225 km/s, v_inf 5.8414 km/s, h 19.09, `t_sigma_f` `"< 00:01"`.
- **Conversions:** km = au × 149,597,870.7; LD = km / 384,400 (CNEOS's convention; state it in the caption). TDB → UTC: subtract 69.184 s (TT − UTC since 2017; TDB − TT is under 2 ms). Display "≈ UTC" with the tooltip "JPL reports TDB, about 69 seconds ahead of UTC."
- **Estimated diameter (when `diameter` is null):** D_km = 1329 / √p × 10^(−H/5), for albedo p from 0.05 to 0.25. Example: H 29.405 → 3.5–7.8 m. Label "est. from H".
- **Cache:** revalidate 3,600 s; tags `jpl-cad-60d`, `jpl-cad-pha-60d`, `jpl-cad-apophis` (Apophis: 86,400 s).
- **Docs:** [CAD API](https://ssd-api.jpl.nasa.gov/doc/cad.html)

## 2. Sentry (impact monitoring)

- **Endpoints:** summary of all objects: `GET {JPL_SSD}/sentry.api` (597 KB, 2,280 objects on 2026-12-20). Filtered: `GET {JPL_SSD}/sentry.api?ps-min=-3` (8 objects, 2 KB).
- **Signature verified:** `{"version": "2.0", "source": "NASA/JPL Sentry Data API"}`.
- **Object fields (verified, summary mode; objects are JSON objects, not row arrays):** `des`, `fullname`, `id`, `ps_cum` (cumulative Palermo), `ps_max`, `ts_max` (Torino maximum; **may be absent or null**, as seen for 29075 and 101955), `ip` (cumulative impact probability), `n_imp` (number of potential impacts), `range` (`"2027-2126"`), `diameter` (km), `h`, `v_inf`, `last_obs`, `last_obs_jd`. All values are strings.
- **Use:** header count from the full summary's `count`. Top 10 by `ps_cum` from the same response, reduced inside the cache to 10 rows plus the count (about 3 KB). Don't make two requests.
- **Verified ranking (2026-12-20, `ps-min=-3`):** 29075 −0.99 (2880); 101955 −1.40 (2178–2290); 2008 JL3 −2.34; 1979 XB −2.68; 2000 SG344 −2.76; 2026 XQ5 −2.87; 2010 RF12 −2.96; 2007 FT3 −3.00. None above 0.
- **Display rules:** "1 in N" = round(1/`ip`) to 2 significant figures; show `ip` raw in a tooltip. Missing `ts_max` renders as "—", never as 0.
- **Cache:** revalidate 21,600 s; tag `jpl-sentry`.
- **Docs:** [Sentry API](https://ssd-api.jpl.nasa.gov/doc/sentry.html) · [Palermo scale (CNEOS)](https://cneos.jpl.nasa.gov/sentry/palermo_scale.html)

## 3. Scout (NEO Confirmation Page objects)

- **Endpoint:** `GET {JPL_SSD}/scout.api` (summary of all current objects; 23 KB, 62 objects on 2026-12-20).
- **Object fields (verified):** `objectName` (`"A11LaYG"`), `neoScore` (0–100), `phaScore`, `ieoScore`, `geocentricScore`, `neo1kmScore`, `tisserandScore`, `H`, `Vmag`, `nObs`, `arc` (days), `rmsN`, `rating`, `moid` (au), `caDist` (LD; string), `vInf`, `ra`, `dec`, `elong`, `rate`, `unc`, `uncP1`, `tEphem`, `lastRun` (`"2026-12-17 04:08"`). Numbers arrive as strings or numbers, mixed: coerce each.
- **Use:** default filter `neoScore ≥ 50`; sort by `neoScore` descending. Show `lastRun` as "Scout run …".
- **Cache:** revalidate 3,600 s; tag `jpl-scout`.
- **Docs:** [Scout API](https://ssd-api.jpl.nasa.gov/doc/scout.html)

## 4. Fireballs

- **Endpoint:** `GET {JPL_SSD}/fireball.api?limit=10` (newest first by default).
- **Signature verified:** `{"version": "1.2", "source": "NASA/JPL Fireball Data API"}`.
- **Fields (verified):** `date` (`"2026-10-04 03:14:45"`, UTC), `energy` (total radiated energy, 10¹⁰ J), `impact-e` (estimated impact energy, kt), `lat`, `lat-dir` (`N`/`S`), `lon`, `lon-dir` (`E`/`W`), `alt` (km), `vel` (km/s; may be `null`). Location fields may be `null`.
- **Verified latest (2026-12-20):** 2026-10-04 03:14:45, 41.8 S, 173.1 W, alt 26.9 km, vel 13.8 km/s, energy 5.4, impact-e 0.18 kt.
- **Conversions:** signed latitude = `lat` × (`S` → −1); signed longitude = `lon` × (`W` → −1).
- **Cache:** revalidate 21,600 s; tag `jpl-fireball`.
- **Docs:** [Fireball API](https://ssd-api.jpl.nasa.gov/doc/fireball.html)

## 5. Small-Body Database (object details)

- **Endpoint:** `GET {JPL_SSD}/sbdb.api?sstr={designation}&phys-par=true`
- **Signature verified:** `{"source": "NASA/JPL Small-Body Database (SBDB) API", "version": "1.3"}`.
- **Fields used (verified for 2026 YP):** `object` { `fullname`, `des`, `kind`, `neo` (bool), `pha` (bool), `orbit_class` { `name` (`"Apollo"`), `code` (`"APO"`) }, `spkid`, `orbit_id` }; `orbit` { `moid` (au, string), `data_arc` (days), `n_obs_used`, `last_obs`, `rms`, `elements[]` … }; `phys_par[]` entries { `name` (for example `"H"`, `"diameter"`), `value`, `sigma`, `units`, `title` }.
- **Route:** `GET /api/neo/sbdb/{designation}` Route Handler (only selected objects), revalidate 86,400 s.
- **Docs:** [SBDB API](https://ssd-api.jpl.nasa.gov/doc/sbdb.html)

## 6. NASA NeoWs (retired by option B)

When `PLAN.md` step 2 ships, delete the NeoWs section (root `CONTRACT.md` §2) and replace it with §1 above. Keep the `neows` panel ID and its `ready`, `empty`, and error states. Remove the NeoWs-specific rate-limit copy and the `OVER_RATE_LIMIT` provider-code check; keep `rate_limit` handling only for HTTP 429 responses from JPL, if they ever occur. Nothing in the project calls `api.nasa.gov` afterwards.

## Panel states

| Panel | `ready` | `empty` | `error` and special cases |
|---|---|---|---|
| `neows` (Close approaches) | ≥ 1 row within 10 LD / 60 days | Valid `count: 0` | request, http (including 503), parse, schema, `rate_limit` (HTTP 429 only). PHA call failing alone → `ready` without chips plus a footer note. |
| `neo-ruler` | Reuses CAD; renders reference marks and the Apophis marker even with zero approaches | Reference-only ruler, with "No approaches within 10 LD in the next 60 days" | Inherits CAD errors, but still draws the reference marks and shows an inline error |
| `neo-apophis` | Apophis row present | — (absence is a `schema` error: the row is expected) | Countdown keeps working from the last cached value |
| `neo-sentry` | `count` ≥ 1 | Valid `count: 0` (not expected) | request, http, parse, schema |
| `neo-scout` | ≥ 1 object passing the filter | Valid, zero objects (or none ≥ 50 with the filter on: "No high-likelihood NEO candidates right now") | request, http, parse, schema |
| `neo-fireballs` | ≥ 1 record | Valid `count: 0` | request, http, parse, schema |

## Browser-verifiable acceptance criteria

### AC-NEO-01: The panel works with no credential

**Given** the server starts with no `NASA_API_KEY` and CAD returns two rows within 10 LD:
- `[data-panel="neows"]` reaches `data-state="ready"` titled "Close approaches" with both rows.
- The mock server's request log shows calls to `/cad.api` only; no request path contains `api_key` or `/neo/rest/`.

### AC-NEO-07: PHA flags come from the `pha=true` call

**Given** the main CAD call returns `2026 YP` and `2020 OP3`, and the `pha=true` call returns only `2020 OP3`:
- Only the `2020 OP3` row shows the `PHA` chip.
- **Given** the `pha=true` call returns HTTP 500 instead, both rows render without chips, the footer says "PHA flags unavailable", and the panel stays `data-state="ready"`.

### AC-NEO-02: Columns are read by name

**Given** CAD returns `fields` in a different order (for example `fullname` first):
- The table still shows the correct designation, date, and distance for each row.

### AC-NEO-03: TDB is not presented as UTC

**Given** a CAD row with `cd` `2026-Dec-27 10:02`:
- The UI shows "Dec 27 10:01 ≈UTC" (or 10:02 TDB with an "≈ UTC" note), and the tooltip explains TDB.

### AC-NEO-04: Missing Torino is not zero

**Given** a Sentry object without `ts_max`:
- The Torino column shows "—".

### AC-NEO-05: Unconfirmed objects are labeled

**Given** Scout returns objects:
- The panel shows the banner "Unconfirmed: these orbits are preliminary and often change or disappear.", and each row shows its `arc` and `nObs`.

### AC-NEO-06: A fireball without a location gets no marker

**Given** a fireball record with `lat: null`:
- It appears in the list with "Location not reported", and no map marker is drawn for it.
