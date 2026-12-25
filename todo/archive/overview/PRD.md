# Overview (Mission Control Hub) — Product Requirements

Status: proposed. Build order 1 (home shell and navigation, right after Phase 0), tiles as each console ships, then 9 (alert strip, timeline, wall mode). Size M. Route `/` (replaces the current five-panel home page). **Decision (2026-12-20): no AI daily briefing.**

## Problem

The current home page is a fixed five-panel grid. That layout cannot scale to seven consoles and about 40 panels, and `DESIGN.md` locks it in ("Do preserve the five-panel hierarchy"). As the dashboard grows, visitors need one place that answers, in a glance, "is anything happening right now?", then routes them to the right console. There is also no cross-source view: nothing says "this week: a G1 storm watch, an asteroid at 1.4 lunar distances, a Starship launch, and the Quadrantids".

## Vision

The Overview is the mission-control wall's main screen: calm when nothing is happening, unmistakable when something is. It keeps APOD as the beautiful hero, adds a "Now" stack of the three most time-sensitive facts, presents one tile per console with its headline number and freshness, surfaces official alerts in a slim strip, and stitches every console's dated events into a single timeline for the past day and the week ahead. On a TV it becomes **Wall mode**, a slow, ambient rotation through the consoles.

## Audience

Everyone who opens Space Junk. The Overview must be legible in five seconds and trustworthy at a glance.

## Goals

1. One tile per console with a headline, one or two supporting facts, the source, and the time; every tile opens its console.
2. A "Now" stack: next launch countdown, current space-weather level, people in space.
3. An alert strip that shows only official alerts (NOAA SWPC watches and warnings, GDACS Red, NHC hurricanes, USGS PAGER orange and red), each linked to its source.
4. A unified timeline (past 24 h and next 7 days) built from cached console data, with no new upstream calls.
5. Wall mode for unattended displays.
6. Keep APOD as the hero, and keep its date navigation and contract intact.

## Non-goals

- Personalization or accounts.
- Our own alerting or severity scoring beyond the agencies' levels.
- Push or email notifications.
- An AI-written daily briefing (considered and declined on 2026-12-20: it would add an LLM credential and only restate data already on the page).

## User stories

- As a first-time visitor, I land on a beautiful APOD and, beside it, "Next launch T−14:32:10 · Kp 1.67 Quiet · 13 people in space". Below, seven tiles each tell me one thing.
- As a returning visitor during a storm watch, I see a slim amber strip: "NOAA SWPC · Geomagnetic storm watch: G1 (minor) predicted Dec 20–21", linked to the Sun console.
- As a planner, I scroll the timeline: "Dec 21 Crew-13 relocation · Dec 23 closest satellite conjunction · Dec 24 Full Moon · Dec 27 asteroid 2026 YP at 1.41 LD · Jan 4 Quadrantids peak".
- As someone running a lobby display, I open `/wall`, and it rotates through consoles every 45 seconds without interaction.

## Functional requirements

| ID | Requirement |
|---|---|
| OVR-FR-01 | Home layout: header (wordmark, descriptor, clock, console navigation), optional alert strip, hero row (APOD + "Now" stack), console tiles grid, timeline, footer with attributions. |
| OVR-FR-02 | Console navigation in the header: Overview · Orbit · Earth · Sun · Near-Earth · Deep Space · Launches & Crew · Sky (collapsing to a menu on narrow screens). |
| OVR-FR-03 | Console tiles: each reads only its console's cached data functions (no extra upstream calls), shows its own state (ready, stale, empty, error), and fails independently. |
| OVR-FR-04 | Tiles ship incrementally: until a console exists, its tile is absent (never a placeholder pretending to be data). |
| OVR-FR-05 | Alert strip: at most 3 items visible (a "+N more" link for the rest). Each item shows source, level, a one-line headline, and its issue time. Hidden when there are no qualifying alerts. |
| OVR-FR-06 | Timeline: items from Launches & Crew, Near-Earth, Orbit, Sun, Earth, and Sky (location-free parts), sorted by time, with a "Now" marker, past items muted, and each item linking to its panel. |
| OVR-FR-07 | Wall mode at `/wall`: full-screen rotation through an Overview summary and each console's summary scene every 45 s (configurable through the query parameter `?interval=60`); clock and wordmark always visible; cursor hidden after 3 s idle; space bar pauses; arrow keys step. |
| OVR-FR-08 | Keep APOD (panel `apod`) unchanged as the hero, including `?apod=` navigation and its expanded view. |
| OVR-FR-09 | Transition period: until a panel's console ships, the shipped panel (`donki`, `iss`, `eonet`, `neows`) stays on the home page in a "Panels" section below the tiles, with its current tests. Each console's ship step moves its panel off the home page and adds its tile. |

## Non-functional requirements

- **Performance:** the Overview renders tiles in parallel Suspense boundaries; the slowest source never blocks the others. First contentful paint is unaffected by tile data.
- **No new load:** tiles and timeline reuse the consoles' cached adapters and tags. The Overview adds zero upstream requests.
- **Freshness honesty:** every tile and timeline item shows its source time. A tile whose data is older than its console's stale threshold uses stale styling.
- **Accessibility:** the alert strip uses `role="status"` (not `alert`) so the 30-second refresh doesn't interrupt; new alerts are announced once. Tiles are links with descriptive accessible names ("Sun console: Kp 1.67, quiet").
- **Wall mode:** respects `prefers-reduced-motion` (cuts instead of crossfades); no flashing; pauses when the tab is hidden.

## Success measures

- Five-second test: a visitor can say whether anything notable is happening right now.
- The Overview makes zero upstream calls of its own (verified with the mock server request log in tests).
- No alert appears without a source link.

## Dependencies

- Each console's data adapters (tiles appear as consoles ship).
- Shared components: `StatTile`, `TimelineItem`, `StatusChip`, `Countdown`, `SourceStamp`.
- A `DESIGN.md` rewrite of the layout section (from the five-panel grid to the Overview + consoles layout).
- A test update: the home-page tests for `neows`, `eonet`, `iss`, and `donki` move to their console pages or expanded routes; the panel IDs and state assertions stay.

## Risks

| Risk | Mitigation |
|---|---|
| Tiles become noisy | One headline plus at most two lines; no charts on tiles except an optional sparkline |
| The timeline looks empty on quiet weeks | Always include location-free sky events (moon phases, meteor showers) and the next launch |
| Alerts are over-triggered | Only agency-issued alerts with explicit levels; no derived alerts |
| Wall mode burns in on OLED displays | Slow drift of the layout (±4 px every rotation) and a dark theme; mention it in docs |

## Open questions

1. Should the APOD hero rotate with the Observatory Spotlight on days when APOD is a video? (Recommended: no; APOD handles video already.)
2. Wall mode rotation order and interval: all consoles at 45 s each (about 6 minutes per loop)? (Recommended: yes, with Orbit and Earth at 60 s because their globes are the most engaging.)

## Milestones

1. Home shell: header navigation, APOD hero retained, "Now" stack (ISS line first), empty tiles grid hidden until the first tile exists, "Panels" section holding the four shipped panels (right after Phase 0).
2. Tiles and "Now" rows added as each console ships; each console removes its panel from the "Panels" section.
3. Alert strip (once Sun and Earth exist).
4. Timeline (once at least three consoles feed it).
5. Wall mode.
