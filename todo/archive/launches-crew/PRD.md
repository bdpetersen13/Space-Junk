# Launches & Crew Console — Product Requirements

Status: proposed. Build order 5. Size S. Route `/consoles/launches-crew`. **Decision (2026-12-20): free tier only, no paid LL2 key** (personal project).

## Problem

Spaceflight's most human moments (a launch countdown, a crew on station, a spacewalk, a docking) are absent from the dashboard. There is no way to see what launches next, who is in space right now, or what notable events (dockings, relocations, flybys) are coming. Launch cadence is also part of the orbital-crowding story the Orbit console tells. CelesTrak's last-30-days set shows the result; this console shows the cause.

## Vision

The Launches & Crew console is the dashboard's departures board and crew roster. A countdown to the next launch anywhere in the world, honest about how precise the time is. A schedule and a record of recent launches with outcomes. The people aboard the ISS and Tiangong, and the next spacewalks, dockings, and flybys.

## Audience

- **Curious visitors:** "When is the next launch? Can I watch it?"
- **Space fans:** schedule, providers, pads, outcomes, crews.
- **Educators:** a live "people in space" count.

## Goals

1. A trustworthy countdown to the next launch that respects the time's precision (minute, hour, day, month…).
2. The next 10 launches and the last 10 launches with status and outcome, provider, rocket, pad, mission, and orbit.
3. People in space by station, with active expeditions and docked vehicles.
4. Upcoming spaceflight events (dockings, relocations, spacewalks, flybys).
5. Stay within Launch Library 2's free limit (15 requests per hour per IP) with room to spare.

## Non-goals

- Live launch video embeds that autoplay. Link to webcasts; no autoplay.
- Launch probability forecasting of our own. Show LL2's `probability` and `weather_concerns` only when present.
- Suborbital tourism coverage beyond what LL2 includes.

## User stories

- As a visitor, I see "Next launch: Starlink Group 15-21 · Falcon 9 · T−14:32:10 · Cape Canaveral". When the time is known only to the month, I see "NET January 2027", not a fake seconds countdown.
- As a fan, I scan the next 10 launches with status chips (Go, TBD, TBC, Hold) and the last 10 with outcomes (Success, Failure, Partial failure).
- As an educator, I see "13 people aboard the ISS (7) and Tiangong (6)", with the names that LL2 lists and the active expeditions.
- As anyone, I see "Dec 21: Crew-13 Dragon relocation" and "Dec 24: Solar Orbiter Venus flyby" in an events list.

## Functional requirements

| ID | Requirement |
|---|---|
| LNC-FR-01 | Next launch hero: name, provider, rocket (`full_name`), pad and location, mission name/type/orbit, status chip, launch window, countdown honoring `net_precision`, image with credit and license, webcast links when available, `probability`/`weather_concerns` when present. |
| LNC-FR-02 | Upcoming schedule: the next 10 launches with date (precision-aware), name, provider, rocket, pad, status; a map of pads (optional). |
| LNC-FR-03 | Recent launches: the last 10 with outcome chips and a `failreason` when present; year-to-date orbital launch attempt count from LL2's `orbital_launch_attempt_count_year` on the latest launch. |
| LNC-FR-04 | People in space: per active station, the onboard crew count (`onboard_crew`), active expeditions, docked vehicle count, plus the names of humans with `in_space=true` (non-humans excluded). |
| LNC-FR-05 | Upcoming events: the next 10 events (type, name, date with precision, location, webcast and info links). |
| LNC-FR-06 | Launches & Crew tile for the Overview: next launch countdown and name, people in space. |
| LNC-FR-07 | Rate-limit handling: on HTTP 429 show the `rate_limit` error kind with the retry time when LL2 provides one. Keep cached data visible during background revalidation. |

## Non-functional requirements

- **Request budget:** ≤ 8 LL2 requests per hour for the whole deployment in steady state (see the contract's budget table).
- **Freshness:** upcoming and next launch ≤ 30 min; events, stations, astronauts, and previous launches ≤ 60 min. The countdown ticks client-side every second.
- **Licensing:** LL2 images carry per-image credit and license (CC BY-NC 2.0 on the image seen). Display both. If the site ever becomes commercial, re-check image licenses.
- **Accessibility:** the countdown has an `aria-live="off"` visual timer and a static, readable label ("Launch scheduled for Dec 20, 2026 at 20:59 UTC") so screen readers aren't spammed every second.

## Success measures

- Zero HTTP 429s from LL2 in normal operation (monitor server logs).
- Countdown precision always matches LL2's `net_precision`.

## Dependencies

- Phase 0 fetch helper. `Countdown` and `StatusChip` components.
- Shared map base (optional pad map).

## Risks

| Risk | Mitigation |
|---|---|
| The 15 requests/hour limit is per IP, and serverless egress IPs can be shared with other tenants | Long revalidates, caching typed failures, a clear `rate_limit` state that keeps the last good data visible. No paid key (decided 2026-12-20). If 429s show up, pull the budget levers in `CONTRACT.md` (longer revalidates first, then folding the detailed next-launch call into the list call). |
| Crew counts disagree across sources (verified: station `onboard_crew` 7 + 6 = 13; LL2 astronauts `in_space` lists 10 humans; Open Notify says 12) | Headline uses station `onboard_crew` (13), labeled "per Launch Library 2". The names list notes "Names available for 10 of 13". Don't mix in Open Notify. |
| `in_space=true` includes non-humans (verified: "Starman", type Non-Human, status Active; "Laika", type Non-Human, status Deceased, died 1957-11-03) | Exclude `type.name === "Non-Human"`, which removes both. Also exclude any record with `status.name === "Deceased"` as a guard. |
| Scrubs and slips make a countdown wrong | Revalidate the next launch every 30 min; show `last_updated`; status chip "TBD/TBC" disables the seconds display |
| A launch that already lifted off is shown as "next" | LL2's status list (verified 2026-12-20) has nine values. Treat `In Flight`, `Deployed`, `Success`, `Failure`, and `Partial Failure` as already launched; only `Go`, `TBD`, `TBC`, and `Hold` qualify for the hero |

## Open questions

1. Include a Starship dashboard (LL2 has `dashboard/starship`)? (Recommended: Phase 2.)
2. Should the Overview timeline include every launch or only crewed and notable ones? (Recommended: crewed, new-vehicle, and NASA/ESA/JAXA/ISRO science launches, plus the next launch of any kind.)

## Milestones

1. LL2 adapter + next launch hero + upcoming list.
2. Recent launches.
3. Stations and crew; events.
4. Overview tile and timeline feed.
