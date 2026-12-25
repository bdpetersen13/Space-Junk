# Deep Space Console — Product Requirements

Status: proposed. Build order 6. Size M. Route `/consoles/deep-space`.

## Problem

Everything on the dashboard today happens within about a million kilometers of Earth, except APOD, which is a daily picture with no live connection to the missions that produce such images. Humanity has a fleet of spacecraft across the solar system talking to Earth right now through three giant antenna complexes. One of them, Voyager 1, passed one light-day from Earth in November 2026. Telescopes are producing landmark images (Roman's first light on 2026-12-07). None of this is visible on the dashboard.

## Vision

The Deep Space console is the dashboard's window to the solar system and beyond. Its signature is **"Who's phoning home"**: which of NASA's Deep Space Network dishes in California, Spain, and Australia is talking to which spacecraft at this moment, and at what data rate. Around it: how far away the fleet is in light-time, the latest raw images from Mars, the growing census of known exoplanets, and an **Observatory Spotlight** for landmark images, starting with Roman's first seven.

## Audience

- **Curious visitors:** "JWST is sending data to Goldstone right now at 28 Mbps", "Voyager 1's signal takes over 24 hours to reach us".
- **Students:** light-time, the three-complex DSN geometry, discovery methods for exoplanets.
- **Space enthusiasts:** raw rover images, DSN activity, mission distances.

## Goals

1. Show live DSN activity: complexes, dishes, targets (friendly names), activity, up and down signals (band, data rate), pointing, local time at each complex.
2. Show "Where are they now": distance and one-way light-time for a curated fleet, from JPL Horizons, with milestones (Voyager 1 beyond one light-day).
3. Present Roman's first images (and later landmark releases) with correct credits and links: the Spotlight.
4. Show the latest raw images from Perseverance and Curiosity, clearly labeled raw.
5. Show the confirmed exoplanet count and how they were found.
6. Cross-link APOD dates that featured Spotlight images.

## Non-goals

- Mission telemetry or science data (FITS) processing.
- Hosting or mirroring telescope imagery. Images load from NASA's own URLs.
- An automated "latest telescope images" feed. No API serves press images; the Spotlight is curated by design.
- Gravitational-wave alerts until the next LIGO/Virgo/KAGRA observing run (the last real event was 2025-11-18).

## User stories

- As a visitor, I see three complexes. Goldstone shows "DSS-26 → James Webb Space Telescope · downlink K-band 28 Mbps", and I can see the local time there.
- As a visitor, I see "Voyager 1 · 173.48 au · signal travel time 24 h 3 min · more than one light-day away".
- As a visitor, I browse Roman's first images, read what each shows, and open NASA's article for each.
- As an enthusiast, I see Perseverance's newest raw frames from sol 2,073 with camera names and capture times.
- As a student, I see "6,488 confirmed exoplanets: 4,803 found by transit, 1,207 by radial velocity…".

## Functional requirements

| ID | Requirement |
|---|---|
| DSP-FR-01 | Parse DSN Now `dsn.xml` and map spacecraft codes and dish names through `config.xml`: per complex (Goldstone, Madrid, Canberra) list dishes with type (70 m, 34 m), activity, targets, up/down signals (band, data rate, active), azimuth/elevation. |
| DSP-FR-02 | Show each complex's local time from the feed's `timeZoneOffset`, and day or night there. |
| DSP-FR-03 | Show the number of distinct spacecraft currently being tracked, excluding `DSN` and `TEST` placeholders. |
| DSP-FR-04 | "Where are they now": Horizons observer-range (`QUANTITIES='20'`) for a curated list of spacecraft; show distance (au and km), one-way light-time, and range rate (receding or approaching); flag milestones from data (≥ 1 light-day). |
| DSP-FR-05 | Observatory Spotlight from a typed, versioned manifest in the repo (`app/panels/deep-space-spotlight/manifest.ts`): title, date, mission, image URL, alt text, credit, article URL, optional APOD date. Initial content: Roman's seven first images. |
| DSP-FR-06 | Mars Today: latest raw images for Perseverance and Curiosity (thumbnail, instrument, sol, UTC capture time, credit), linked to NASA's raw image pages. |
| DSP-FR-07 | Exoplanet census: total confirmed, counts by discovery method, counts by discovery year (last 3 years), from the NASA Exoplanet Archive TAP service. |
| DSP-FR-08 | Deep Space tile for the Overview: spacecraft tracked now, and Voyager 1's light-time. |

## Non-functional requirements

- **Freshness:** DSN ≤ 60 s (the feed updates about every 5 s; we cache 30 s); Horizons daily; Mars hourly; exoplanets daily.
- **Feed fragility:** DSN `dsn.xml` is undocumented (it powers NASA's DSN Now page). Validate strictly; a schema mismatch is an `error`, never a fabricated "idle" state.
- **Images:** Roman press images are 0.9–2.7 MB. Use `next/image` with `remotePatterns` for `www.nasa.gov` (and `mars.nasa.gov` for rovers) to serve resized versions.
- **Accessibility:** every Spotlight image has meaningful alt text in the manifest. DSN signal direction is shown by arrow **and** word ("uplink", "downlink").

## Success measures

- The DSN panel is accurate to NASA's own DSN Now page within one refresh cycle (spot checks).
- Every Spotlight entry has a credit and article link that resolve (CI link check).
- Voyager light-time matches Horizons within one minute.

## Dependencies

- Phase 0: XML fetch mode (DSN), text parsing (Horizons `result` text), `select` in cache.
- Shared map base (optional: show the three complexes on a small globe with day/night).

## Risks

| Risk | Mitigation |
|---|---|
| DSN Now feed changes or goes offline (its page has shown maintenance notices) | Strict schema; clear error copy "DSN Now feed unavailable"; link to NASA's DSN Now page |
| Horizons output is fixed-width text inside JSON | Parse only between `$$SOE` and `$$EOE`; verify the column header line; mismatch → `schema` |
| A curated Spotlight goes stale | Manifest has an `addedOn` date. The panel shows "Spotlight updated {date}". Add a review reminder to the roadmap. |
| Raw rover images include calibration frames that look broken | Prefer `sample_type: "Full"` (verify values) and exclude obvious engineering cameras, or label them |

## Open questions

1. Which spacecraft belong in "Where are they now"? Proposed: Voyager 1 and 2, New Horizons, Juno, Lucy, Psyche, Parker Solar Probe, Solar Orbiter, Europa Clipper, JWST (all IDs verified).
2. Should the Spotlight also include notable JWST and Hubble releases going forward? Who curates, and how often?
3. Show the DSN complexes on a small globe or as three cards only? (Recommended: cards, with a small day/night indicator. A globe is optional.)

## Milestones

1. DSN Now (XML mode + config mapping).
2. Where are they now (Horizons).
3. Observatory Spotlight (Roman manifest).
4. Mars Today and the exoplanet census.
