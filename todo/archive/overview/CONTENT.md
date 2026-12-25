# Overview (Mission Control Hub) — Content

Route `/`. Console patch: new `public/assets/mission-patches/overview.webp`. Header keeps the existing wordmark ("Space Junk"), rotating Earth mark, descriptor ("Earth Mission-Control Dashboard"), and local clock, and adds console navigation.

## Layout

Desktop (≥1200 px, 12 columns, 20 px gutters, 32 px margins, per `DESIGN.md`):

```text
HEADER  ◐ Space Junk   Earth Mission-Control Dashboard      Overview Orbit Earth Sun Near-Earth Deep Space Launches & Crew Sky    Local 23:48 PST
┌─ alert strip (12), only when official alerts exist ────────────────────────────────────────────┐
│ ⏸ NOAA SWPC · Watch · G1 (minor) geomagnetic storm predicted Dec 20–21 · issued Dec 18 14:57 UTC › │
└────────────────────────────────────────────────────────────────────────────────────────────────┘
┌──────────────────── apod (8) ─────────────────────┐┌──────── now (4) ────────┐
│ (existing APOD panel, unchanged)                  ││ NEXT LAUNCH  T−14:32:10 │
│                                                   ││ SPACE WEATHER Kp 1.67   │
│                                                   ││ IN SPACE  13 people     │
└───────────────────────────────────────────────────┘└─────────────────────────┘
┌ Orbit (3) ┐┌ Earth (3) ┐┌ Sun (3) ┐┌ Near-Earth (3) ┐
┌ Deep Space (3) ┐┌ Launches & Crew (3) ┐┌ Sky (3) ┐┌ (empty slot or Spotlight teaser (3)) ┐
┌──────────────────────────── timeline (12) ─────────────────────────────────┐
│  ◂ past 24 h │ NOW │ next 7 days ▸                                       │
└─────────────────────────────────────────────────────────────────────────────┘
FOOTER  Data sources · Attributions · How this works
```

(Glyphs in the sketch stand in for the DESIGN.md SVG glyphs; never use emoji.)

From 768 to 1199 px: APOD full width, the "Now" stack as a three-column row, tiles 2 per row, timeline full width. Below 768 px: alert strip, APOD, Now (stacked), tiles (1 per row), timeline (vertical list).

The eighth tile slot shows the **Observatory Spotlight teaser** (a thumbnail of the newest Spotlight entry with the "First light" chip) once Deep Space ships, so the grid stays balanced at 4 × 2.

## Header navigation

- Text links in `metadata` type, uppercase, 44 px targets. The current console is marked with the cyan dash (the panel-heading motif) and `aria-current="page"`.
- Narrow screens: a "Consoles" menu button opening a list.

## "Now" stack (`overview-now`)

Three rows, each linking to its console:

| Row | Content | Source | When unavailable |
|---|---|---|---|
| Next launch | Name (truncated), countdown per precision rules | Launches & Crew | "Launch data unavailable" (muted) |
| Space weather | Kp value + band word + G/R/S chips | Sun | "Space weather unavailable" |
| In space | "13 people" + "ISS 7 · Tiangong 6" | Launches & Crew | "Crew data unavailable" |

Rows appear as their consoles ship. Right after Phase 0 the stack shows only the ISS position line from the existing ISS panel data ("ISS over the South Pacific · Live"). The Sun console adds the space-weather row; Launches & Crew adds the next-launch and in-space rows (and the ISS line then moves into the in-space row's detail).

## Console tiles (`overview-tile-{console}`)

**Anatomy (all tiles):**

```text
— SUN                                     NOAA SWPC · 05:46 UTC
Kp 1.67  Quiet                 R0  S0  G0
Tomorrow: G1 minor expected
Latest flare: B2.7 · Dec 18                               ›
```

- Title row: the cyan dash, console name (uppercase `panel-heading`), source and time (`metadata`, muted, right-aligned).
- Headline: `data` type at 20 px (one size up from body), at most 28 characters.
- Up to two supporting lines.
- The whole tile is a link to the console (the one exception to "don't make the whole panel look clickable": tiles are navigation, with a hover and focus outline).
- States: **ready**; **stale** (muted text plus the hourglass glyph plus "Last updated {time}"); **error** (outlined triangle glyph, "Space weather unavailable", the specific cause in `metadata`); **empty** (the console's own empty copy, for example "No open Earth events").

The headline and supporting lines for each tile are defined in that console's `CONTENT.md` ("Overview tile" section).

## Alert strip (`overview-alerts`)

- One row per alert, at most 3, then "+N more alerts".
- Row anatomy: level glyph (pause glyph in `warning` for watches; outlined triangle in `error` for warnings and red levels), source, type, headline (verbatim agency wording where available), issue time, and a link to the console panel and to the agency.
- Strip background: `surface-raised` with a 2 px left rule in `warning` or `error`. No full-width color fills.
- Each row can be collapsed for the session (in memory only; it returns on reload). There is no permanent dismissal, because that would need storage.
- Qualifying alerts are defined in `overview/CONTRACT.md`.

## Timeline (`overview-timeline`)

```text
 Dec 19          Dec 20 ┃NOW       Dec 21           Dec 23            Dec 24        Dec 27          Jan 4
 ●M 5.8 Turkey   ●G1 fcst┃         ●Crew-13         ●Conjunction      ●Full Moon    ●2026 YP        ●Quadrantids
  (GDACS Orange)  21–24 UTC         relocation       9 m · 14.3 km/s                 1.41 LD          peak
```

- Desktop: a horizontal scrolling track with day ticks; items stack when crowded; keyboard: left/right arrows move between items.
- Mobile: a vertical list grouped by day.
- Item anatomy: type glyph, time (local, with precision), title, one detail, source; click opens the item's panel (for example the conjunction opens `orbit-conjunctions` with that row selected).
- Past items muted at 60% opacity; the "Now" marker is a thin cyan line labeled "Now".
- Legend chips to filter by type: Launches, Events, Close approaches, Space weather, Earth, Sky.

## Wall mode (`/wall`)

- **Scenes (in order):** Overview summary (Now stack + tiles, enlarged) → Orbit (debris field globe + census numbers) → Earth (globe + quakes list) → Sun (latest SDO image + scales + Kp gauge) → Near-Earth (ruler + next approach) → Deep Space (DSN complexes) → Launches & Crew (next launch countdown + people in space) → Sky (moon phase + upcoming meteor shower; location-free only).
- Each scene: 45 s default (Orbit and Earth 60 s); a thin progress bar at the bottom (static under reduced motion: a "Scene 3 of 8" label instead).
- Persistent corner: wordmark and clock (24 px), with "Space Junk · Wall mode" in `metadata`.
- Type scale: body 18 px, headlines 32 px, for viewing at 3 m and beyond.
- Layout drifts by ±4 px per loop to reduce burn-in.
- Controls (hidden until a key or mouse move): pause/play, previous/next, exit to `/`.

## Transition period: the "Panels" section

Until every console exists, the shipped panels that haven't moved yet sit in a section titled **Panels** below the tiles, in today's order and sizes (`neows`, `donki`, `eonet`, `iss`; APOD is already the hero). Each console's ship step removes its panel from this section and adds its tile. When the section is empty it disappears. No placeholder tiles appear for consoles that don't exist yet.

## Copy rules

- Tiles say one true thing each. No marketing language.
- The alert strip quotes agencies; we never paraphrase severity.
- The timeline uses past tense for past items ("Earthquake M 5.8 in Turkey") and plain nouns for future ones ("Full Moon").

## Assets

| File | Family | Composition | Alt text |
|---|---|---|---|
| `mission-patches/overview.webp` | A (512) | "Mission control" badge: a wide Earth limb arc across the lower third; above it, three concentric orbit arcs (as if seen edge-on, slightly tilted), each carrying a small object (a satellite square, a debris shard, an asteroid polygon); at the top, the single cyan accent, a small dot like a signal light. Sparse sparkle stars. Navy fill, steel ring, no text. | `""` |
| `overview-icons/all-quiet.png` | C (200) | Outline horizon line inside the circle with a low, small outline Sun or planet disc rising and a single cyan dot above it; conveys "calm". Used in the alert strip area only on the wall mode summary ("No active alerts"). | `""` |
| Glyphs `launch`, `event`, `approach`, `conjunction`, `space-weather`, `quake`, `moon`, `meteor`, `eclipse`, `alert-watch`, `alert-warning` | D (16) | Reuse the console glyphs (see each console's `CONTENT.md`); `alert-watch` = pause bars, `alert-warning` = outlined triangle with an exclamation mark (the existing state glyphs in `panel-state.tsx`) | — |
