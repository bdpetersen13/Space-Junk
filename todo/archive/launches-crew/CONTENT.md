# Launches & Crew Console — Content

Route `/consoles/launches-crew`. Console patch: new `public/assets/mission-patches/launches-crew.webp`. Heading: **Launches & Crew** with the descriptor "Who's going up, and who's up there".

## Layout

Desktop (≥1200 px):

```text
┌─────────────────── launches-next (8) — Next launch ───────────────────┐┌── crew-in-space (4) ──┐
│ image · name · countdown · provider/rocket · pad · mission · webcast │ │ 13 people in space    │
└───────────────────────────────────────────────────────────────────────┘└───────────────────────┘
┌──────── launches-upcoming (6) ────────┐┌──────── launches-recent (6) ────────┐
└───────────────────────────────────────┘└─────────────────────────────────────┘
┌──────────────────────── crew-events (12) ─────────────────────────┐
└────────────────────────────────────────────────────────────────────┘
```

From 768 to 1199 px: next launch full width, crew full width, then pairs. Below 768 px: next launch, crew, upcoming, events, recent.

## Panels

### `launches-next`: Next Launch

```text
NEXT LAUNCH ─────────────────────────────────────── Launch Library 2 · updated 05:31 UTC
[launch image, credit: SpaceX · CC BY-NC 2.0]
Starlink Group 15-21                                        GO
Falcon 9 Block 5 · SpaceX
T − 14 : 32 : 10
Dec 20, 2026 · 20:59:29 UTC  (your time: 12:59:29 PST)
Window 20:59–21:29 UTC
Pad: Space Launch Complex 40 · Cape Canaveral SFS, FL, USA
Mission: Communications · Low Earth Orbit
[Watch webcast ↗]   (only when LL2 provides a URL)
```

Illustrative layout; render live values.

**Countdown rules by `net_precision`:**

| Precision (`net_precision.name`, all 17 values verified 2026-12-20) | Display |
|---|---|
| Second or Minute | `T − HH:MM:SS` ticking; date and time in UTC and the viewer's time |
| Hour | `T − about N h`; time rounded to the hour, with "approx." |
| Morning or Afternoon | "Morning of Dec 21, 2026" / "Afternoon of Dec 21, 2026"; no countdown |
| Day | "NET Dec 21, 2026" plus "in N days"; no time |
| Week | "NET week of Dec 21, 2026"; no countdown |
| Month | "NET January 2027"; no countdown |
| Quarter 1–4, Year Half 1–2 | "NET Q1 2027", "NET H2 2027"; no countdown |
| Year, Fiscal Year, Decade | "NET 2027", "NET FY 2027", "NET 2020s"; no countdown |
| Unknown value | Show `net_precision.name` verbatim and no countdown |

- When the status is `TBD` or `TBC`, show the date per precision but hide seconds, and add "Date to be confirmed".
- When `T−0` passes and the status is not yet updated: "Launch time reached · awaiting update", never negative numbers.
- When `webcast_live` is true, show a "Webcast live" chip (static, no pulse).
- Image: `image.image_url` with `image.credit` and `image.license.name` linked to `image.license.link`. No image → the `launches-icons/launch-pad.png` illustration at 96 px.

### `launches-upcoming`: Launch Schedule

- The next 10 launches as rows: date (precision-aware), name, rocket, provider, pad location (short), status chip.
- Optional "Map" tab: pads as `launches-icons/launch-pad.png` markers (shared map base, flat), with a list fallback.
- Empty (valid response, no upcoming launches in the result): `launches-icons/no-launches.png` with "No upcoming launches listed."

### `launches-recent`: Recent Launches

- The last 10 launches: date, name, rocket, provider, outcome chip (`Success`, `Failure`, `Partial failure`), and the failure reason in an expandable row when `failreason` is present.
- Header metric: "Orbital launch attempts in 2026: N" from `orbital_launch_attempt_count_year` on the most recent launch.

### `crew-in-space`: People in Space

```text
PEOPLE IN SPACE ────────────────────────────── Launch Library 2
13 people aboard two stations
International Space Station        7 aboard · Expedition 75 · 6 vehicles docked
Tiangong                           6 aboard · Shenzhou 23, Shenzhou 24 · 2 vehicles docked
───────────────────────────────────────────
Names (10 of 13 listed by Launch Library 2)
Jessica Watkins (NASA) · Luke Delaney (NASA) · Anil Menon (NASA) · Joshua Kutryk (CSA)
Anna Kikina (RFSA) · Pyotr Dubrov (RFSA) · Sergey Teteryatnikov (RFSA)
Tang Hongbo (CNSA) · Zhu Yangzhu (CNSA) · Wu Yi (CNSA)
```

The values above are the 2026-12-20 data, used as a layout example; render live.

- The headline count is the sum of `onboard_crew` across active stations.
- The names list uses astronauts with `in_space=true`, excluding `type.name === "Non-Human"` and `status.name === "Deceased"`. When the name count differs from the headline, show "Names (N of M listed by Launch Library 2)".
- Group names by agency. Don't guess which station each person is on; LL2's astronaut list doesn't say.
- Optional portrait thumbnails from `image.thumbnail_url`, with credit and license on hover.

### `crew-events`: Upcoming Events

- A horizontal timeline (desktop) or list (mobile) of the next 10 events: date (with `date_precision`), type chip (Docking, Spacecraft Relocation, Flyby, EVA…), name, location, and links (`info_urls`, `vid_urls`).
- Examples from the 2026-12-20 data: Dec 21 "Crew-13 Crew Dragon Relocation" (Spacecraft Relocation); Dec 24 "Solar Orbiter Venus Flyby" (Flyby); Jan 31, 2027 "Boeing Starliner-1 Docking" (Docking).
- Empty: "No upcoming events listed."

## Overview tile (Launches & Crew)

```text
LAUNCHES & CREW ─────────────────── Launch Library 2
Next: Starlink Group 15-21 · T−14:32:10
13 people in space (ISS 7 · Tiangong 6)
Next event: Dec 21 · Crew-13 Dragon relocation
```

## Copy rules

- Use "NET" (no earlier than) for any precision coarser than a day, and explain it in a tooltip on first use.
- Status chip words come from LL2's `abbrev` (Go, TBD, TBC, Success, Failure, …). Never invent statuses.
- Times: UTC first, then the viewer's local time in parentheses.
- Provider and rocket names as LL2 writes them.

## Interactions

- Clicking a schedule row expands its details (mission description when present, pad, window, image).
- The "Add to calendar" idea is out of scope: an `.ics` download would be fine privacy-wise, but defer it.
- The countdown pauses its ticking when the tab is hidden (the `DashboardRefresh` pattern), resuming from the real clock.

## Assets

| File | Family | Composition | Alt text |
|---|---|---|---|
| `mission-patches/launches-crew.webp` | A (512) | A rocket rising on a gentle curved trajectory from a short pad on the horizon arc at the lower left, toward a small space-station silhouette (truss and two panels) at the upper right. The trajectory is a dashed pale-blue line; the single cyan accent is the dot where the trajectory meets the station's orbit (an arc across the top). A short, stylized exhaust plume. Sparse sparkle stars. | `""` |
| `launches-icons/launch-pad.png` | B (200) | Navy disc, steel ring; a pale-white rocket glyph standing upright with a small cyan flame at its base and a tiny service tower beside it | Marker `aria-label`: "{pad name}, {location}" |
| `launches-icons/no-launches.png` | C (200) | Outline rocket on an outline pad, with a dashed trajectory arc that fades out; one cyan dot at the arc's end | `""` |
| Glyphs `rocket`, `capsule`, `astronaut`, `spacewalk`, `docking`, `relocation`, `flyby`, `webcast`, `weather` | D (16) | Rocket: upright with fins; capsule: truncated cone; astronaut: helmet outline with visor; spacewalk: small figure with a tether line; docking: two arrows meeting a port ring; relocation: curved arrow around a port; flyby: dot passing a circle on an arc; webcast: play triangle in a circle; weather: cloud | — |
| Status chips | CSS | `Go` and `Success` in accent-soft text; `TBD`/`TBC` muted; `Hold` and `Partial failure` `warning`; `Failure` `error`. Word always printed. | — |
