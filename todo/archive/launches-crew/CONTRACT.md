# Launches & Crew Console — Data Source Contract

Status: proposed contract for the Launches & Crew console. Checked live on 2026-12-19 and 2026-12-20. Shared rules in `todo/README.md` apply.

## Shared rules for this console

- **Launch Library 2 (LL2) by The Space Devs**, API version 2.3.0, base `https://ll.thespacedevs.com/2.3.0/`. Free and keyless. The official page states: "You can make 15 requests an hour without a key. Supporters on Patreon get a key with higher limits." ([thespacedevs.com/llapi](https://thespacedevs.com/llapi)) **Decision (2026-12-20): no key.** The design must live within the free limit.
- The limit is **per IP**. Serverless egress IPs can be shared. Every request goes through the server cache, and the steady-state budget below must hold for the whole deployment.
- LL2 exposes an `api-throttle` endpoint (listed at the API root) for checking remaining calls. Don't call it routinely: it may count against the limit. Use it only in a manual diagnostic.
- On HTTP 429, return `{ status: "error", kind: "rate_limit", retryAt }`, using `Retry-After` if present (the existing helper already parses it). Keep showing the last cached good data where the panel supports it.
- LL2 list endpoints are paginated (`count`, `next`, `previous`, `results`). Never follow `next`; every query uses `limit` and reads a single page.
- `mode=list` and `mode=normal` return fewer fields than `mode=detailed`. The modes below were chosen to keep payloads small.
- Development and CI must use mocks (Playwright's local mock server), never production, so local work doesn't spend the production budget. The Space Devs also run a development server (`lldev.thespacedevs.com`); check its current status and limits in their docs before relying on it.
- **Test override:** `LL2_BASE_URL` (default `https://ll.thespacedevs.com/2.3.0`).

### Request budget (steady state)

| Request | Mode | Revalidate | Requests/hour |
|---|---|---|---|
| `launches/upcoming/?limit=10` | normal | 1,800 s | 2 |
| `launches/upcoming/?limit=1&mode=detailed` (next launch: webcasts, probability) | detailed | 1,800 s | 2 |
| `launches/previous/?limit=10` | normal | 3,600 s | 1 |
| `events/upcoming/?limit=10` | normal | 3,600 s | 1 |
| `space_stations/?status__ids=1&mode=detailed` | detailed | 3,600 s | 1 |
| `astronauts/?in_space=true&limit=30&mode=list` | list | 3,600 s | 1 |
| **Total** | | | **8 / 15** |

**Budget levers, in order, if HTTP 429s appear in the logs** (no paid key):

1. Raise `launches/upcoming/?limit=10` and the detailed next-launch call to 3,600 s → **6 / 15**.
2. Drop the separate detailed call: request `launches/upcoming/?limit=10&mode=detailed` once and reduce it in the cache (measure the response first; it must stay well under 2 MB) → **5 / 15**.
3. Raise events, stations, and astronauts to 7,200 s → **3.5 / 15**.

Each lever trades freshness for headroom; the countdown still ticks client-side from the cached `net`.

## 1. Upcoming launches

- **Endpoint:** `GET {LL2}/launches/upcoming/?limit=10`. Verified: `count` 474 upcoming.
- **Launch fields (verified, normal mode):** `id`, `url`, `name`, `slug`, `launch_designator`, `status` { `id`, `name`, `abbrev`, `description` }, `last_updated`, `net` (ISO Z), `net_precision` { `id`, `name`, `abbrev`, `description` }, `window_start`, `window_end`, `image` { `image_url`, `thumbnail_url`, `credit`, `license` { `name`, `link` }, … }, `infographic`, `probability`, `weather_concerns`, `failreason`, `hashtag`, `launch_service_provider` { `name`, … }, `rocket` { `configuration` { `name`, `full_name`, `variant`, `families` } }, `mission` { `name`, `type`, `orbit` { `name`, `abbrev` } } (may be `null`), `pad` { `name`, `latitude`, `longitude`, `location` { `name` } }, `webcast_live`, `program`, `orbital_launch_attempt_count`, `orbital_launch_attempt_count_year`, `location_launch_attempt_count(_year)`, `pad_launch_attempt_count(_year)`, `agency_launch_attempt_count(_year)`.
- **Not in normal mode:** `vid_urls`. Request the next launch in `mode=detailed` to get webcast URLs; verify the detailed field names on first implementation.
- **Verified sample:** "Falcon 9 Block 5 | Amazon Leo (LF-04)", status `Success`, `net_precision` `{ "name": "Minute", "abbrev": "MIN" }`, window 2026-12-19T08:54:00Z–11:18:00Z, pad "Space Launch Complex 40", location "Cape Canaveral SFS, FL, USA", mission type "Communications", orbit "Low Earth Orbit" (LEO). Image credit "SpaceX", license "CC BY-NC 2.0".
- **Also seen (2026-12-20):** "Falcon 9 Block 5 | Starlink Group 15-21" `net` 2026-12-20T20:59:29Z, `Go`; "Starship | Starlink Group 31-3 (Starship Flight 16)" `net` 2026-12-20T21:00:00Z, `Go`.
- **Note:** the "upcoming" list can briefly include a launch that just happened (status `Success` above). The hero picks the first launch whose status `abbrev` is `Go`, `TBD`, `TBC`, or `Hold` and whose `net` is later than now minus 2 hours. `In Flight` and `Deployed` count as already launched.
- **Enumerations (fetched once on 2026-12-20; `count` 9 and 17):**

| `config/launch_statuses` id | `name` | `abbrev` | Hero? |
|---|---|---|---|
| 1 | Go for Launch | Go | Yes |
| 2 | To Be Determined | TBD | Yes (no seconds) |
| 8 | To Be Confirmed | TBC | Yes (no seconds) |
| 5 | On Hold | Hold | Yes (no seconds) |
| 6 | Launch in Flight | In Flight | No: already launched |
| 9 | Payload Deployed | Deployed | No: already launched |
| 3 | Launch Successful | Success | No |
| 4 | Launch Failure | Failure | No |
| 7 | Launch was a Partial Failure | Partial Failure | No |

| `config/net_precisions` id | `name` | `abbrev` | Display rule (see `CONTENT.md`) |
|---|---|---|---|
| 0, 1 | Second, Minute | SEC, MIN | Ticking `T − HH:MM:SS` |
| 2 | Hour | HR | "T − about N h" |
| 3, 4 | Morning, Afternoon | AM, PM | "Morning of Dec 21" / "Afternoon of Dec 21" (local to the pad; LL2 doesn't say, so add "launch-site time" only after confirming in its docs), no countdown |
| 5 | Day | DAY | "NET Dec 21, 2026 · in N days" |
| 6 | Week | WK | "NET week of Dec 21, 2026" |
| 7 | Month | M | "NET January 2027" |
| 8–11 | Quarter 1–4 | Q1–Q4 | "NET Q1 2027" |
| 12, 13 | Year Half 1, 2 | H1, H2 | "NET H1 2027" |
| 14 | Year | Y | "NET 2027" |
| 15 | Fiscal Year | FY | "NET FY 2027" |
| 16 | Decade | DEC | "NET 2020s" |

  Match on `id` (stable) with `abbrev` as a cross-check; an unknown id renders `name` verbatim with no countdown.
- **Mission types (fetched once on 2026-12-20, 23 values)** for the Overview timeline allowlist: Human Exploration, Astrophysics, Planetary Science, Heliophysics, Earth Science, Lunar Exploration, Robotic Exploration, Test Flight, Communications, Resupply, Navigation, Tourism, Suborbital, Dedicated Rideshare, Government/Top Secret, Technology, Materials Science, Biology, Space Situational Awareness, Mission Extension, Test Target, Unknown, and one entry with an empty name (id 16; ignore it).
- **Cache:** tags `ll2-upcoming-10`, `ll2-next-detailed`.

## 2. Previous launches

- **Endpoint:** `GET {LL2}/launches/previous/?limit=10`. Same fields as above. `failreason` is a string when a failure is recorded.
- **Year-to-date:** `orbital_launch_attempt_count_year` on the most recent launch appears to be that launch's ordinal for the year, so it would serve as the year's attempt count so far. Confirm these semantics in the LL2 docs before labeling it "Orbital launch attempts in {year}", and don't sum the values yourself.
- **Cache:** tag `ll2-previous-10`.

## 3. Space stations and crew

- **Endpoint:** `GET {LL2}/space_stations/?status__ids=1&mode=detailed` (186 KB). Reduce inside the cache.
- **Verified response (2026-12-20):** `count` 2: "Tiangong space station" (status Active) and "International Space Station" (status Active).
- **Station fields (verified):** `id`, `url`, `name`, `image`, `status` { `name` }, `founded`, `deorbited`, `description`, `orbit` (`"Low Earth Orbit"`), `type`, `owners`, `active_expeditions[]` { `id`, `url`, `name`, `start`, `end` } (no crew in this mode), `height`, `width`, `mass`, `volume`, `onboard_crew` (**number**: ISS 7, Tiangong 6), `docked_vehicles` (number: ISS 6, Tiangong 2), `docking_location`, `active_docking_events`.
- **Verified expeditions:** ISS "Expedition 75"; Tiangong "Shenzhou 23" and "Shenzhou 24" (two active, consistent with a crew handover).
- **Reduction:** `{ name, status, onboardCrew, expeditions: [name], dockedVehicles }` per station (< 1 KB).
- **Cache:** tag `ll2-stations-active`.

## 4. Astronauts in space

- **Endpoint:** `GET {LL2}/astronauts/?in_space=true&limit=30&mode=list`
- **Fields (verified):** `id`, `url`, `name`, `status` { `name` } (for example `Active`, `Deceased`), `agency` { `abbrev`, … }, `image` { `thumbnail_url`, `credit`, `license` }, `type` { `id`, `name` } (`Government`, `Non-Human`, …), `in_space`, `time_in_space`, `eva_time`, `age`, `date_of_birth`, `date_of_death`, `nationality`, `bio`, `wiki`, `last_flight`, `first_flight`, `social_media_links`.
- **Verified quirk:** 12 results, including **Starman** (type Non-Human, SpaceX) and **Laika** (type Non-Human, Deceased, `date_of_death` 1957-11-03). Filter `type.name !== "Non-Human"` and `status.name !== "Deceased"` → 10 humans.
- **Cross-source disagreement (verified 2026-12-20):** stations' `onboard_crew` sum = 13; astronauts filtered = 10; Open Notify `astros.json` = 12 (9 ISS + 3 Tiangong). **Rules:** the headline uses the stations' `onboard_crew`; the names list uses astronauts and states "N of M listed". Don't use Open Notify (plain HTTP only, hand-maintained, and it disagrees).
- **Cache:** tag `ll2-astronauts-in-space`.

## 5. Upcoming events

- **Endpoint:** `GET {LL2}/events/upcoming/?limit=10`
- **Fields (verified):** `id`, `url`, `name`, `info_urls`, `vid_urls`, `image`, `date` (ISO Z), `date_precision`, `slug`, `type` { `name` }, `description`, `webcast_live`, `location`, `duration`, `updates`, `last_updated`.
- **Verified events:** "Crew-13 Crew Dragon Relocation" (Spacecraft Relocation, 2026-12-21T11:20:00Z); "Solar Orbiter Venus Flyby" (Flyby, 2026-12-24T00:00:00Z); "Boeing Starliner-1 Docking" (Docking, 2027-01-31T00:00:00Z).
- **Cache:** tag `ll2-events-upcoming`.

## Panel states

| Panel | `ready` | `empty` | `error` and special cases |
|---|---|---|---|
| `launches-next` | A non-final upcoming launch exists | Valid response with no qualifying launch → "No upcoming launches listed." | `rate_limit` (with reset time or "Reset time unavailable"), request, http, parse, schema. Detailed-mode failure with normal-mode success → render from normal mode without webcast links (inline note). |
| `launches-upcoming` | ≥ 1 launch | Valid, 0 results | as above |
| `launches-recent` | ≥ 1 launch | Valid, 0 results | as above |
| `crew-in-space` | ≥ 1 active station | Valid, 0 active stations (not expected) | Stations and astronauts fail independently: stations failing → no headline count, names still shown; astronauts failing → counts shown, names replaced by an inline error |
| `crew-events` | ≥ 1 event | Valid, 0 events | as above |

## Browser-verifiable acceptance criteria

### AC-LNC-01: Precision is honored

**Given** the next launch has `net_precision.name` `"Month"` and `net` 2027-01-01T00:00:00Z:
- The hero shows "NET January 2027" with no ticking countdown and no time of day.

### AC-LNC-02: Non-humans are excluded

**Given** astronauts include "Starman" (Non-Human) and "Laika" (Non-Human, Deceased):
- Neither name appears in the names list.

### AC-LNC-03: Count disagreement is disclosed

**Given** stations report `onboard_crew` 7 and 6 and the filtered astronauts number 10:
- The headline says "13 people aboard two stations", and the names header says "Names (10 of 13 listed by Launch Library 2)".

### AC-LNC-04: The rate limit is distinct from empty

**Given** LL2 returns HTTP 429 with `Retry-After: 1200` and no cached data exists:
- `launches-next` shows the `rate_limit` state with "Launch data paused", "Rate limit reached", and the reset time. It doesn't show "No upcoming launches listed."

### AC-LNC-05: T−0 never goes negative

**Given** the hero launch's `net` is 5 minutes in the past and its status is still `Go`:
- The countdown reads "Launch time reached · awaiting update".

### AC-LNC-06: A launch in flight is not "next"

**Given** the upcoming list's first launch has status `In Flight` and the second has `Go`:
- The hero shows the second launch.
