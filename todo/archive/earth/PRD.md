# Earth Console — Product Requirements

Status: proposed. Build order 4. Size L. Route `/consoles/earth`.

## Problem

The dashboard is billed as "Earth Mission-Control", but its only Earth panel is EONET: a curated list of open natural events, updated irregularly and with sparse coverage of some hazards (earthquakes, for example, rarely appear there, although the reference mockup shows them). There is no picture of the planet as it looks today, no day/night view, no seismic feed, no disaster severity, and no sense of the planet's long-term vital signs.

## Vision

The Earth console is a living portrait of the planet. One layered globe shows Earth as satellites saw it today: where it is night, where the ground is shaking, where storms spin, where the aurora glows. Around it sit focused panels for hazards (earthquakes, disasters, cyclones), a daily "whole Earth" photograph from a million miles away, and the vital signs that change slowly but matter most (CO₂, temperature, sea ice).

## Audience

- **Curious visitors:** "What is happening on Earth today?" They want the globe and plain summaries.
- **Students and educators:** want trustworthy, cited vital signs and hazard data.
- **Weather and hazard watchers:** want earthquake details, GDACS alert levels, and cyclone advisories with links to official sources.

## Goals

1. One globe with toggleable, credited layers: today's true-color imagery, night lights with the day/night terminator, EONET events, earthquakes, GDACS alerts, active cyclones, aurora, and precipitation.
2. Make severity understandable: magnitude, USGS PAGER alert level, tsunami flags, GDACS Green/Orange/Red.
3. Show Earth's vital signs with sources, units, and baselines: CO₂ (ppm), global temperature anomaly (°C vs 1951–1980), Arctic sea ice extent (million km²) against the 1981–2010 median.
4. Bring back the EPIC "Blue Marble" as a daily hero image, as an addition to EONET, not a replacement for it.
5. Keep EONET (`eonet`) unchanged and integrated.

## Non-goals

- Forecasting weather or issuing warnings. We link to official agencies.
- Local, address-level hazard info (that needs the user's location; Earth stays location-free).
- Air quality (OpenAQ now requires a key).
- Active fire detections via NASA FIRMS (that needs a `MAP_KEY`, a second credential). GIBS's keyless fire layers are investigated in Phase 2 (see the contract).

## User stories

- As a visitor, I open the globe and immediately see today's clouds over the dayside and city lights on the nightside, with the terminator moving across the planet.
- As a visitor, I toggle "Earthquakes (24 h)" and see 16 circles sized by magnitude; clicking one tells me "M 4.6 · 264 km W of Tual, Indonesia · 73 km deep · 2 h ago".
- As a hazard watcher, I see "GDACS: 2 current Orange alerts" with the event type, country, severity text, and a report link.
- As a student, I see "CO₂ 431.32 ppm (Dec 18, 2026), up X ppm from a year ago", with a sparkline and a NOAA citation.
- As anyone, I see today's EPIC image of the full Earth and can scrub through the day's frames as it rotates.

## Functional requirements

| ID | Requirement |
|---|---|
| EAR-FR-01 | Globe base layers: NOAA-20 VIIRS true color for the latest available date (default), Blue Marble fallback, VIIRS Black Marble night lights masked to the nightside by a computed terminator. |
| EAR-FR-02 | Overlay layers, each toggleable and credited: EONET events (existing), USGS M4.5+ past day, GDACS Orange/Red current events, NHC active storms, OVATION aurora (shared with Sun), IMERG 30-minute precipitation, reference labels. |
| EAR-FR-03 | Earthquakes panel: M4.5+ past day list and significant past month, each with magnitude and type, place, depth, time (relative and absolute), PAGER alert, tsunami flag, felt reports, and a USGS link. |
| EAR-FR-04 | Disaster alerts panel: GDACS current Orange and Red events by type (EQ, TC, FL, VO, DR, WF), with name, alert level, severity text, dates, and report link. |
| EAR-FR-05 | Tropical cyclones panel: NHC active storms (Atlantic, Eastern and Central Pacific) with classification, intensity (kt), pressure (mb), position, movement, advisory links, plus global GDACS TC alerts. A valid empty list is `empty`. |
| EAR-FR-06 | Vital signs panel: CO₂ daily (Mauna Loa), GISTEMP monthly global anomaly, NSIDC Arctic (and, once verified, Antarctic) daily sea ice extent versus the 1981–2010 median. Each with value, date, change, sparkline, units, baseline, and citation. |
| EAR-FR-07 | EPIC panel: latest natural-color images with capture times (UTC), centroid latitude/longitude, and a frame scrubber (time-lapse optional; off under reduced motion). |
| EAR-FR-08 | Keep the `eonet` panel and its contract intact; its events become a globe layer too. |
| EAR-FR-09 | Earth tile for the Overview: active EONET events, largest quake in 24 h, current GDACS Red/Orange count, latest CO₂. |

## Non-functional requirements

- **Freshness:** quakes ≤ 5 min; GDACS and NHC ≤ 15 min; EONET 5 min (existing); EPIC ≤ 1 h; vital signs daily or monthly; tiles per layer cadence.
- **Map performance:** at most 3 raster layers visible at once (base + night + one overlay); vector overlays as GeoJSON sources.
- **Licensing:** RainViewer is optional, under its personal and educational terms, with mandatory credit. IMERG (NASA) is the default precipitation layer.
- **Accessibility:** every globe layer has a list equivalent (the hazard panels). Toggles are labeled checkboxes. Magnitude is encoded by size **and** printed in the list.

## Success measures

- A visitor can answer "where on Earth is it night right now, and where did the biggest quake happen today?" in under 10 seconds (hallway test).
- No hazard renders without a link to its official source.
- Vital signs never show a value without its date and baseline.

## Dependencies

- Phase 0: shared map base and layer registry, text/CSV fetch mode, `select` in cache.
- The Sun console's OVATION adapter (aurora layer).
- Terminator computation (astronomy-engine, also used by Sky, or a small solar-position function).

## Risks

| Risk | Mitigation |
|---|---|
| Satellite products retire silently (Suomi NPP stopped 2026-11-02; Terra true color 2026-12-02) | Use the layer's `Default` time from GetCapabilities, or the latest date with tiles. A weekly check that the chosen layer's default date is within 3 days; if not, fall back to Blue Marble with a notice. |
| GDACS returns events back to 2022 by default | Filter by `iscurrent === "true"` and recent `todate`; verify the API's date parameters before relying on them |
| NSIDC daily file (1.92 MB) is near the cache cap | Reduce inside the cache to the last 400 days plus today's climatology |
| Vital-sign framing becomes political | Neutral copy: value, date, change, baseline, source. No adjectives. |
| Too many layers overwhelm | Defaults: true color + night lights + EONET + quakes. Everything else is opt-in. |
| MapLibre can't mask a raster layer to a polygon, so "night lights only on the nightside" has no built-in switch | Spike first (`PLAN.md` step 3): try a custom WebGL layer that blends true color and night lights by solar zenith angle; if it's not worth the complexity, fall back to a translucent nightside fill plus night lights at low opacity, and say so in the layer's caption |

## Open questions

1. Include RainViewer radar (attractive and near-real-time, but restricted to personal and educational use with credit) or IMERG only? (Recommended: IMERG only for the public site.)
2. Antarctic sea ice: the south daily file exists (verified 2026-12-20); add the row once its columns are confirmed identical to the north file? (Recommended: yes, in the vital-signs step.)
3. Should EPIC sit on the Overview as an alternate hero to APOD on some days? (Recommended: no; keep APOD as the hero and EPIC as the Earth console hero.)

## Milestones

1. Globe base (true color, night lights, terminator) + EONET layer + USGS quakes panel and layer.
2. GDACS and NHC panels and layers; aurora layer.
3. Vital signs.
4. EPIC.
5. (Phase 2) Fire detections if the GIBS vector layer proves reliable; RainViewer if chosen.
