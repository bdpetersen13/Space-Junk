# Near-Earth Console — Product Requirements

Status: proposed. Build order 7. Size M. Route `/consoles/near-earth`. **Decision (2026-12-20): option B.** `neows` moves to JPL CAD and `NASA_API_KEY` is deleted, so the project has no credentials. Steps 1–3 of `PLAN.md` (the migration) are small and independent, and can be done any time after Phase 0.

## Problem

The shipped Near-Earth Objects panel (`neows`) lists the next seven days of asteroid approaches from NASA NeoWs. It works, but:

- Distances are raw kilometers ("7,420,000 km"), so readers can't tell whether that is close. Lunar distances and a visual ruler would answer that.
- It shows no uncertainty, no context for risk (impact monitoring), no freshly discovered objects, and no actual impacts (fireballs).
- It is the **only** feature that needs the NASA API key and the only one subject to its shared quota and rate-limit states. JPL's Small-Body Database APIs provide the same close-approach data, and more, without a key.

## Vision

The Near-Earth console answers "Is anything coming close, and should anyone worry?" honestly and calmly. It shows what is passing by this month on a scale people can feel (Earth, the Moon, geostationary satellites), separates "close" from "dangerous", shows the objects astronomers are actively monitoring for impact risk, the ones discovered this week, and the small ones that actually hit the atmosphere as fireballs. It builds toward the one approach everyone will remember: **Apophis, 13 April 2029, about 38,000 km from Earth's center, inside the geostationary belt.**

## Audience

- **Curious visitors**, often worried by headlines, who need calm context.
- **Students:** lunar distance, absolute magnitude, orbit classes, the Palermo scale.
- **Enthusiasts:** Sentry and Scout data and object details.

## Goals

1. Show upcoming close approaches in lunar distances (LD) and km, with uncertainty ranges.
2. Visualize distance on a log ruler with Earth, GEO, the Moon, and the approaches.
3. Show impact-monitoring context (Sentry) in plain language, with the Palermo scale explained.
4. Show recent discoveries awaiting confirmation (Scout/NEOCP), clearly labeled unconfirmed.
5. Show recent fireballs on a map, with energy and altitude.
6. Count down to Apophis 2029 using JPL's numbers.
7. Remove the project's only credential by moving close-approach data from NeoWs to JPL CAD (decided 2026-12-20).

## Non-goals

- Our own orbit determination or impact probability calculations.
- Sensational framing ("city killer", "planet killer"). Show sizes as ranges with their basis.
- Comets and the main belt (out of scope for "near-Earth" here).

## The credential decision (decided 2026-12-20: option B)

| Option | What changes | Pros | Cons |
|---|---|---|---|
| A. Keep NeoWs (not chosen) | `neows` stays; CAD adds the ruler, uncertainty, and 60-day view | No change to shipped behavior or tests | Keeps one credential and NeoWs quota/rate-limit states |
| **B. Move to JPL CAD (chosen)** | `neows` re-pointed to CAD (same panel ID, new contract); `NASA_API_KEY` removed | **Zero credentials** project-wide; richer data; one source of truth | Rewrite the `neows` data layer and tests; CAD reports diameter only when known, otherwise compute a range from H |

Outcome: `neows` keeps its panel ID and route (`/panels/neows`) and becomes **Close approaches**, absorbing the planned `neo-approaches` panel. Its window changes from "every approach in the next 7 days" to "within 10 LD in the next 60 days", which is what "close" should mean. The NeoWs-specific rate-limit copy (`DATA PAUSED`) goes away with the key; `rate_limit` handling stays for any HTTP 429 from JPL. CAD has no PHA field, so a second CAD call with `pha=true` (verified 2026-12-20) flags potentially hazardous asteroids, keeping the shipped panel's PHA marker.

## User stories

- As a visitor, I see "Closest this month: 2026 YP, 1.41 LD (543,000 km) on Dec 27, about 3.5–8 m across (estimated from H 29.4)".
- As a visitor, I see a ruler where that dot sits just past the Moon's orbit, and Apophis 2029 sits inside the GEO ring.
- As a student, I open Impact Risk Watch and read: "8 objects have a cumulative Palermo value at or above −3. None is above 0. Values below −2 mean the risk is less than the everyday background risk."
- As an enthusiast, I see newly discovered objects with their NEO and PHA scores and observation arcs.
- As anyone, I see the latest fireball: "Oct 4, 2026 · 41.8° S, 173.1° W · 26.9 km altitude · 0.18 kt impact energy".

## Functional requirements

| ID | Requirement |
|---|---|
| NEO-FR-01 | Close approaches (`neows`, from CAD): next 60 days within 10 LD of Earth: designation and full name, date and time (TDB, shown as approximately UTC), nominal distance (LD and km), min/max distance, relative velocity (km/s), H, known diameter or an estimated range from H. |
| NEO-FR-02 | Distance ruler: logarithmic scale from Earth's surface to 10 LD with reference marks (ISS 420 km, GEO 35,786 km, the Moon 384,400 km) and the next approaches; Apophis 2029 shown as a dashed future marker. |
| NEO-FR-03 | Impact Risk Watch (Sentry): total count of monitored objects, top 10 by cumulative Palermo scale, each with year range, number of potential impacts, impact probability (as "1 in N"), Palermo cumulative and maximum, Torino maximum, diameter, last observation. |
| NEO-FR-04 | Fresh Discoveries (Scout): unconfirmed NEOCP objects with NEO score, PHA score, H, number of observations, arc (days), rating, and close-approach distance estimate; labeled "Unconfirmed: orbit may change". |
| NEO-FR-05 | Fireballs: the last 10 fireballs, with date, latitude/longitude (where provided), altitude, velocity, radiated energy and impact energy, on a mini map and as a list. |
| NEO-FR-06 | Apophis 2029 countdown from CAD: date and time (TDB 21:46, ≈ 21:45 UTC), distance (0.000254 au ≈ 38,000 km from Earth's center), relative velocity. |
| NEO-FR-07 | Object detail drawer (SBDB) on selection: orbit class, NEO/PHA flags, MOID, H, diameter when known, observation arc, last observation. |
| NEO-FR-08 | Re-point `neows` to CAD with every applicable panel state preserved (ready, empty, request, http, parse, schema), flag PHAs from a `pha=true` CAD call, and delete `NASA_API_KEY` from code, `.env.example`, `AGENTS.md`, tests, and the Vercel project. |
| NEO-FR-09 | Near-Earth tile for the Overview: closest approach in the next 30 days (LD, date), count within 10 LD, and the Apophis countdown in days. |

## Non-functional requirements

- **Freshness:** CAD and Scout hourly; Sentry and fireballs every 6 hours; SBDB per object daily.
- **Clarity:** every estimated size states its basis ("estimated from absolute magnitude H, assuming albedo 0.05–0.25").
- **Time scales:** CAD times are TDB. Show "≈ UTC" with a tooltip explaining the difference of about 69 s.
- **Accessibility:** the ruler has a text table equivalent; no information is conveyed by dot color alone.

## Success measures

- Readers can answer "Is 2026 YP dangerous?" correctly (no: it passes at 1.41 LD, and it is not on Sentry) from the console alone (hallway test).
- `NASA_API_KEY` no longer exists anywhere: code, `.env.example`, `AGENTS.md`, tests, or the Vercel project settings. `git grep NASA_API_KEY` returns nothing.

## Dependencies

- Phase 0 fetch helper. A shared `jpl-ssd.ts` adapter for the CAD, Sentry, Scout, Fireball, and SBDB APIs, which share a response style (`signature` plus `fields`/`data` arrays).

## Risks

| Risk | Mitigation |
|---|---|
| Readers equate Sentry listing with danger | A plain explainer, the Palermo scale legend, and "none above 0" phrasing generated from data |
| Scout objects vanish or change | Label as unconfirmed; show `lastRun`; drop objects missing from the latest run |
| CAD API version change | Check `signature.version` (`"1.5"` verified); a mismatch logs and still parses, but unknown field layouts produce `schema` errors |
| Estimated sizes mislead | Always show a range; prefer CAD `diameter` when present |

## Open questions

1. Distance threshold for the Overview timeline: within 1 LD only, or 5 LD? (Recommended: 5 LD, which keeps the timeline lively without clutter.)
2. Include Earth-approaching comets from CAD (`kind` filter)? (Recommended: later.)

## Milestones

1. `jpl-ssd.ts` adapter, `neows` re-pointed to CAD as Close approaches, `NASA_API_KEY` deleted (can ship before the rest of the console).
2. Apophis countdown and distance ruler.
3. Sentry and Scout.
4. Fireballs and SBDB drawer.
5. Console page, Overview tile, and promotion.
