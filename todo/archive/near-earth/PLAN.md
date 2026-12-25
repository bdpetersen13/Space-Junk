# Build the Near-Earth console

## Summary

Build `/consoles/near-earth`: what passes close to Earth, and what astronomers are watching. It has:

- `neows`, the shipped panel, re-pointed from NASA NeoWs to JPL CAD and retitled **Close approaches**
- `neo-ruler`, a log-scale "how close is close"
- `neo-apophis`, the countdown to 13 April 2029
- `neo-sentry`, Impact Risk Watch
- `neo-scout`, fresh unconfirmed discoveries
- `neo-fireballs`, bright meteors
- an SBDB object drawer

**Decision (2026-12-20): option B.** The migration removes `NASA_API_KEY`, the project's only credential. After step 2 the project has **zero credentials** and never calls `api.nasa.gov`.

Steps 1–3 (the migration) are small and independent of the rest of the console, so they can ship any time after Phase 0, even before the Sun console. Do that if you want every later plan to assume zero credentials.

## Before you start

- Phase 0 is complete. Overview Part A is needed only from step 4 on.
- Read `near-earth/PRD.md`, `near-earth/CONTENT.md`, and `near-earth/CONTRACT.md`, plus the root `CONTRACT.md` NeoWs section (the states you must preserve).
- Read the current `app/panels/neows/` code and `tests/e2e/neows.spec.ts`:
  - the data layer reads `NASA_API_KEY` and `NEOWS_API_URL` and uses a 7-day band starting today;
  - the UI has a compact approach table, an expanded "full measurements" view, an `EMPTY SKY` notice, and a `DATA PAUSED` rate-limit notice.
- Next.js docs (`node_modules/next/dist/docs/app/`):
  - `getting-started/route-handlers.md` and `api-reference/functions/generate-static-params.md` (the SBDB route)
  - `guides/environment-variables.md` (for removing the variable cleanly)

## Structure and data flow

```text
lib/sources/jpl/                  pure, unit-tested
  ssd.ts                          shared: signature check, fields → column index by name, string → number parsing, drop counting
  cad.ts                          rows → approaches; TDB → ≈UTC; au → km and LD; H → size range; PHA set join
  sentry.ts  scout.ts  fireball.ts  sbdb.ts
lib/server/sources/jpl-ssd.ts     getCad60d, getCadPha60d, getApophis, getSentry, getScout, getFireballs, getSbdb
app/panels/
  neows/                          re-pointed: data.ts uses jpl-ssd.ts; title "Close approaches"
  neo-ruler/  neo-apophis/  neo-sentry/  neo-scout/  neo-fireballs/
app/api/neo/sbdb/[des]/route.ts   ISR 86,400 s, generateStaticParams() → []
components/console/object-drawer.client.tsx   reused from Orbit (build it here if Orbit hasn't shipped)
app/consoles/near-earth/{page.tsx, summary.ts}
public/assets/near-earth-icons/{fireball.png, quiet-atmosphere.png}
```

- **Shape rules:** all JPL SSD APIs share `signature` plus (for lists) `fields` and `data`. Columns are read **by name** from `fields`, never by position. Values are strings that you parse explicitly. A bad numeric value drops that row and counts it; more than 10% dropped is a panel `schema` error.
- **CAD empty results** are only `{ signature, count: 0 }`, with no `fields` or `data` (verified 2026-12-20). That's a valid `empty`.
- **Cache:**
  - CAD 3,600 s (`jpl-cad-60d`, `jpl-cad-pha-60d`), Apophis 86,400 s (`jpl-cad-apophis`);
  - Sentry 21,600 s (one full request, reduced to the top 10 plus the count);
  - Scout 3,600 s; fireballs 21,600 s;
  - SBDB per object 86,400 s through the route.
- **The ruler and the Apophis card reuse CAD results.** No extra requests.

## Build order

### Step 1: JPL SSD adapter and the CAD parser (unit tests first)

- Harness: add `JPL_SSD_BASE_URL` (prefix `/jpl/`). The default reply is `{"signature":{"version":"1.5","source":"NASA/JPL SBDB Close Approach Data API"},"count":0}`.
- Politeness: `jpl-ssd` minimum 3,600 s (Sentry and fireballs use 21,600 s; SBDB 86,400 s), timeout 8 s. HTTP 503 is `http` with the detail "JPL SSD service temporarily unavailable (HTTP 503)". Don't retry automatically inside the window.
- `ssd.ts`:
  - `columns(fields, required[])` returns a name → index map, or `schema` if a required name is missing;
  - check `signature.version` against the CONTRACT value: a mismatch logs a warning, and parsing continues only if every required field is present.
- `cad.ts`:
  - parse `cd` as **TDB**; ≈UTC = TDB − 69.184 s;
  - km = au × 149,597,870.7; LD = km ÷ 384,400;
  - diameter: CAD `diameter` (km, "measured") when present, else D = 1329 ÷ √p × 10^(−H/5) for p = 0.25 and 0.05, labeled "est.";
  - trim `fullname`;
  - the PHA join: flag a row when its `des` is in the `pha=true` result set.
- `jpl-ssd.ts`:
  - `getCad60d()`: `dist-max=10LD&date-min=now&date-max=%2B60&diameter=true&fullname=true&sort=date`;
  - `getCadPha60d()`: the same window with `pha=true`;
  - `getApophis()`: CONTRACT §1.
- Unit tests:
  - `fields` reordered (AC-NEO-02 logic);
  - the `count: 0` empty shape;
  - `count > 0` with `fields` missing → `schema`;
  - TDB → UTC on `2026-Dec-27 10:02` (AC-NEO-03 logic);
  - H 29.405 → about 3.5–7.8 m;
  - the PHA join;
  - the 10% drop rule.
- **Done when:** the unit tests pass. No UI changes yet.

### Step 2: Re-point `neows` to CAD and delete the credential (shippable alone)

- `app/panels/neows/data.ts`:
  - replace the NeoWs fetch with `getCad60d()` plus `getCadPha60d()`;
  - remove the key read and the `NEOWS_API_URL` usage;
  - remove the `rateLimitCode: "OVER_RATE_LIMIT"` path;
  - keep `neoCacheTag` semantics by pointing Retry (`actions.ts`) at the new tags.
  - The PHA call failing alone is not a panel error: the panel stays `ready`, without chips, and shows the footer note "PHA flags unavailable" (AC-NEO-07).
- `app/panels/neows/panel.tsx` and the expanded page, per `near-earth/CONTENT.md` ("What changes for the shipped `neows` panel"):
  - title "Close approaches";
  - the label "Next 60 days · within 10 LD" replaces the date band;
  - columns: object, date (≈UTC with a TDB tooltip), distance (LD plus km, with the uncertainty band in a tooltip and `±` inline when the band is wider than 10%), speed (km/s), size (measured or est.), and a `PHA` chip;
  - compact view shows 5 rows; expanded view shows all rows plus min and max distance, `v_inf`, and `t_sigma_f`;
  - empty copy: "No asteroids predicted within 10 lunar distances in the next 60 days." (`all-clear.png`);
  - a JPL HTTP 429 → the generic `rate_limit` state with "JPL rate limit reached" (`rate-limit.png`), never the empty copy.
  - The `data-panel="neows"` ID, the `/panels/neows` route, and the `?apod=` link preservation stay.
- **Delete `NASA_API_KEY` everywhere:**
  - `.env.example` (drop the line);
  - `app/panels/neows/data.ts`;
  - `tests/e2e/neows.spec.ts` and the harness (`NASA_API_KEY`, `NEOWS_API_URL`);
  - `AGENTS.md`: "NASA API key — server-side env var only" becomes "No credentials. If one is ever added, it is a server-only environment variable and never reaches client code". The "Never" lines about the NASA key become "Never inline, comment, or expose any credential to client code". The "Data" line drops "with NASA key".
  - Then run `git grep -n "NASA_API_KEY\|NASA_API_Key\|api.nasa.gov"`: it must return nothing outside history and `todo/`.
- **Rewrite `tests/e2e/neows.spec.ts`** against CAD fixtures, keeping every applicable state: ready (compact and expanded), empty, request (disconnect), HTTP, parse, schema, and `rate_limit` on 429. Add AC-NEO-01 (no key, only `/cad.api` requests) and AC-NEO-07 (PHA chips and the PHA failure).
- Update the root `CONTRACT.md`: replace the NeoWs section (§2) with `near-earth/CONTRACT.md` §1, per CONTRACT §6.
- **Done when:**
  - all checks pass;
  - `git grep` is clean;
  - you've removed `NASA_API_KEY` from the Vercel project's environment variables (a manual step for you; the agent can't do it) and from your local `.env.local` (edit it yourself; the agent must not read it).

### Step 3: Confirm zero credentials end to end

- Start the production build with an empty environment (`env -i PATH="$PATH" npm start` after `npm run build`) and load `/`. Every panel must reach a non-error state against the mock, or show its normal upstream error against the real providers. Nothing may fail with "credentials are missing".
- Update `todo/README.md` (Credentials) to record that the project has zero credentials as of this commit.
- **Done when:** the empty-environment smoke test passes.

### Step 4: Apophis countdown and the distance ruler

- **`neo-apophis`:**
  - from `getApophis()`: the date, "21:46 TDB (≈ 21:45 UTC)", "≈ 38,000 km from Earth's center: inside the geostationary belt" (computed from `dist`), speed from `v_rel`, and H 19.09;
  - a diameter only if SBDB `phys_par` has `diameter`;
  - the countdown is a client `Countdown` in days, switching to hours under 3 days (reuse the Launches & Crew component, or build its day mode here);
  - the "no impact risk in 2029" sentence appears only with a linked NASA or JPL source, or is omitted;
  - a missing Apophis row → `schema` (the row is expected); the countdown keeps working from the last cached value.
- **`neo-ruler`:**
  - a log scale from 100 km to 10 LD;
  - fixed ticks for ISS 420 km, GEO 35,786 km, Moon 384,400 km (1 LD), 5 LD, and 10 LD;
  - approach dots with constant size, labeled with designation and date;
  - Apophis as a dashed outline dot at about 38,000 km;
  - the caption about distances from Earth's center;
  - a visually hidden table equivalent;
  - hovering a dot highlights its table row and the reverse.
  - With zero approaches, draw the reference-only ruler with the empty note. A CAD error keeps the reference marks and adds an inline error.
- **Done when:** the ready, empty, and error tests pass for both panels, and AC-NEO-03 passes in e2e.

### Step 5: Impact Risk Watch and Fresh Discoveries

- **`neo-sentry`:**
  - one request (`sentry.api`, 597 KB);
  - reduce inside the cache to the `count` plus the top 10 by `ps_cum` (about 3 KB);
  - fields per CONTRACT §2;
  - `ts_max` may be absent and renders "—" (AC-NEO-04);
  - "1 in N" = round(1 ÷ `ip`) to 2 significant figures, with the raw value in a tooltip;
  - "few recent observations" when `last_obs` is more than 10 years old.
  - The plain explainer comes first. The data-driven sentence ("Highest cumulative Palermo value right now: {v} ({des}, possible impact year {range}). None above 0.") is generated, never hard-coded.
- **`neo-scout`:**
  - the summary request;
  - numbers arrive as strings or numbers, so coerce each one;
  - default filter `neoScore ≥ 50` with a "Show all" toggle, sorted by `neoScore` descending;
  - the banner "Unconfirmed: these orbits are preliminary and often change or disappear." (AC-NEO-05);
  - "Scout run {lastRun}";
  - with the filter on and nothing passing: "No high-likelihood NEO candidates right now".
- **Done when:** AC-NEO-04 and AC-NEO-05 pass, plus the error tests.

### Step 6: Fireballs and the SBDB drawer

- **`neo-fireballs`:**
  - `fireball.api?limit=10`;
  - signed latitude and longitude from the `*-dir` fields;
  - `vel` and location fields may be `null`;
  - a mini flat map (Phase 0 map base) with `fireball.png` markers, plus the list;
  - a record without a location gets "Location not reported" and no marker (AC-NEO-06);
  - empty → `quiet-atmosphere.png`.
- **SBDB:**
  - `app/api/neo/sbdb/[des]/route.ts`: validate `des` (letters, digits, and spaces, URL-decoded, at most 40 characters; anything else → 404 with no upstream call); `revalidate = 86400`; `generateStaticParams() → []`; never throw (return a typed error payload).
  - The drawer (shared `ObjectDrawer`) shows orbit class, NEO and PHA flags, MOID, H (± sigma), diameter when known, observations and arc, last observation, orbit solution, and a link to the JPL SBDB page. Opened from any table row.
- **Done when:** AC-NEO-06 passes, plus drawer open and close by keyboard, and the SBDB route's 404 and error-payload tests.

### Step 7: Console page and Overview integration

- `app/consoles/near-earth/page.tsx`: the `near-earth/CONTENT.md` layout (`neows` 8 + Apophis 4; ruler 12; Sentry, Scout, and fireballs at 4 each). The attribution footer reads "Data: NASA/JPL CNEOS and Solar System Dynamics (CAD, Sentry, Scout, Fireball, SBDB)".
- **Overview Part B:**
  - `summary.ts`: the primary source is CAD ("2026 YP · 1.41 LD · Dec 27"); lines are "N objects within 10 LD in 60 days" and "Apophis 2029: N days";
  - add the tile;
  - remove `neows` from the home "Panels" section and move its home tests to `/consoles/near-earth`;
  - set `shipped: true`.
- **Assets:**
  - `near-earth-icons/fireball.png` (B) and `quiet-atmosphere.png` (C);
  - the 16 px glyphs (`asteroid`, `lunar-distance`, `palermo`, `discovery`, `fireball`, `countdown`);
  - the CSS chips `PHA`, `Unconfirmed`, and `est.`;
  - the patch reuses `near-earth-objects.webp`.
- **Done when:** Near-Earth appears in the navigation, and AC-OVR-01 passes. The Overview timeline (Part C2) can now use CAD approaches ≤ 5 LD.

### Step 8: Promote and clean up

- Promote the rest of `near-earth/CONTRACT.md` into the root contract (§1 was promoted in step 2), fold the chips and the ruler into `DESIGN.md`, and delete `todo/near-earth/`.

## Panel states

From `near-earth/CONTRACT.md`:

| Panel | `ready` | `empty` | `error` and special cases |
|---|---|---|---|
| `neows` (Close approaches) | ≥ 1 row within 10 LD / 60 days | `count: 0` (no `fields` or `data`) | request, http (including 503), parse, schema, `rate_limit` (429 only). PHA call failing alone → `ready` without chips plus a footer note. |
| `neo-ruler` | Reuses CAD; reference marks plus approaches | Reference-only ruler plus the empty note | CAD errors: reference marks kept, plus an inline error |
| `neo-apophis` | Apophis row present | — (absence is `schema`) | The countdown continues from the last cached value |
| `neo-sentry` | `count` ≥ 1 | Valid `count: 0` | request, http, parse, schema |
| `neo-scout` | ≥ 1 object passing the filter | Zero objects, or none ≥ 50 with the filter on | request, http, parse, schema |
| `neo-fireballs` | ≥ 1 record | Valid `count: 0` | request, http, parse, schema |

## Test plan and defaults

- **Unit:** column-by-name reading, the empty-shape rule, TDB conversion, unit conversions, the H-to-diameter range, the PHA join, the drop threshold, the Sentry reduction and "1 in N", Scout coercion, fireball sign handling, SBDB `phys_par` lookup.
- **E2E:** AC-NEO-01 to AC-NEO-07, the rewritten `neows` state suite, ruler and Apophis states, the drawer keyboard flow, tile states, and no-added-load. Plus the empty-environment smoke test (step 3).
- **Defaults:**
  - CAD window: next 60 days within 10 LD;
  - compact `neows` shows 5 rows;
  - Scout filter `neoScore ≥ 50`;
  - fireballs: last 10;
  - Overview timeline threshold 5 LD (PRD open question 1, recommended value);
  - comets excluded for now (PRD open question 2).
