# Build the Deep Space console

## Summary

Build `/consoles/deep-space`, the dashboard's window past the Moon:

- `dsn-now`, "Who's phoning home": which Deep Space Network dish is talking to which spacecraft right now
- `deep-space-distances`, "Where are they now": distance and one-way light-time from JPL Horizons, including Voyager 1 beyond one light-day
- `deep-space-spotlight`, the Observatory Spotlight: curated landmark images, starting with Roman's first seven
- `deep-space-mars`, Mars Today: the newest raw rover images
- `deep-space-exoplanets`: the exoplanet census

Every source is keyless. Two of them, the DSN XML feed and the Mars raw-image feed, are undocumented public feeds, so validation is strict and failure copy is clear.

## Before you start

- Phase 0 and Overview Part A are complete. fast-xml-parser is installed (the Earth plan adds it); if Earth isn't built yet, install it here after reading its docs.
- Read `deep-space/PRD.md`, `deep-space/CONTENT.md`, and `deep-space/CONTRACT.md`, including the parser requirement in §1 (`preserveOrder: true`).
- Next.js docs (`node_modules/next/dist/docs/app/`):
  - `getting-started/images.md` (`remotePatterns` for `www.nasa.gov` and `mars.nasa.gov`)
  - `guides/streaming.md`
- Library docs: fast-xml-parser (`XMLParser` options `preserveOrder`, `ignoreAttributes`, `parseAttributeValue`).

## Structure and data flow

```text
lib/sources/
  dsn/feed.ts                     ordered XML → stations with their dishes (siblings grouped by order)
  dsn/config.ts                   site, dish, and spacecraft name maps (case-insensitive)
  dsn/format.ts                   data-rate formatting, placeholder rules, local time and day/night
  horizons/observer.ts            parse result text between $$SOE and $$EOE; light-time math
  exoplanets/tap.ts               JSON rows and VOTable error detection
  mars/raw.ts                     raw-image feed validation per rover
lib/server/sources/
  dsn.ts  horizons.ts  exoplanets.ts  mars.ts
app/panels/
  dsn-now/  deep-space-distances/  deep-space-spotlight/{manifest.ts,…}  deep-space-mars/  deep-space-exoplanets/
app/consoles/deep-space/{page.tsx, summary.ts}
public/assets/mission-patches/{deep-space.webp, observatory-spotlight.webp}
public/assets/deep-space-icons/{dish-idle.png, no-raw-images.png, dsn-dish-marker.png, dsn-dish-marker@2x.png}
```

- **DSN** is fetched as text (`fetchSource` text mode) and parsed in `select` with fast-xml-parser (`preserveOrder: true`) into a compact typed structure. Revalidate 30 s; tag `dsn-now`.
- **Config** has its own tag (`dsn-config`, 86,400 s). If it fails while the feed succeeds, show raw codes with a note.
- **Horizons** makes one request per spacecraft, **sequentially** (Horizons documents 503 on overload), each cached for 86,400 s under `horizons-range-{id}`. A cold render makes 10 requests once a day.
- **Spotlight** is typed data in the repo; the browser loads images from NASA's URLs.
- **Mars:** two feeds (Perseverance and Curiosity), 20 s timeout, 3,600 s.
- **Exoplanets:** three TAP queries, 86,400 s each.

## Build order

### Step 1: Register sources and fixtures

- **Harness:** `DSN_FEED_URL`, `DSN_CONFIG_URL`, `HORIZONS_API_URL`, `EXOPLANET_TAP_URL`, and `MARS_RAW_FEED_URL`. Default replies are valid empties:
  - DSN: a `<dsn>` with three stations and no dishes;
  - config: sites only;
  - Horizons: a JSON `result` with a header and one row;
  - TAP: `[{"n":0}]`;
  - Mars: `{"images":[]}`.
- **Fixtures,** from the CONTRACT examples:
  - a DSN feed with `JWST`, `VGR1` on two dishes, `DSN`, `TEST`, and a `windSpeed=""`;
  - a config with `jno` → "Juno";
  - Horizons results for Voyager 1 (173.478 au) and a 172.0 au variant;
  - a Horizons "No ephemeris for target" error;
  - a TAP VOTable error body (`ORA-00904`);
  - Mars feeds for both rovers.
- **Politeness:** `dsn` 30 s; `horizons` 86,400 s (timeout 20 s); `exoplanets` 86,400 s; `mars-raw` 3,600 s (timeout 20 s).
- **Done when:** the harness serves every path.

### Step 2: DSN parsing (unit tests first)

- `dsn/feed.ts`:
  - `new XMLParser({ preserveOrder: true, ignoreAttributes: false, parseAttributeValue: false })`;
  - walk `<dsn>` children in order: each `<station>` opens a group, and each following `<dish>` joins the most recent station;
  - `<timestamp>` ends the feed.
  - **Schema errors:** no `<station>`, a dish before any station, or missing required attributes (`name`, `activity`, signal `active`).
  - Keep attribute values as strings and parse them yourself: `timeUTC` in ms, `timeZoneOffset` in ms, `dataRate` in bits per second, and `windSpeed` may be `""`.
- `dsn/format.ts`:
  - placeholder targets `DSN` and `TEST` (and `id="99"`) aren't spacecraft;
  - `-1` ranges are never displayed;
  - show active signals only;
  - data rate to 3 significant figures in kbps or Mbps, with an active uplink at 0 shown as "carrier";
  - complex local time from `timeZoneOffset`.
  - Day or night at each complex needs the complex's coordinates. Check whether `config.xml` carries them. If it doesn't, add constants for Goldstone, Madrid, and Canberra with a cited NASA source in a code comment, and compute the Sun's altitude with the Sun console's terminator helper.
- `dsn/config.ts`: a case-insensitive spacecraft map (`JNO` ↔ `jno`) and dish type labels (`70M` → "70 m", `34M` → "34 m", `34MHEF` → "34 m (high efficiency)").
- Unit tests for the logic halves of AC-DSP-01 (placeholders), AC-DSP-02 (no "−1"), and AC-DSP-03 (case-insensitive names), plus the grouping order and the schema failures.
- **Done when:** the unit tests pass.

### Step 3: `dsn-now`

- Three complex cards per `deep-space/CONTENT.md`:
  - header: name, location, local time with the UTC offset, and day or night with a glyph plus the word;
  - dish rows: dish and type, spacecraft friendly name (or the code plus "unknown spacecraft code"), signals with arrow and word ("↓ Downlink K-band 28 Mbps"), activity, and pointing;
  - placeholder dishes show their activity plus "no spacecraft";
  - idle dishes show `dish-idle.png` at 32 px with "Idle";
  - rows expand on click.
- Header line: "Tracking N spacecraft right now · NASA Deep Space Network · Updated {time}". N counts distinct real spacecraft only.
- **States:**
  - empty: "No spacecraft being tracked at this moment";
  - error: "DSN Now feed unavailable (HTTP 503)." with a link to NASA's DSN Now page;
  - config failure alone: `ready` with raw codes and "Spacecraft names unavailable".
- **Done when:** AC-DSP-01, 02, and 03 pass in e2e, plus the config-failure and schema-error tests.

### Step 4: Where are they now (Horizons)

- `horizons/observer.ts`:
  - require the `$$SOE` and `$$EOE` markers, a header line containing `delta` and `deldot`, and a `Target body name:` line containing the expected spacecraft name;
  - read the first row (UT date, `delta` in au, `deldot` in km/s);
  - Horizons error text inside `result` → `schema` with an excerpt.
  - Math: light-time in seconds = `delta × 499.004784`; km = `delta × 149,597,870.7`; one light-day = 173.145 au.
- `horizons.ts` holds the curated list (10 IDs verified in the CONTRACT table: −31, −32, −98, −49, −61, −96, −255, −144, −159, −170). Fetch **sequentially** with `for … of` plus `await`, never `Promise.all`. Each request uses `START_TIME` = today (UTC) and `STOP_TIME` = tomorrow, with the URL encoding of quotes from CONTRACT §3.
- Panel:
  - a log ruler from 0.01 to 200 au with reference marks (1 au, Jupiter about 5 au, Pluto's mean about 39.5 au, 1 light-day);
  - a table with distance, signal travel time, and trend (receding or approaching from the sign of `deldot`);
  - the milestone badge "Beyond one light-day", from data only;
  - a per-row "Unavailable" on failure; all rows failing → panel error;
  - a caption about 00:00 UTC.
  - Formats per CONTENT copy rules (light-time: seconds with one decimal under 1 min, `m min s s` under 1 h, otherwise `h h m min`).
- **Done when:** AC-DSP-04 passes (173.478 → "24 h 3 min" plus the badge; 172.0 → no badge), and a unit test checks Voyager 1's light-time against the CONTRACT value (24 h 2 min 46 s) within 1 s.

### Step 5: Observatory Spotlight

- `app/panels/deep-space-spotlight/manifest.ts`: the `SpotlightEntry` type and the eight Roman entries exactly as in CONTRACT §4 (IDs, verbatim credits, article slugs, sizes, APOD dates 2026-12-08 and 2026-12-10).
  - Write the `summary` (at most 2 sentences) and the `alt` text (at most 200 characters) from the caption facts listed there.
  - `addedOn` is the commit date.
  - Beta Carinae is a **video** entry: find a poster still on NASA's article page, or use a text card.
- Add `www.nasa.gov` to `images.remotePatterns` and use `next/image` to resize the 0.9–2.7 MB originals (read `getting-started/images.md`).
- Carousel:
  - newest release first;
  - a large image (`object-fit: contain`) and a thumbnail strip (`cover`);
  - arrow keys move between slides;
  - title, release date, mission, summary, verbatim credit, and "Read NASA's article ↗";
  - "Featured on APOD {date} ›" links to `/panels/apod?apod=YYYY-MM-DD`;
  - the header has the `First light` chip;
  - the footer reads "Spotlight curated by Space Junk · Updated {date}".
- Image failure becomes a text card with title, credit, summary, and link, and no broken-image icon (AC-DSP-05).
- **Link check:** add `scripts/check-spotlight-links.mjs`, which sends a HEAD request to every `src` and `articleUrl` and exits non-zero on any non-200. Run it manually before each release, or from a weekly scheduled GitHub Action if you set up CI. Never run it on page load.
- **Done when:** AC-DSP-05 passes, and the link check passes against the live URLs once.

### Step 6: Mars Today

- **First,** inspect one real response per rover through the dev server. Record the allowed `sample_type` values in CONTRACT §6, then decide whether to filter thumbnails and subframes (prefer `Full`).
- `mars/raw.ts` validates the top-level keys and the image keys listed in the contract. `date_taken_utc` has no zone, so append `Z`. Curiosity image files use the `-thm` and `-br` suffixes.
- Panel:
  - two columns, each with the sol, six thumbnails (`small`), and instrument, sol, and UTC time on hover or focus;
  - a lightbox showing the `large` image with caption and credit "NASA/JPL-Caltech", with arrow keys and Esc;
  - the label "Raw images: unprocessed and uncalibrated, as received from Mars.";
  - never "live".
  - Per-rover empty and error states are independent. Add `mars.nasa.gov` to `remotePatterns`.
- **Done when:** ready, per-rover empty, and per-rover error tests pass, and the lightbox keyboard test passes.

### Step 7: Exoplanet census

- `exoplanets/tap.ts` builds the three ADQL queries exactly as verified (total, by method, by year ≥ 2024), with `format=json`.
  - A VOTable XML body with `QUERY_STATUS` `ERROR` → `schema` with the Oracle message.
  - Never query `rowupdate` or `releasedate` on `pscomppars`.
- Panel:
  - the big number;
  - a horizontal bar chart by method, with a text table;
  - "Discovered in {year} so far: N" with the two prior years;
  - one-sentence explainers for transit and radial velocity.
- **Done when:** ready, per-query failure, and VOTable-error tests pass.

### Step 8: Console page and Overview integration

- `app/consoles/deep-space/page.tsx`: the `deep-space/CONTENT.md` layout (DSN 12; distances 6 + spotlight 6; Mars 6 + exoplanets 6). The attribution footer lists NASA DSN Now, JPL Horizons, the NASA Exoplanet Archive (Caltech/IPAC), NASA/JPL-Caltech raw images, and per-image Spotlight credits.
- **Overview Part B:**
  - `summary.ts`: the primary source is DSN ("Tracking N spacecraft right now"); lines are "Voyager 1: signal takes 24 h 3 min to reach us" (from Horizons) and "Spotlight: Roman's first images";
  - add the tile;
  - fill the Overview's eighth tile slot with the Spotlight teaser (a thumbnail of the newest entry plus the `First light` chip, linking to the spotlight panel), as `overview/CONTENT.md` describes;
  - set `shipped: true`.
- **Assets:**
  - `mission-patches/deep-space.webp` and `observatory-spotlight.webp` (A);
  - `deep-space-icons/dish-idle.png` and `no-raw-images.png` (C);
  - `deep-space-icons/dsn-dish-marker.png` with `@2x` (E), only if you build the optional complexes map;
  - the 16 px glyphs (`uplink`, `downlink`, `light-time`, `spacecraft`, `rover`, `exoplanet`, `telescope`, `milestone`).
- **Done when:** Deep Space appears in the navigation, and AC-OVR-01 passes. The 30 s DSN cache window holds even though the home page refreshes every 30 s.

### Step 9: Promote and clean up

- Promote `deep-space/CONTRACT.md` (with the verified `sample_type` values and the `vid_urls` note if any), fold the chips into `DESIGN.md`, add a Spotlight review reminder to `todo/README.md` (`addedOn` plus 90 days), and delete `todo/deep-space/`.

## Panel states

From `deep-space/CONTRACT.md`:

| Panel | `ready` | `empty` | `error` and special cases |
|---|---|---|---|
| `dsn-now` | ≥ 1 dish under ≥ 1 station | Valid feed, no dish has a spacecraft target | request, http, parse (XML), schema. Config failure alone → ready with raw codes and a note. |
| `deep-space-distances` | ≥ 1 spacecraft parsed | — | Per-row "Unavailable"; all failing → panel error |
| `deep-space-spotlight` | Manifest has ≥ 1 entry | — | Image failure → text card (not a panel error) |
| `deep-space-mars` | Per rover: ≥ 1 image | Rover feed valid, 0 images | Per-rover inline errors |
| `deep-space-exoplanets` | Total and methods parsed | — | Per query; a VOTable error → `schema` with the message |

## Test plan and defaults

- **Unit:** DSN grouping by order, placeholders, `-1` suppression, rate formatting, case-insensitive names, schema failures; the Horizons text parser, error detection, and light-time math; TAP error detection; Mars validation; manifest completeness (every entry has `alt`, `credit`, and `articleUrl`).
- **E2E:** AC-DSP-01 to AC-DSP-05, config-only failure, per-rover Mars states, exoplanet failures, tile states and the Spotlight teaser, no-added-load.
- **Defaults:** DSN 30 s; Horizons daily at 00:00 UTC, sequential; Mars 6 images per rover, hourly; exoplanets daily; Spotlight newest first.
