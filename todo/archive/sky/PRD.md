# Sky Console — Product Requirements

Status: proposed. Build order 8 (after Orbit and Sun, whose data it reuses). Size M. Route `/consoles/sky`.

## Problem

Everything on the dashboard is about "out there". Nothing connects it to the visitor's own sky. The most common question people have about space ("can I see the space station from here tonight?") goes unanswered, even though the dashboard already holds the data needed to answer it: orbital elements from Orbit and the aurora forecast from Sun. Answering it requires the visitor's location, and the project promises to store no user data.

## Vision

The Sky console turns the dashboard into a personal sky guide **without the server ever learning where the visitor is**. With one tap ("Use my location") or by typing coordinates or picking a city, the visitor sees tonight's dark hours, the Moon, the visible planets, the next visible passes of the ISS, Tiangong, and the brightest satellites, which satellites are overhead right now, the chance of aurora, and upcoming meteor showers and eclipses. All of it is computed in the browser.

## Audience

- **Curious visitors:** "When can I see the ISS tonight?"
- **Families and educators:** planning a night of skywatching.
- **Amateur astronomers:** twilight times, Moon interference, meteor shower peaks.

## Goals

1. Location stays on the device: never sent to our server or any third party, never in URLs, never logged.
2. Tonight at a glance: sunset, twilight (civil, nautical, astronomical), moonrise and moonset, moon phase, visible planets.
3. Visible satellite passes for the next 48–72 hours (ISS, Tiangong, brightest objects), with start, peak, and end times, directions, and peak elevation.
4. A live "overhead now" sky dome of satellites above the horizon.
5. Aurora chance at the visitor's location from the shared OVATION grid.
6. A sky calendar: meteor shower peaks (IMO 2027 working list), moon phases, and eclipses visible locally (computed).

## Non-goals

- Server-side geocoding (city name → coordinates) through a third-party API, which would leak the location. Use a bundled city list instead.
- Star charts or deep-sky object finders (out of scope; plenty of apps do it).
- Satellite brightness (magnitude) predictions: no reliable standard magnitudes are in our data. Show "visible" (sunlit satellite, dark sky) instead.
- Push notifications for passes (they would require storing subscriptions).

## User stories

- As a visitor, I tap "Use my location", allow it, and see "ISS visible tonight: 18:42–18:48, rises in the WSW, peaks at 64° high, sets in the NE".
- As a privacy-conscious visitor, I instead pick "Denver, US" from a list or type 39.74, −104.99, and get the same results. I see the promise "Your location stays in this browser."
- As a family, I see "Dark sky from 18:21 (astronomical twilight ends) · Moon: waxing gibbous, ~85% lit, sets 03:12".
- As an aurora hopeful in Norway, I see "Aurora forecast intensity at your location: 14%, higher to the north."
- As anyone, I see "Quadrantid meteor shower peaks Jan 4, 2027 around 03h UTC · up to about 80 meteors per hour under ideal conditions".

## Functional requirements

| ID | Requirement |
|---|---|
| SKY-FR-01 | Location input: (a) browser geolocation on explicit click; (b) manual decimal latitude/longitude; (c) a bundled city list (public-domain data). Never prompt on page load. |
| SKY-FR-02 | Location persistence is opt-in ("Remember on this device", using `localStorage`) with a visible "Forget" button. Default: memory only for the session. |
| SKY-FR-03 | Tonight panel: Sun set/rise, civil/nautical/astronomical twilight times, Moon rise/set, phase name, illuminated fraction, and planets above 10° altitude one hour after civil dusk with their direction. |
| SKY-FR-04 | Passes panel: visible passes for the next 72 h for ISS (25544) and Tiangong (48274), and for the next 48 h for the brightest set; each with start/peak/end time, azimuth (compass), peak elevation, and duration; only when the satellite is sunlit, the Sun is below −6°, and the peak elevation is ≥ 10°. |
| SKY-FR-05 | Overhead now: azimuthal sky dome with satellites above the horizon from the stations, visual, and last-30-days sets, updated every second, with a compass. |
| SKY-FR-06 | Aurora panel: the OVATION value at the nearest grid cell, the maximum within 5° poleward, forecast time, and plain guidance. |
| SKY-FR-07 | Sky calendar: the next 60 days of moon phases (computed), meteor shower peaks (curated IMO list), and lunar and solar eclipses visible from the location (computed). |
| SKY-FR-08 | Sky tile for the Overview: the moon phase (needs no location) and a "Set your location to see tonight's passes" link. When a location is set on this device, the next ISS pass. |
| SKY-FR-09 | All computation in the browser (Web Worker for passes). The server provides only public, location-free data: orbital elements and the OVATION grid. |

## Non-functional requirements

- **Privacy:** no request includes coordinates; a Playwright test asserts that no network request carries them after a location is set. No analytics.
- **Compute budget:** pass prediction for ≤ 50 objects over 72 h completes in ≤ 3 s in a worker on a mid-range laptop (coarse 30 s steps, then refinement). Show progress.
- **Accuracy disclosure:** "Times accurate to about a minute; satellite positions computed from public orbital data."
- **Time zones:** show times in the browser's time zone plus UTC. When a manually entered location is far from the browser's zone (more than about 30° of longitude away), add the note "Times shown in your device's time zone".
- **Accessibility:** the sky dome has a text list equivalent ("Overhead now: 6 satellites: ISS 45° SW…"); compass directions are written in words.

## Success measures

- A visitor gets their next visible ISS pass within 10 seconds of opening the console (including the permission prompt).
- The privacy test passes on every build.
- Predicted pass times match a reference (Heavens-Above, NASA Spot the Station) within ±1 minute in spot checks.

## Dependencies

- The Orbit console's elements Route Handler (`/api/orbit/elements/{stations|visual|last-30-days}`).
- The Sun console's OVATION adapter, exposed through a location-free Route Handler or server props.
- New dependencies: astronomy-engine (rise/set, twilight, moon phase, eclipses, planet positions; API confirmed in its docs) and satellite.js (shared with Orbit).
- A bundled city list (for example Natural Earth populated places, public domain; confirm the license at download).

## Risks

| Risk | Mitigation |
|---|---|
| Visitors distrust a location prompt | Never auto-prompt; explain the promise before the button; offer manual and city alternatives |
| Heavy computation on phones | Limit the object count on small screens; compute ISS and Tiangong first and the rest on demand |
| Elements are stale (CelesTrak backoff) | Show the elements epoch and warn when older than 3 days; passes beyond 3 days old are hidden |
| Meteor shower data is yearly | The curated list has a `validFor` year; the panel hides entries outside it and shows "Shower calendar needs updating" for the next year |

## Open questions

1. Include Starlink "trains" (recently launched objects in a line) explicitly? (Recommended: yes, via the last-30-days set, labeled "Recently launched satellites (may appear as a line of dots)".)
2. City list size: the top 1,000 cities by population (~60 KB) or the top 5,000 (~300 KB)? (Recommended: 1,000, plus manual coordinates.)
3. Show planets on the sky dome too? (Recommended: yes, as labeled dots; cheap with astronomy-engine.)

## Milestones

1. Location input + privacy guarantees + Tonight panel.
2. ISS/Tiangong passes (worker).
3. Overhead now dome + bright set passes.
4. Aurora chance + sky calendar.
5. Overview tile.
