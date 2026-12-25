# Launches & Crew Console — Data Source Contract

Active contract for `/consoles/launches-crew`, its Overview tile, and the Next launch / In space rows in `overview-now`. Checked live on 2026-12-19 and 2026-12-20; `vid_urls`/`info_urls` and `orbital_launch_attempt_count_year` semantics verified against Launch Library 2 v2.3.0 documentation.

## Shared rules for this console

- **Launch Library 2 (LL2) by The Space Devs**, API version 2.3.0, base `https://ll.thespacedevs.com/2.3.0/`. Free and keyless. The official page states: "You can make 15 requests an hour without a key. Supporters on Patreon get a key with higher limits." ([thespacedevs.com/llapi](https://thespacedevs.com/llapi)) **Decision (2026-12-20): no key.** The design stays well within the free limit.
- The limit is **per IP**. Serverless egress IPs can be shared. Every request goes through the server cache (`fetchSource` with provider `"ll2"`), and the steady-state budget below holds for the whole deployment.
- Each real upstream LL2 request logs one server line (`[LL2] source="Launch Library 2" path="..." status=...`). Cache hits log nothing.
- On HTTP 429, `fetchSource` returns `{ status: "error", kind: "rate_limit", retryAt }`, using `Retry-After` if present, and enforces `stopOnError` backoff until `nextAttemptAt`. Panels show `Launch data paused`, `Rate limit reached`, and the reset time (or `Reset time unavailable`).
- LL2 list endpoints are paginated (`count`, `next`, `previous`, `results`). Never follow `next`; every query uses `limit` and reads a single page.
- Development and CI must use mocks (`LL2_BASE_URL` pointing to Playwright's local mock server), never production.
- **Test override:** `LL2_BASE_URL` (default `https://ll.thespacedevs.com/2.3.0`).

### Request budget (steady state)

| Request | Mode | Revalidate | Cache tag | Requests/hour |
|---|---|---|---|---|
| `launches/upcoming/?limit=10` | normal | 1,800 s | `ll2-upcoming-10` | 2 |
| `launches/upcoming/?limit=1&mode=detailed` | detailed | 1,800 s | `ll2-next-detailed` | 2 |
| `launches/previous/?limit=10` | normal | 3,600 s | `ll2-previous-10` | 1 |
| `events/upcoming/?limit=10` | normal | 3,600 s | `ll2-events-upcoming` | 1 |
| `space_stations/?status__ids=1&mode=detailed` | detailed | 3,600 s | `ll2-stations-active` | 1 |
| `astronauts/?in_space=true&limit=30&mode=list` | list | 3,600 s | `ll2-astronauts-in-space` | 1 |
| **Total** | | | | **8 / 15** |

**Budget levers, in order, if HTTP 429s appear in logs** (no paid key):

1. Raise `launches/upcoming/?limit=10` and `launches/upcoming/?limit=1&mode=detailed` to 3,600 s → **6 / 15**.
2. Drop the separate detailed call: request `launches/upcoming/?limit=10&mode=detailed` once and reduce it in the cache (verify payload stays well under 2 MB) → **5 / 15**.
3. Raise events, stations, and astronauts to 7,200 s → **3.5 / 15**.

## 1. Upcoming launches

- **Endpoints:** `GET {LL2}/launches/upcoming/?limit=10` (normal mode) and `GET {LL2}/launches/upcoming/?limit=1&mode=detailed` (detailed mode for webcast URLs).
- **Launch fields (normal mode):** `id`, `url`, `name`, `slug`, `status` { `id`, `name`, `abbrev`, `description` }, `last_updated`, `net` (ISO Z), `net_precision` { `id`, `name`, `abbrev`, `description` }, `window_start`, `window_end`, `image` { `image_url`, `thumbnail_url`, `credit`, `license` { `name`, `link` } }, `probability` (0–100; `-1` or `null` means unset), `weather_concerns`, `failreason`, `launch_service_provider` { `name` }, `rocket` { `configuration` { `name`, `full_name`, `variant` } }, `mission` { `name`, `description`, `type`, `orbit` { `name`, `abbrev` } } (may be `null`), `pad` { `name`, `latitude`, `longitude`, `location` { `name` } }, `webcast_live`, `orbital_launch_attempt_count_year`.
- **Detailed-mode `vid_urls` fields (verified LL2 2.3.0 `VidURL` schema):** array of `{ priority: number, source?: string | null, publisher?: string | null, title?: string | null, description?: string | null, feature_image?: string | null, url: string, type?: { id: number, name: string } | null, language?: { id: number, name: string, code: string } | null, start_time?: string | null, end_time?: string | null, live?: boolean }`. Sort ascending by `priority` and attach to the hero launch only when `detailed.id === hero.id`. If the detailed call fails while the normal list succeeds, render the hero from the list with the inline note `"Webcast links unavailable"`.
- **Hero selection:** first launch in `launches/upcoming/?limit=10` whose status ID is hero-eligible (`1` Go, `2` TBD, `8` TBC, `5` Hold, cross-checked against `abbrev`) and whose `net > now − 2 hours`. `In Flight` (`6`) and `Deployed` (`9`) count as already launched.

### Launch status enumeration (`config/launch_statuses`)

| ID | `name` | `abbrev` | Hero? |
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

### NET precision enumeration (`config/net_precisions`)

| ID | `name` | `abbrev` | Display rule |
|---|---|---|---|
| 0, 1 | Second, Minute | SEC, MIN | Ticking `T − HH:MM:SS` (`T − HH:MM` when status is TBD, TBC, or Hold) |
| 2 | Hour | HR | `"T − about N h"` with rounded UTC hour (`approx.`) |
| 3, 4 | Morning, Afternoon | AM, PM | `"Morning of Dec 21, 2026"` / `"Afternoon of Dec 21, 2026"`, no countdown |
| 5 | Day | DAY | `"NET Dec 21, 2026 · in N days"`, no time of day |
| 6 | Week | WK | `"NET week of Dec 21, 2026"`, no countdown |
| 7 | Month | M | `"NET January 2027"`, no countdown |
| 8–11 | Quarter 1–4 | Q1–Q4 | `"NET Q1 2027"` … `"NET Q4 2027"`, no countdown |
| 12, 13 | Year Half 1, 2 | H1, H2 | `"NET H1 2027"`, `"NET H2 2027"`, no countdown |
| 14 | Year | Y | `"NET 2027"`, no countdown |
| 15 | Fiscal Year | FY | `"NET FY 2027"`, no countdown |
| 16 | Decade | DEC | `"NET 2020s"`, no countdown |

Match on `id` and cross-check `abbrev`; an unknown ID or mismatched abbreviation renders `name` verbatim with no countdown. When `now >= net` and the launch remains hero-eligible, render `"Launch time reached · awaiting update"` (never negative).

### Mission types (`config/mission_types`, 23 values)

Human Exploration, Astrophysics, Planetary Science, Heliophysics, Earth Science, Lunar Exploration, Robotic Exploration, Test Flight, Communications, Resupply, Navigation, Tourism, Suborbital, Dedicated Rideshare, Government/Top Secret, Technology, Materials Science, Biology, Space Situational Awareness, Mission Extension, Test Target, Unknown (plus empty name on ID 16, ignored).

## 2. Previous launches

- **Endpoint:** `GET {LL2}/launches/previous/?limit=10`. Same launch schema as above; `failreason` carries the recorded failure explanation when non-empty.
- **Year-to-date metric:** In LL2 2.3.0, `orbital_launch_attempt_count_year` is the running sequential global counter of orbital launch attempts in that launch's calendar year (excluding suborbital flights, where it is `null`). Read it from the most recent launch when present as a positive integer (`"Orbital launch attempts in {year}: N"`); omit the metric if absent.

## 3. Space stations and crew

- **Endpoint:** `GET {LL2}/space_stations/?status__ids=1&mode=detailed` (~186 KB raw).
- **Reduction (in cache):** `{ name, shortName, status, onboardCrew, expeditions: [name], dockedVehicles }` per active station (< 1 KB). Both `onboard_crew` and `docked_vehicles` must be non-negative integers.

## 4. Astronauts in space

- **Endpoint:** `GET {LL2}/astronauts/?in_space=true&limit=30&mode=list`.
- **Filtering:** Exclude `type.name === "Non-Human"` (such as Starman and Laika) and `status.name === "Deceased"` (or non-null `date_of_death`). Group remaining humans by `agency.abbrev` (falling back to `agency.name` or `"Independent"`). Never assign astronauts to stations because LL2's astronaut list does not identify their station.
- **Discrepancy disclosure:** Headline uses the stations' `onboard_crew` sum (`"13 people aboard two stations"`), labeled `"per Launch Library 2"`. When the filtered astronaut count `N` differs from the station total `M`, title the roster `"Names (N of M listed by Launch Library 2)"`.

## 5. Upcoming events

- **Endpoint:** `GET {LL2}/events/upcoming/?limit=10`.
- **Fields:** `id`, `name`, `type` { `name` }, `date` (ISO Z), `date_precision`, `location`, `description`, `webcast_live`, `info_urls[]` (`{ priority, title, url }`), `vid_urls[]` (`{ priority, title, publisher, url }`).

## Panel states and acceptance criteria

| Panel | `ready` | `empty` | `error` and special cases |
|---|---|---|---|
| `launches-next` | Eligible upcoming launch exists | Valid response, none qualifies → `"No upcoming launches listed."` | `rate_limit` (`"Launch data paused"`, `"Rate limit reached"`, reset time or `"Reset time unavailable"`), request, http, parse, schema. Detailed failure + list success → render without webcasts plus `"Webcast links unavailable"`. |
| `launches-upcoming` | ≥ 1 launch | Valid, 0 results | as above |
| `launches-recent` | ≥ 1 launch | Valid, 0 results | as above |
| `crew-in-space` | ≥ 1 active station or ≥ 1 astronaut | Both valid and empty | Stations and astronauts fail independently |
| `crew-events` | ≥ 1 event | Valid, 0 events → `"No upcoming events listed."` | as above |

- **AC-LNC-01 (Precision):** Month precision renders `"NET January 2027"` with no countdown and no time of day.
- **AC-LNC-02 (Non-humans excluded):** `"Starman"` and `"Laika"` never appear in the crew roster.
- **AC-LNC-03 (Count disclosure):** Stations reporting 7 + 6 with 10 listed humans renders `"13 people aboard two stations"` and `"Names (10 of 13 listed by Launch Library 2)"`.
- **AC-LNC-04 (Rate limit vs empty):** HTTP 429 renders `rate_limit` with `"Launch data paused"`, `"Rate limit reached"`, and reset time (or `"Reset time unavailable"`), never empty copy.
- **AC-LNC-05 (No negative T−0):** Past `net` while still `Go` renders `"Launch time reached · awaiting update"`.
- **AC-LNC-06 (In Flight skipped):** Hero skips `In Flight` / `Deployed` launches and picks the first eligible upcoming launch.
