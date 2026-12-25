# Build the Launches & Crew console

## Summary

Build `/consoles/launches-crew`, the dashboard's departures board and crew roster:

- `launches-next`: a precision-honest countdown to the next launch anywhere
- `launches-upcoming`: the next 10 launches
- `launches-recent`: the last 10, with outcomes
- `crew-in-space`: people aboard the ISS and Tiangong
- `crew-events`: dockings, relocations, spacewalks, flybys

The only source is Launch Library 2 (LL2). It allows 15 requests per hour per IP, and you've decided to stay on the **free tier, with no paid key** (2026-12-20). The whole design must hold a steady 8 requests per hour, with documented levers if 429s appear (`launches-crew/CONTRACT.md`, Request budget).

## Before you start

- Phase 0 and Overview Part A are complete.
- Read `launches-crew/PRD.md`, `launches-crew/CONTENT.md`, and `launches-crew/CONTRACT.md`. The status, precision, and mission-type enumerations were fetched and recorded on 2026-12-20.
- Next.js docs (`node_modules/next/dist/docs/app/`):
  - `getting-started/images.md` (LL2 image hosts, if you use `next/image`)
  - `api-reference/functions/updateTag.md`
- Rule for development: LL2 is rate-limited per IP, and your development machine shares the limit with nothing but itself. Still, never script requests against it. The dev server's cache keeps you at about 8 per hour. Tests always use the mock.

## Structure and data flow

```text
lib/sources/ll2/                  pure, unit-tested
  enums.ts                        status ids → hero eligibility; precision ids → display rule (CONTRACT tables)
  launches.ts                     list parsing, hero selection, year-to-date reading
  stations.ts                     reduction to { name, status, onboardCrew, expeditions, dockedVehicles }
  astronauts.ts                   human filter (type !== Non-Human, status !== Deceased), group by agency
  events.ts
lib/server/sources/ll2.ts         getUpcoming10, getNextDetailed, getPrevious10, getEvents10, getStations, getAstronautsInSpace
components/console/countdown.client.tsx       first built here
app/panels/
  launches-next/  launches-upcoming/  launches-recent/  crew-in-space/  crew-events/
app/consoles/launches-crew/{page.tsx, summary.ts}
public/assets/launches-icons/{launch-pad.png, no-launches.png}
public/assets/mission-patches/launches-crew.webp
```

- **Six cached calls,** with revalidates exactly as in the budget table (1,800 s for upcoming and next-detailed; 3,600 s for previous, events, stations, and astronauts). Tags as in the contract.
- **Failures:**
  - HTTP 429 becomes `rate_limit` with `retryAt` from `Retry-After` (the existing helper parses it).
  - LL2 is a stop-on-error provider in `politeness.ts`, so Retry stays disabled until `retryAt`.
  - Keep the last good data visible during background revalidation: Next serves the stale entry while it revalidates.
  - A cached failure shows its own error.
- **Countdown:** the server sends the ISO `net`, the precision id, and the status `abbrev`. The client `Countdown` ticks every second and pauses while the tab is hidden.

## Build order

### Step 1: Register the source and fixtures

- Harness: `LL2_BASE_URL` (prefix `/ll2/`). Default replies: valid empty pages (`{ count: 0, next: null, previous: null, results: [] }`) for every endpoint.
- Fixtures (`tests/fixtures/ll2/`), illustrative, using shapes from the contract:
  - an upcoming list whose first launch is `In Flight` and whose second is `Go`;
  - a Month-precision launch;
  - a launch with `net` 5 minutes in the past still marked `Go`;
  - stations with `onboard_crew` 7 and 6;
  - astronauts including "Starman" (Non-Human) and "Laika" (Non-Human, Deceased);
  - three events.
- Politeness: `ll2` minimum 1,800 s, timeout 8 s, stop-on-error.
- **Done when:** the harness serves LL2 paths.

### Step 2: Pure parsers and rules (unit tests first)

- `enums.ts`:
  - hero-eligible status ids are 1 (Go), 2 (TBD), 8 (TBC), and 5 (Hold);
  - 6 (In Flight) and 9 (Deployed) count as already launched;
  - the precision display rules for all 17 ids follow the contract table;
  - match on `id` and cross-check `abbrev`;
  - an unknown id → the `name` verbatim with no countdown.
- `launches.ts`:
  - the hero is the first eligible launch with `net > now − 2 h`;
  - `mission` may be `null`;
  - `image` carries `credit` and `license { name, link }`.
- `stations.ts`: the reduction above. `onboard_crew` and `docked_vehicles` are **numbers**.
- `astronauts.ts`: filter out Non-Human and Deceased; group by `agency.abbrev`; produce "N of M" against the stations total.
- Unit tests:
  - AC-LNC-01 (Month → "NET January 2027", no countdown);
  - AC-LNC-02 (Starman and Laika excluded);
  - AC-LNC-03 counts ("13 people aboard two stations", "Names (10 of 13 listed by Launch Library 2)");
  - AC-LNC-06 (In Flight skipped);
  - every precision id;
  - a `null` mission.
- **Done when:** the unit tests pass.

### Step 3: LL2 adapter

- `lib/server/sources/ll2.ts` defines six functions matching the budget table rows:
  - `launches/upcoming/?limit=10`
  - `launches/upcoming/?limit=1&mode=detailed`
  - `launches/previous/?limit=10`
  - `events/upcoming/?limit=10`
  - `space_stations/?status__ids=1&mode=detailed`
  - `astronauts/?in_space=true&limit=30&mode=list`
- Never follow `next`. Reduce stations inside `select` (the detailed response is 186 KB; the result is under 1 KB).
- **Verify the detailed-mode webcast field names** once, through the dev server, by inspecting `getNextDetailed()`'s raw response in a temporary log. Record the `vid_urls` item fields in `launches-crew/CONTRACT.md` §1, then remove the log.
- Add a unit test asserting the adapter configuration sums to ≤ 8 requests per hour: for each function, 3,600 ÷ its revalidate. This guards the budget against casual edits.
- **Done when:** the unit tests pass, and the contract records the verified `vid_urls` fields.

### Step 4: `Countdown` component

- `components/console/countdown.client.tsx` takes props `{ net, precisionId, statusAbbrev }`:
  - Second or Minute precision: a ticking `T − HH:MM:SS`, plus the date and time in UTC and the viewer's local time;
  - Hour: "T − about N h";
  - TBD, TBC, or Hold status: no seconds, plus "Date to be confirmed";
  - past T−0 while still Go: "Launch time reached · awaiting update", never negative (AC-LNC-05);
  - pauses when `document.hidden` and resumes from the real clock;
  - the visual timer has `aria-live="off"`, and a static, readable label sits beside it ("Launch scheduled for Dec 20, 2026 at 20:59 UTC").
- **Done when:** unit tests with a fake clock cover each branch, and an e2e test covers AC-LNC-05.

### Step 5: `launches-next` (hero)

- Layout per `launches-crew/CONTENT.md`:
  - image with credit and license, the license name linked;
  - name and status chip (the word from `abbrev`; colors per CONTENT);
  - rocket `full_name` and provider;
  - the countdown, window, pad and location, and mission type and orbit;
  - "Watch webcast" only when a URL exists;
  - `probability` and `weather_concerns` only when present;
  - a "Webcast live" chip when `webcast_live` is true (static, no pulse);
  - no image → `launch-pad.png` at 96 px.
- **Fallback:** if the detailed call fails and the list call succeeds, render from the list with the inline note "Webcast links unavailable".
- **States:**
  - empty: "No upcoming launches listed." with `no-launches.png`;
  - `rate_limit`: "Launch data paused", "Rate limit reached", and the reset time or "Reset time unavailable", never the empty copy (AC-LNC-04);
  - other kinds stay distinct.
- **Done when:** AC-LNC-01, 04, 05, and 06 pass in e2e.

### Step 6: `launches-upcoming` and `launches-recent`

- **Upcoming:**
  - 10 rows: precision-aware date, name, rocket, provider, short pad location, and status chip;
  - clicking a row expands the mission description, pad, window, and image;
  - an optional "Map" tab shows pads on the Phase 0 map base (flat, `launch-pad.png` markers) with a list fallback. Build it last, and skip it if time is short (`launches-crew/PRD.md` LNC-FR-02 marks it optional).
- **Recent:**
  - 10 rows with outcome chips (`Success`, `Failure`, `Partial Failure`);
  - `failreason` in an expandable row.
  - The header metric "Orbital launch attempts in {year}: N" uses `orbital_launch_attempt_count_year` from the most recent launch **only after** you confirm its meaning in the LL2 docs (CONTRACT §2). Otherwise omit the metric.
- **Done when:** ready, empty, and error tests pass for both panels.

### Step 7: `crew-in-space` and `crew-events`

- **Crew:**
  - headline: the sum of `onboard_crew` ("13 people aboard two stations");
  - one row per station: crew count, expeditions, and docked vehicles;
  - names grouped by agency, under "Names (N of M listed by Launch Library 2)" when the counts differ;
  - don't assign people to stations (LL2 doesn't say);
  - optional thumbnails with credit and license on hover.
  - Stations and astronauts fail independently: with stations failing, show no headline count but keep the names; with astronauts failing, show the counts and an inline error for the names.
- **Events:**
  - the next 10 events, with date (`date_precision`), type chip, name, location, and links (`info_urls`, `vid_urls`);
  - desktop timeline, mobile list;
  - empty: "No upcoming events listed."
- **Done when:** AC-LNC-02 and 03 pass in e2e, plus each independent-failure case.

### Step 8: Console page and Overview integration

- `app/consoles/launches-crew/page.tsx`: the `launches-crew/CONTENT.md` layout (next 8 + crew 4; upcoming 6 + recent 6; events 12). The attribution footer reads "Launch data: Launch Library 2 by The Space Devs", plus per-image credits and licenses where images appear.
- **Overview Part B:**
  - `summary.ts`: the primary source is upcoming ("Next: {name}"); lines are the people in space ("13 people in space (ISS 7 · Tiangong 6)") and the next event;
  - add the tile;
  - add the "Now" rows "Next launch" (the `Countdown` in compact form) and "In space" (the ISS position line moves into this row's detail);
  - no legacy panel to remove;
  - set `shipped: true`.
- **Assets:**
  - `mission-patches/launches-crew.webp` (family A);
  - `launches-icons/launch-pad.png` (B) and `no-launches.png` (C);
  - the 16 px glyphs (`rocket`, `capsule`, `astronaut`, `spacewalk`, `docking`, `relocation`, `flyby`, `webcast`, `weather`).
- **Done when:** the console appears in the navigation, the "Now" stack shows all three rows, and AC-OVR-01 passes. Rendering `/` must add **no** LL2 request beyond what the console makes, which matters most here because of the hourly limit.

### Step 9: Watch the budget in production

- Log one line per real upstream LL2 request (source, path, status) from the adapter. Don't log a line per cache hit.
- After deploying, check the logs over a day: the steady state should be about 8 requests per hour, with zero 429s.
- If 429s appear, apply the contract's levers in order: longer revalidates, then folding the detailed call into the list call, then longer revalidates for events, stations, and astronauts. Don't add a key.
- **Done when:** a day of logs shows the expected rate. Note the result in `todo/README.md`.

### Step 10: Promote and clean up

- Promote `launches-crew/CONTRACT.md` (with the enumeration tables), fold the chips and the countdown into `DESIGN.md`, and delete `todo/launches-crew/`.

## Panel states

From `launches-crew/CONTRACT.md`:

| Panel | `ready` | `empty` | `error` and special cases |
|---|---|---|---|
| `launches-next` | An eligible upcoming launch exists | Valid, none qualifies → "No upcoming launches listed." | `rate_limit` (reset time or "Reset time unavailable"), request, http, parse, schema. Detailed fails and list works → render without webcast links, plus an inline note. |
| `launches-upcoming` | ≥ 1 launch | Valid, 0 results | as above |
| `launches-recent` | ≥ 1 launch | Valid, 0 results | as above |
| `crew-in-space` | ≥ 1 active station | Valid, 0 active stations | Stations and astronauts fail independently |
| `crew-events` | ≥ 1 event | Valid, 0 events | as above |

## Test plan and defaults

- **Unit:** precision rules (all 17), hero eligibility (all 9 statuses), the human filter, the N-of-M computation, the station reduction, the budget sum ≤ 8 per hour, and the countdown branches with a fake clock.
- **E2E:** AC-LNC-01 to AC-LNC-06, the detailed-call fallback, crew independent failures, events states, tile states, the "Now" rows, and no-added-load.
- **Defaults:** budget 8 per hour (upcoming and next 1,800 s; the rest 3,600 s); hero cutoff `net > now − 2 h`; countdown pauses in hidden tabs; no autoplay video; times shown as UTC first, local time in parentheses.
