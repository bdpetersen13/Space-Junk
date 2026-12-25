# Deep Space Console — Data Source Contract

Status: proposed contract for the Deep Space console. Checked live on 2026-12-19 and 2026-12-20. The APOD section of the root `CONTRACT.md` stays authoritative for `apod`. Shared rules in `todo/README.md` apply.

## Shared rules for this console

- All sources are keyless and fetched server-side, except images (Roman press images, rover raw images), which the browser loads from NASA's URLs.
- Add `www.nasa.gov` and `mars.nasa.gov` to `images.remotePatterns` if `next/image` resizes these images (recommended: Roman images are 0.9–2.7 MB).
- **Test overrides:** `DSN_FEED_URL` (default `https://eyes.nasa.gov/dsn/data/dsn.xml`), `DSN_CONFIG_URL` (default `https://eyes.nasa.gov/dsn/config.xml`), `HORIZONS_API_URL` (default `https://ssd.jpl.nasa.gov/api/horizons.api`), `EXOPLANET_TAP_URL` (default `https://exoplanetarchive.ipac.caltech.edu/TAP/sync`), `MARS_RAW_FEED_URL` (default `https://mars.nasa.gov/rss/api/`).

## 1. DSN Now feed

- **Endpoint:** `GET {DSN_FEED_URL}` (`text/xml`, CORS `*`, about 7 KB). The feed behind NASA's DSN Now page, which states that its data updates about every 5 seconds from the ground stations.
- **Documentation status:** **undocumented.** There is no published schema or terms page for the XML. Treat it as best-effort: strict validation, a clear failure state, and a link to [DSN Now](https://eyes.nasa.gov/apps/dsn-now/dsn.html). Its page has shown maintenance notices in the past.
- **Structure (verified 2026-12-20):** root `<dsn>` containing, for each complex, a `<station>` element followed by its `<dish>` elements (siblings, not children), then a final `<timestamp>`. Group dishes under the most recent preceding `<station>`.
- **Parser requirement:** because grouping depends on document order across different tag names, use an order-preserving XML parser. Candidate: `fast-xml-parser` with `{ preserveOrder: true, ignoreAttributes: false, parseAttributeValue: false }` (confirmed in its docs 2026-12-20: ordered arrays of `{ tagName: [...children], ":@": { attributes } }`). Its default mode groups siblings by tag name and would lose the station-to-dish order. Parse attribute values yourself (they stay strings).
  - `<station name="gdscc" friendlyName="Goldstone" timeUTC="1797745716000" timeZoneOffset="-28800000.0"/>`: `timeUTC` in ms since epoch; `timeZoneOffset` in ms.
  - `<dish name="DSS26" azimuthAngle="133" elevationAngle="58" windSpeed="0" isMSPA="false" isArray="false" isDDOR="false" activity="Spacecraft Telemetry, Tracking, and Command">` containing zero or more:
    - `<upSignal active="true" signalType="data" dataRate="0" frequency="0" band="S" power="0.1" spacecraft="JWST" spacecraftID="-170"/>`
    - `<downSignal active="true" signalType="data" dataRate="28000000" frequency="0" band="K" power="-91" spacecraft="JWST" spacecraftID="-170"/>`
    - `<target name="JWST" id="170" uplegRange="-1" downlegRange="-1" rtlt="-1"/>`
  - `windSpeed` may be an empty string (seen on DSS14).
- **Verified content (2026-12-20):** targets included `JWST`, `MMS3`, `CAPS`, `JNO`, `MRO`, `VGR1` (two dishes), `SOHO`, `NHPC`, plus placeholders `DSN` (4) and `TEST`. Activities included "DSN Very Long Baseline Interferometry" and "Engineering Upgrades".
- **Rules:**
  - Placeholder targets `DSN` and `TEST` (and `id="99"`) are not spacecraft. Exclude them from the "tracking N spacecraft" count; show the dish's activity instead.
  - `uplegRange`, `downlegRange`, and `rtlt` are `-1` for most targets. Treat `-1` as "not reported" and never display it. Distances come from Horizons (section 3).
  - `dataRate` is bits per second (`28000000` → 28 Mbps). `frequency="0"` means not reported.
  - Show only signals with `active="true"`.
- **Cache:** revalidate 30 s; tag `dsn-now`. The dashboard's 30-second refresh then shows at most a 60-second-old view.

## 2. DSN configuration (names and dish types)

- **Endpoint:** `GET {DSN_CONFIG_URL}` (`text/xml`, 19 KB).
- **Structure (verified):** `<site name="mdscc" friendlyName="Madrid">` (also `gdscc` Goldstone, `cdscc` Canberra) containing `<dish name="DSS63" friendlyName="DSS 63" type="70M">` (types seen: `70M`, `34M`, `34MHEF`). `<spacecraft name="jwst" explorerName="…" friendlyName="James Webb Space Telescope">` entries (168 found). Spacecraft `name` is **lower case**; the feed uses upper case (`JWST`), so match case-insensitively.
- **Examples (verified):** `ace` → "Advanced Composition Explorer", `caps` → "CAPSTONE", `dsco` → "Deep Space Climate Observatory (DSCOVR)", `eurc` → "Europa Clipper", `em3` → "Human Space Flight: Artemis III", `escb`/`escg` → "ESCAPADE Blue"/"ESCAPADE Gold", `cgo` → "Carruthers Geocorona Observatory".
- **Type labels:** `70M` → "70 m", `34M` → "34 m", `34MHEF` → "34 m (high efficiency)".
- **Cache:** revalidate 86,400 s; tag `dsn-config`. If config fails but the feed succeeds, show the raw codes with the note "Spacecraft names unavailable".

## 3. JPL Horizons (distances and light-time)

- **Endpoint:** `GET {HORIZONS}?format=json&COMMAND='{id}'&OBJ_DATA='NO'&MAKE_EPHEM='YES'&EPHEM_TYPE='OBSERVER'&CENTER='500@399'&START_TIME='{YYYY-MM-DD}'&STOP_TIME='{YYYY-MM-DD+1}'&STEP_SIZE='1d'&QUANTITIES='20'` (URL-encode the quotes as `%27`).
- **Response (verified):** JSON `{ "signature": { "source": "NASA/JPL Horizons API", "version": "1.2" }, "result": "<fixed-width text>" }`. `result` contains a `Target body name:` line, a column header line containing `delta` and `deldot`, and rows between `$$SOE` and `$$EOE`: ` 2026-Dec-20 00:00     173.478124970796  12.0980743`. Columns: date (UT), `delta` (au, observer range), `deldot` (km/s, range rate; positive = receding).
- **Parsing:** read the first row after `$$SOE`. Require the header line to contain `delta` and `deldot`. A missing `$$SOE`, or a target name line that doesn't contain the expected spacecraft name, is a `schema` error. Horizons error text (for example "No ephemeris for target") inside `result` is also a `schema` error, with the message excerpted.
- **Spacecraft IDs (all verified 2026-12-20; distance from Earth at 00:00 UT):**

| Spacecraft | `COMMAND` | `delta` (au) | `deldot` (km/s) | One-way light-time |
|---|---|---|---|---|
| Voyager 1 | `-31` | 173.478124970796 | +12.098 | 24 h 2 min 46 s |
| Voyager 2 | `-32` | 145.483280365321 | +24.138 | 20 h 9 min 57 s |
| New Horizons | `-98` | 67.2547250761139 | +23.997 | 9 h 19 min 20 s |
| Lucy | `-49` | 6.07601139234632 | −12.383 | 50 min 32 s |
| Juno | `-61` | 4.75389887232744 | −25.050 | 39 min 32 s |
| Parker Solar Probe | `-96` | 1.44642662953066 | +23.968 | 12 min 2 s |
| Psyche | `-255` | 1.37424110112488 | −11.782 | 11 min 26 s |
| Solar Orbiter | `-144` | 0.58821350175321 | +2.380 | 4 min 54 s |
| Europa Clipper | `-159` | 0.10938661617034 | +12.058 | 54.6 s |
| James Webb Space Telescope | `-170` | 0.01138151698756 | +0.0015 | 5.7 s |

- **Conversions:** light-time (s) = `delta` × 499.004784 (1 au = 149,597,870.7 km; c = 299,792.458 km/s); km = `delta` × 149,597,870.7. **One light-day = 173.145 au.**
- **Cache:** one request per spacecraft, revalidate 86,400 s, tag `horizons-range-{id}`. Requests are sequential, not parallel; Horizons documents 503 for overload.
- **Docs:** [Horizons API](https://ssd-api.jpl.nasa.gov/doc/horizons.html)

## 4. Observatory Spotlight manifest (curated, in-repo)

No API serves press images. NASA's Image and Video Library search for "Roman Space Telescope first images" returned 66 hits; the ones checked were photos of the AGU press event, not the images. MAST serves science data, and STScI's gallery is HTML. The manifest is therefore typed data in the repo, and this contract fixes its shape and sources.

- **Shape:**

```ts
type SpotlightEntry = {
  id: string;                 // stable slug
  mission: string;            // "Nancy Grace Roman Space Telescope"
  title: string;
  releasedOn: string;         // YYYY-MM-DD
  media: { kind: "image"; src: string; width?: number; height?: number }
       | { kind: "video"; pageUrl: string; posterSrc?: string };
  alt: string;                // meaningful description, ≤ 200 chars
  summary: string;            // ≤ 2 sentences, paraphrased from NASA's caption
  credit: string;             // verbatim from NASA
  articleUrl: string;
  apodDate?: string;          // YYYY-MM-DD if APOD featured it
  addedOn: string;            // when we added it
};
```

- **Initial entries (image URLs verified 200 on 2026-12-20, from NASA's release "NASA Releases First Images from Nancy Grace Roman Space Telescope"):**

| id | Title | `src` (all `https://www.nasa.gov/wp-content/uploads/2026/12/…`) | Size | Credit (verbatim) | Article (`https://science.nasa.gov/missions/roman-space-telescope/…`) | APOD |
|---|---|---|---|---|---|---|
| `roman-first-seven` | Roman's first images (collage) | `roman-first-7.jpg` | 2,661,133 B | NASA, Caltech/IPAC, STScI; Image Processing: Robert Hurt (Caltech/IPAC), Alyssa Pagan (STScI), Joseph DePasquale (STScI), Dario Fadda (STScI), Vihang Mehta (Caltech/IPAC), Maxime Rizzo (NASA Goddard), Garreth Ruane (JPL), Joon Seo (JPL) | NASA release page | — |
| `roman-carina` | Carina Nebula Complex | `carina-crop.jpg` | 1,880,171 B | NASA, STScI, Caltech/IPAC; Image Processing: Joseph DePasquale (STScI), Alyssa Pagan (STScI), Robert Hurt (Caltech/IPAC), Dario Fadda (STScI), Maxime Rizzo (NASA Goddard) | `nasas-roman-sees-stellar-melting-pot-in-carina-nebula-complex` | 2026-12-08 |
| `roman-lmc` | Large Magellanic Cloud core | `lmc-crop.jpg` | 2,714,861 B | NASA, STScI, Caltech/IPAC; Image Processing: Alyssa Pagan (STScI), Joseph DePasquale (STScI), Robert Hurt (Caltech/IPAC), Dario Fadda (STScI), Maxime Rizzo (NASA Goddard) | `nasas-roman-captures-oddball-stars-blinking-in-large-magellanic-cloud/` | — |
| `roman-beta-carinae` | Nearby star Beta Carinae (coronagraph video) | video; poster not yet identified | — | NASA, JPL, Caltech/IPAC, STScI; Image Processing: Garreth Ruane (JPL), Joon Seo (JPL), Robert Hurt (Caltech/IPAC) | `nasas-roman-successfully-masks-glare-of-nearby-star-beta-carinae` | — |
| `roman-fornax-a` | Ghostly galaxy Fornax A | `fornax-a-crop.jpg` | 1,484,641 B | NASA, STScI, Caltech/IPAC; Image Processing: Alyssa Pagan (STScI), Joseph DePasquale (STScI), Robert Hurt (Caltech/IPAC), Dario Fadda (STScI), Maxime Rizzo (NASA Goddard) | `in-single-new-image-nasas-roman-captures-galaxy-in-flux` | — |
| `roman-abell-3128` | Abell 3128 galaxy cluster | `abell3128-crop.jpg` | 1,339,425 B | NASA, Caltech/IPAC, STScI; Image Processing: Robert Hurt (Caltech/IPAC), Alyssa Pagan (STScI), Joseph DePasquale (STScI), Dario Fadda (STScI), Vihang Mehta (Caltech/IPAC), Maxime Rizzo (NASA-GSFC) | `nasas-roman-reveals-cosmic-confetti-sprinkled-in-distant-galaxy-cluster/` | — |
| `roman-milky-way-core` | Milky Way core | `galactic-center-crop.jpg` | 2,514,521 B | NASA, STScI, Caltech/IPAC; Image Processing: Alyssa Pagan (STScI), Joseph DePasquale (STScI), Robert Hurt (Caltech/IPAC), Dario Fadda (STScI), Maxime Rizzo (NASA Goddard) | `nasas-roman-reveals-milky-way-heart-home-of-monster-black-hole/` | 2026-12-10 |
| `roman-orion` | Orion Nebula | `orion-crop.jpg` | 886,290 B | NASA, STScI, Caltech/IPAC; Image Processing: Joseph DePasquale (STScI), Robert Hurt (Caltech/IPAC), Alyssa Pagan (STScI), Dario Fadda (STScI), Maxime Rizzo (NASA Goddard) | `nasas-roman-image-of-orion-nebula-showcases-widespread-star-birth` | — |

- **Caption facts available for summaries (from NASA's captions):** Carina: a billion-pixel mini mosaic assembled in 9 hours, where earlier telescopes would have needed more than a month. Milky Way core: 300 million stars across 28 Roman fields of view; part of the region will be revisited in the Galactic Bulge Time-Domain Survey. Abell 3128: a cluster of a few hundred galaxies about 800 million light-years away, and the only first image that includes spectra. Fornax A: NGC 1316 (Fornax A) and spiral NGC 1317, about 65 million light-years away. Orion: eight fields of view stitched together. LMC: a calibration target, imaged further to reveal its dense bar of stars. Beta Carinae: the Coronagraph Instrument canceling the light of a naked-eye star.
- **CI check:** a test requests each `src` and `articleUrl` (HEAD) weekly and fails on non-200. This is not run on page load.
- **Docs:** [NASA release](https://www.nasa.gov/news-release/nasa-releases-first-images-from-nancy-grace-roman-space-telescope/) · [STScI Roman first images](https://www.stsci.edu/roman/news-and-events/roman-first-images) · [Roman mission](https://science.nasa.gov/mission/roman-space-telescope)

## 5. NASA Exoplanet Archive (TAP)

- **Endpoint:** `GET {EXOPLANET_TAP}?query={ADQL}&format=json`
- **Queries (verified):**
  - Total: `select count(*) as n from pscomppars` → `[{"n": 6488}]`.
  - By method: `select discoverymethod, count(*) as n from pscomppars group by discoverymethod` → Transit 4,803; Radial Velocity 1,207; Microlensing 296; Imaging 99; Transit Timing Variations 29; Eclipse Timing Variations 17; Astrometry 17; Orbital Brightness Modulation 9; Pulsar Timing 8; Pulsation Timing Variations 2; Disk Kinematics 1.
  - By year: `select disc_year, count(*) as n from pscomppars where disc_year>=2024 group by disc_year` → 2024: 260; 2025: 246; 2026: 399.
- **Pitfalls (verified):** `rowupdate` and `releasedate` are **not** columns of `pscomppars` (HTTP 400 with `ORA-00904`). `releasedate` exists in `ps` but doesn't order new discoveries meaningfully. Don't build a "newest planets" list on it. Errors arrive as a VOTable XML body with `QUERY_STATUS` `ERROR`. Map them to `schema` with the Oracle message.
- **Cache:** revalidate 86,400 s per query; tags `exo-total`, `exo-methods`, `exo-years`.
- **Docs:** [Using TAP](https://exoplanetarchive.ipac.caltech.edu/docs/TAP/usingTAP.html)

## 6. Mars raw images

- **Endpoints:** Perseverance `GET {MARS_RAW}?feed=raw_images&category=mars2020&feedtype=json&num=6`; Curiosity `GET {MARS_RAW}?feed=raw_images&category=msl&feedtype=json&num=6`.
- **Documentation status:** undocumented public feed used by NASA's raw image pages. Treat it as best-effort with strict validation. (The `api.nasa.gov/mars-photos` API was retired; a live check on 2026-09-30 returned 404, per a public pull request in a NASA MCP project.)
- **Shape (verified):** top level `images`, `per_page`, `total_results` (Perseverance: 583,088), `type`, `page`, `mission`, `total_images`. Image keys (Perseverance): `imageid`, `sol` (2073), `date_taken_utc` (`"2026-12-20T01:39:25.382"`, UTC without a zone), `date_taken_mars`, `date_received`, `title`, `caption`, `credit` (`"NASA/JPL-Caltech"`), `camera` { `instrument` (`"SHERLOC_WATSON"`), `filter_name`, … }, `image_files` { `small` (320 px), `medium` (800), `large` (1200), `full_res` (PNG) }, `sample_type`, `link`, `json_link`, `site`, `drive`, `attitude`, `extended`. Curiosity: the same keys except `extended` (sol 5108; `image_files` uses `-thm`, `-br`, `-br2` suffixes).
- **Notes:** one request is slow (11 s seen for Curiosity), so set the timeout to 20 s. Allowed `sample_type` values were not verified; inspect them before filtering thumbnails or subframes.
- **Cache:** revalidate 3,600 s; tags `mars-raw-m2020`, `mars-raw-msl`.
- **Docs:** [Perseverance raw images](https://mars.nasa.gov/mars2020/multimedia/raw-images/)

## 7. NASA APOD (existing)

Unchanged. The Spotlight links to APOD dates through `/panels/apod?apod=YYYY-MM-DD`. No new request.

## Panel states

| Panel | `ready` | `empty` | `error` and special cases |
|---|---|---|---|
| `dsn-now` | ≥ 1 dish parsed under ≥ 1 station | Feed valid but no dish has a spacecraft target | request, http, parse (XML), schema (no `<station>`, a dish before any station, missing attributes). Config failure alone → ready with raw codes and a note. |
| `deep-space-distances` | ≥ 1 spacecraft parsed | — | Per-spacecraft failures show "Unavailable" in that row; all failing → panel `error` |
| `deep-space-spotlight` | Manifest has ≥ 1 entry | — | Image load failure → a text card with title, credit, and link (not a panel error) |
| `deep-space-mars` | Per rover: ≥ 1 image | Rover feed valid with 0 images | Per-rover inline errors |
| `deep-space-exoplanets` | Total and methods parsed | — | Per query; TAP VOTable error → `schema` with the message |

## Browser-verifiable acceptance criteria

### AC-DSP-01: Placeholders aren't spacecraft

**Given** a feed with targets `JWST`, `VGR1`, `VGR1`, `DSN`, `TEST`:
- The header reads "Tracking 2 spacecraft right now", and the `DSN`/`TEST` dishes show their activity with "no spacecraft".

### AC-DSP-02: −1 ranges never render

**Given** every target has `rtlt="-1"`:
- No "−1" or "-1 s" appears anywhere in the panel.

### AC-DSP-03: Names map case-insensitively

**Given** the feed target `JNO` and config spacecraft `jno` with `friendlyName="Juno"`:
- The dish shows "Juno".

### AC-DSP-04: The light-day milestone comes from data

**Given** Horizons returns `delta` 173.478 for `-31`:
- Voyager 1 shows "24 h 3 min" and the badge "Beyond one light-day". **Given** a `delta` of 172.0, the badge is absent.

### AC-DSP-05: A Spotlight image failure degrades to text

**Given** a manifest image URL returns 404:
- That slide shows title, credit, summary, and article link, with no broken image icon.
