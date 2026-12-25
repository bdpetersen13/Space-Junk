# Orbit Console — Product Requirements

Status: proposed. Build order 3. Size L. Route `/consoles/orbit`. Working name for the hero panel: **The Junkyard**. **Decision (2026-12-20):** the hero is a true 3D view built with globe.gl (three.js), so altitude is visible; the ISS and Tiangong panels and every other map in the project stay on MapLibre.

## Problem

The dashboard is called Space Junk, yet it tracks exactly one object: the ISS. Earth orbit holds tens of thousands of tracked objects. CelesTrak's latest conjunction screening considered 16,954 active satellites against 33,071 objects. The catalog numbers it assigns have passed 100,000. That crowding is one of the most important and least visible stories in spaceflight: near-misses at kilometers per second, debris clouds from collisions and missile tests decades old, and a steady rain of reentries. Most people have never seen it.

## Vision

Make orbital crowding visible, understandable, and a little awe-inspiring:

1. **See it.** A live globe of tracked objects, moving in real time and colored by what they are.
2. **Understand it.** Who put it there, which debris clouds came from which events, how crowded each altitude band is.
3. **Feel the stakes.** This week's closest approaches between objects (with speeds) and the objects about to fall back to Earth.

The Orbit console is the product's signature. It should be the screenshot people share.

## Audience

- **Curious visitors:** "I had no idea there was that much up there."
- **Students and educators:** need clear explanations of orbit types, debris origins, and why crowding matters.
- **Space enthusiasts and amateur satellite observers:** want object lookup, ground tracks, and conjunction lists.

## Goals

1. Render active satellites plus the major debris clouds as live, moving points **at their true altitude on a 3D globe**, propagated in the browser with SGP4 from CelesTrak orbital elements, at a smooth frame rate on a mid-range laptop. Low orbit, the GPS shells, and the geostationary ring should be visibly distinct.
2. Let anyone select an object and see its identity, orbit, current position, and data age.
3. Show this week's most notable conjunctions without exaggeration (filter out formation flyers).
4. Show objects predicted to decay soon, without inventing reentry dates the source doesn't provide.
5. Tell the story of the big debris events with live counts of the pieces still in orbit.
6. Absorb the ISS Tracker and add China's Tiangong station.
7. Obey CelesTrak's usage policy completely: one download per dataset per 2-hour update, CSV, and stop on errors.

## Non-goals

- Collision-avoidance or operator-grade accuracy. SGP4 from public GP data is accurate to roughly kilometers and degrades with epoch age. Say so.
- Predicting reentry times or locations ourselves.
- Space-Track.org data (it requires an account, which would be a second credential, and its terms restrict redistribution).
- Commercial SSA feeds (LeoLabs and others).
- Tracking classified objects (not in public data).

## User stories

- As a visitor, I open the Orbit console and see thousands of moving dots, with a legend explaining payloads, rocket bodies, and debris.
- As a visitor, I toggle "Fengyun-1C debris" and see a ring of fragments, with a note that China destroyed the satellite in a 2007 missile test and how many pieces remain tracked.
- As an enthusiast, I search "ISS" or a catalog number, click it, and see its orbit and next 90 minutes of ground track.
- As anyone, I see "Closest approach this week: STARLINK-11106 and object 57429 within 9 m at 14.3 km/s on Dec 23" and can read what that means.
- As anyone, I see that 141 objects are flagged as potentially decaying, and which ones.
- As anyone, when CelesTrak pauses our access, I see that clearly, with the time of the next allowed attempt. I never see a frozen globe that pretends to be live.

## Functional requirements

| ID | Requirement |
|---|---|
| ORB-FR-01 | Serve compact orbital elements for named sets (stations, visual, active, last-30-days, decaying, and the four debris clouds) from a cached Route Handler; never more than one CelesTrak download per set per 2 hours across all instances. |
| ORB-FR-02 | Propagate positions in a Web Worker with satellite.js (`json2satrec` from OMM fields) and update the globe at least once per second for visible points. |
| ORB-FR-12 | Draw the field in 3D with globe.gl: each object at its computed altitude (globe-radius units = height km ÷ 6,371), camera presets "Low Earth orbit" and "Geostationary belt", a selected object's next orbit drawn as a line at altitude plus its ground track on the surface, and Blue Marble imagery from NASA GIBS. Load the 3D code only on the Orbit console (`next/dynamic`, `ssr: false`). |
| ORB-FR-03 | Color and filter points by class: station, payload, rocket body, debris, unknown; filter by set and altitude band (LEO < 2,000 km, MEO, GEO ±200 km of 35,786 km, HEO/other). |
| ORB-FR-04 | Select an object by click, search (name or NORAD ID), or keyboard list, opening a drawer with name, NORAD ID, international designator, class, epoch and its age, period, inclination, apogee/perigee (computed), current latitude/longitude/altitude/speed, and a 90-minute ground track. |
| ORB-FR-05 | Show a Conjunction Watch from SOCRATES: top approaches by minimum range over the next 7 days, excluding pairs with relative speed below 0.5 km/s, with TCA, range (m), relative speed (km/s), maximum probability, and both objects' names and status markers. |
| ORB-FR-06 | Show a Reentry Watch from CelesTrak `SPECIAL=DECAYING`: name, NORAD ID, class (from name), computed perigee, epoch age; no reentry dates. Link out to published reentry predictions. |
| ORB-FR-07 | Show a Debris Clouds story panel: Fengyun-1C (2007-01-11), Iridium 33/Cosmos 2251 collision (2009-02-10), Cosmos 1408 (2021-11-15), with live counts of tracked pieces and a "show on globe" toggle. |
| ORB-FR-08 | Show a Census: objects loaded per class and set, SOCRATES screening totals, highest catalog number seen, and objects launched in the last 30 days. |
| ORB-FR-09 | Move the ISS Tracker into the console unchanged in behavior (all ISS acceptance criteria hold) and add Tiangong (CSS) from the stations set. |
| ORB-FR-10 | Provide an Orbit tile for the Overview: objects being tracked, closest conjunction this week, and decaying count. |
| ORB-FR-11 | When CelesTrak returns a non-200, stop requesting that set until the next 2-hour update, show the cause, and disable Retry until then. |

## Non-functional requirements

- **Performance:** 60 fps camera interaction with 20,000 points on a 2020-era laptop; position updates at ≥ 1 Hz; worker propagation of 20,000 objects in < 200 ms. The `active` set alone was 16,949 objects on 2026-12-20 (11,138 of them Starlink), plus 2,682 debris pieces across the four clouds. Fall back to a reduced set (stations + visual + debris clouds) on low-end devices, detected by frame time.
- **Payload:** elements served to the browser ≤ 1.5 MB gzipped for the default view (the `active` CSV is 2.56 MB raw and 958 KB compressed from CelesTrak; our compact JSON should land near that). Load the debris clouds on demand. The 3D code (globe.gl and three.js) loads only on `/consoles/orbit`; record its size from `next build` output in the PR.
- **Accuracy disclosure:** every position view states "Computed from public GP data (epoch …); accurate to roughly a few kilometers, worse for older epochs."
- **Accessibility:** the globe has a text alternative (a table of the selected set with search); every toggle is a labeled control; selection works by keyboard.
- **Politeness:** CelesTrak CSV only; compressed transfer; backoff per policy; generic `User-Agent`.

## Success measures

- The console is the most-opened console in the first month (directional; no analytics are stored, so judge by feedback).
- Zero CelesTrak policy violations: no repeated non-200 requests, no more than one download per set per update.
- Object selection to drawer open in under 100 ms.

## Dependencies

- Phase 0: fetch helper (CSV mode, `select`, backoff), shared map base, `ObjectDrawer`.
- satellite.js 7.x (new dependency, MIT). OMM support is confirmed in its docs.
- globe.gl 2.x (new dependency, MIT; brings three.js and three-globe, and ships TypeScript types). Its particles layer, `pathsData` with per-point altitude, `getCoords`, and `pointOfView` were confirmed in its docs, and its official "Satellites" example propagates with satellite.js.

## The 3D decision (decided 2026-12-20: globe.gl for the hero field)

MapLibre's globe projects everything onto the surface, so you see *where* objects are but not *how high*. The GEO belt at 35,786 km would draw on the equator, on top of LEO. You asked to switch to a good 3D library if one fits. One does:

| Library | Verdict | Why |
|---|---|---|
| **globe.gl** (three.js) | **Chosen** | MIT, no token or account. Points, paths, and custom objects at any altitude in globe-radius units. Its official "Satellites" example uses satellite.js, our propagator. TypeScript types included. Imperative API that fits the existing `useEffect` map pattern. |
| CesiumJS | Rejected | Much heavier, needs its static assets copied into the build, and its default imagery and terrain expect a Cesium ion token (a credential). |
| deck.gl on MapLibre | Rejected | Keeps one map stack, but MapLibre's camera and clipping are built for the surface. Seeing the GEO ring (5.6 Earth radii up) means fighting the map camera. |
| Raw three.js | Rejected | Same rendering stack as globe.gl, with the globe, imagery, picking, and coordinate math left to us. |

Scope of the decision: globe.gl draws only the `orbit-field` hero. The `iss` and `orbit-tiangong` panels, the Earth console globe, and every other map stay on MapLibre. The census altitude histogram stays as the accessible, numeric companion to the 3D view. `AGENTS.md` gains one line (see `PLAN.md` step 1).

## Risks

| Risk | Mitigation |
|---|---|
| The 3D bundle slows the console's first load | Load globe.gl only inside the field component via `next/dynamic` with `ssr: false`; show the static census and lists first; measure with `next build` |
| Two rendering stacks (MapLibre and three.js) drift apart in style | Same imagery (GIBS Blue Marble), same DESIGN.md tokens for point colors, same marker families |
| CelesTrak blocks the deployment IP for overuse | Route Handler ISR caching (one download per set per 2 h), stop on non-200, CSV, compression; never call CelesTrak from the browser |
| The active set exceeds Next's 2 MB fetch-cache cap | Serve elements from Route Handler response caching, not `unstable_cache`; keep the server-component data small (counts, SOCRATES) |
| SOCRATES has no JSON for top-N; the HTML table could change | Parse with parse5 (already a dependency) and verify the header labels; a mismatch is a `schema` error |
| Full catalog (all debris) has no documented query | Phase 1 covers named sets; full coverage is an open question for CelesTrak |
| WebGL performance on low-end devices | Adaptive point budget; a reduced-motion setting stops animation and shows static positions with a "Refresh positions" button |
| Readers over-interpret conjunctions as collisions | Plain-language explainer: "Close approaches are common; operators maneuver when risk is high. These are screening results, not predictions of collision." |

## Open questions

1. Full-catalog access: ask CelesTrak for the documented bulk query, or evaluate the documented `NAME=DEB` / `NAME=R/B` query forms (sizes unmeasured)?
2. Keep WhereTheISS.at for ISS telemetry or switch the ISS to SGP4 from CelesTrak? (Recommended: keep WhereTheISS.at for the live panel, which preserves its tested states, and use SGP4 for the forward ground track.)
3. Should the Overview tile count "objects tracked" (what we load) or SOCRATES's screened total (what CelesTrak screened)? (Recommended: SOCRATES's figure, labeled as such.)

## Milestones

1. Elements Route Handler + stations/visual sets + worker propagation + the 3D field (globe.gl) with stations and the brightest objects.
2. Active set, classes, filters, camera presets, object drawer, search, table fallback.
3. ISS moved into the console, Tiangong panel (both MapLibre), forward ground tracks.
4. Conjunction Watch and Reentry Watch.
5. Debris Clouds story and Census.
6. Overview tile and promotion.
