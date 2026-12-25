# Near-Earth Console — Content

Route `/consoles/near-earth`. Console patch: reuse `public/assets/mission-patches/near-earth-objects.webp`. Heading: **Near-Earth** with the descriptor "What passes close, and what's being watched".

## Layout

Desktop (≥1200 px):

```text
┌──────────────── neows (8) · Close approaches ──────┐┌──── neo-apophis (4) ────┐
│ next 60 days within 10 LD · table                  ││ countdown · fact rows    │
└────────────────────────────────────────────────────┘└──────────────────────────┘
┌──────────────────────────── neo-ruler (12) ────────────────────────────┐
│ Earth ─ ISS ─ GEO ─────── Moon ──────────────── 10 LD   (log scale)     │
└─────────────────────────────────────────────────────────────────────────┘
┌──── neo-sentry (4) ────┐┌──── neo-scout (4) ────┐┌──── neo-fireballs (4) ────┐
└────────────────────────┘└───────────────────────┘└───────────────────────────┘
```

From 768 to 1199 px: close approaches full width, Apophis and ruler full width, then pairs. Below 768 px: close approaches, ruler, Apophis, Sentry, Scout, fireballs.

Decision 2026-12-20 (option B): the planned `neo-approaches` panel and the shipped `neows` panel are one panel. It keeps the `neows` ID, its expanded route `/panels/neows`, and its compact/expanded pattern, and is titled **Close approaches**.

## Panels

### `neows`: Close Approaches (re-pointed from NeoWs to JPL CAD)

```text
CLOSE APPROACHES ───────────────────── JPL CNEOS · next 60 days · within 10 LD · 14 objects
Object        Date (≈UTC)         Distance              Speed       Size (est.)
2026 YV       Dec 21 10:02        2.66 LD · 1.02 M km   8.85 km/s   ~40–90 m
2026 YP       Dec 27 10:02        1.41 LD · 543,000 km  2.32 km/s   ~3.5–8 m
2026 XP5      Jan 3 14:05         2.17 LD · 836,000 km  7.21 km/s   ~21–47 m
…
```

- Distance column: LD to 2 decimals, km rounded to 3 significant figures, and an uncertainty band in the tooltip ("1.41 LD, range 1.40–1.42"). When the band is wider than 10% of the nominal distance, show `±` inline.
- Size: CAD `diameter` (km to m) when present, labeled "measured"; otherwise a range from H labeled "est."; the tooltip explains the formula.
- Sort by date (default) or distance. The row nearest in time is highlighted with a small cyan dot.
- PHA flag: a muted `PHA` chip on rows whose designation appears in the `pha=true` CAD response (the shipped panel's hazard marker, kept). If that second call fails, hide the chips and show "PHA flags unavailable" in the panel footer; the table itself stays `ready`.
- Row click opens the SBDB drawer.
- Compact view (Overview transition period and console grid): the 5 nearest-in-time rows. Expanded view (`/panels/neows`): all rows plus min/max distance, `v_inf`, and time uncertainty (`t_sigma_f`) columns.
- Empty (valid response, zero objects inside 10 LD in 60 days): reuse `neows-icons/all-clear.png` with "No asteroids predicted within 10 lunar distances in the next 60 days."

Sizes in the example above are illustrative layout only; compute them at render time.

### `neo-ruler`: How Close Is Close?

- A horizontal logarithmic ruler from 100 km to 10 LD. Fixed reference ticks with labels: **ISS** 420 km, **GEO** 35,786 km, **Moon** 384,400 km (1 LD), **5 LD**, **10 LD**.
- Upcoming approaches as dots above the line, labeled with designation and date. Dot size is constant (size is not encoded), so no false precision.
- **Apophis 2029** as a dashed outline dot at ≈ 38,000 km (inside GEO), labeled "Apophis · Apr 13, 2029".
- Caption: "Distances measured from Earth's center. 1 lunar distance (LD) = 384,400 km."
- Text alternative: a visually hidden table listing every marker and distance.

### `neo-apophis`: Apophis 2029

```text
APOPHIS · 13 APRIL 2029 ────────────────────────── JPL CAD
  845 days              ← computed live from the viewer's clock (value shown is for 2026-12-20)
Closest approach  21:46 TDB (≈ 21:45 UTC)
Distance          ≈ 38,000 km from Earth's center: inside the geostationary belt
Speed             7.42 km/s relative to Earth
Size              from SBDB phys_par "diameter" when available, otherwise H 19.09 only
Visible to the naked eye from parts of Earth (per NASA). No impact risk in 2029.
```

- The countdown is computed client-side (`Countdown` component), days only. It becomes hours under 3 days.
- Size: show H (19.09) from CAD. Show a diameter only if fetched from SBDB `phys_par`; never type a size by hand.
- The "no impact risk" sentence must come from a cited source (NASA/JPL). Link it, or omit the sentence.

### `neo-sentry`: Impact Risk Watch

- Header metric: "2,280 objects monitored for possible future impacts" (Sentry count, at render time).
- Plain explainer first: "Sentry lists asteroids whose orbits don't yet rule out an impact in the next 100 years. Most are removed as observations improve. The Palermo scale compares an object's risk with the background risk: values below −2 are negligible, between −2 and 0 merit monitoring, and above 0 merit concern."
- Data-driven sentence, for example (2026-12-20): "Highest cumulative Palermo value right now: −0.99 (29075 1950 DA, possible impact year 2880). None above 0." Generate it from data, never hard-code it.
- Top 10 table: designation, years (`2027–2126`), impact probability shown as "1 in 5,800" (rounded, with the raw value in a tooltip), Palermo cumulative and maximum, Torino maximum, diameter (km to m), potential impacts (`n_imp`), last observed.
- Objects last observed more than 10 years ago show the note "few recent observations".

### `neo-scout`: Fresh Discoveries

- "62 objects awaiting confirmation on the Minor Planet Center's NEO Confirmation Page" (count at render time).
- Table: temporary designation (`A11LaYG`), NEO score, PHA score, H, observations, arc (days), rating, approximate close approach (`caDist`, LD), last run time.
- Banner: "Unconfirmed: these orbits are preliminary and often change or disappear."
- Sort by NEO score descending; show only objects with NEO score ≥ 50 by default (toggle "Show all").

### `neo-fireballs`: Fireballs

- Mini map (shared map base, flat) with `near-earth-icons/fireball.png` markers; list beside it.
- Row: date and time (UTC), location ("41.8° S, 173.1° W"), altitude (km), velocity (km/s, when provided), radiated energy (10¹⁰ J) and estimated impact energy (kt).
- Caption: "Bright meteors detected by U.S. government sensors, reported by JPL CNEOS. Most burn up harmlessly."
- Missing lat/lon in a record: list only, no marker, with "Location not reported".
- Empty (none in the window): `near-earth-icons/quiet-atmosphere.png` with "No fireballs reported in this period."

### What changes for the shipped `neows` panel

- Title "Near-Earth Objects" becomes "Close approaches"; the panel ID, `data-panel="neows"`, and `/panels/neows` stay, so links and test selectors keep working.
- The 7-day `start_date`/`end_date` band and its "Dec 20–Dec 26 UTC" label are replaced by "Next 60 days · within 10 LD".
- `EMPTY SKY` copy becomes the CAD empty copy above; the state stays `data-state="empty"`.
- The NeoWs `DATA PAUSED` / `RATE LIMIT REACHED` notice is deleted with the key. A JPL HTTP 429 still renders the generic `rate_limit` state (reusing `neows-icons/rate-limit.png`) with "JPL rate limit reached", never the empty copy.
- Diameter changes from NeoWs's min–max estimate to CAD `diameter` (measured, rare) or the H-based range labeled "est.".

## SBDB drawer (shared by all tables)

```text
2026 YP                                   ×
Apollo-class near-Earth asteroid · Not a PHA
Absolute magnitude H   29.405 (±0.44)
Earth MOID             0.00371 au
Observations           21 over 2 days · last 2026-12-19
Orbit solution         JPL #2
[View in JPL Small-Body Database ↗]
```

## Overview tile (Near-Earth)

```text
NEAR-EARTH ─────────────────────────── JPL CNEOS
Closest next 30 days: 2026 YP · 1.41 LD · Dec 27
14 objects within 10 LD in 60 days
Apophis 2029: 845 days
```

## Copy rules

- Always "lunar distances (LD)" on first use per panel, then "LD".
- Sizes are ranges with "est." unless measured.
- Use "potentially hazardous asteroid (PHA)" only as JPL defines it (MOID ≤ 0.05 au and H ≤ 22). Show it as a flag, not as a headline.
- Never use the words "danger", "threat", or "killer" in UI copy.

## Interactions

- Hovering a ruler dot highlights its table row, and vice versa.
- Sorting controls are buttons with `aria-sort`.
- Fireball map marker focus shows a tooltip; Enter opens the row details.

## Assets

| File | Family | Composition | Alt text |
|---|---|---|---|
| `near-earth-icons/fireball.png` | B (200) | Navy disc, steel ring; a bright white-yellow meteor head at the lower left with a tapering orange-to-transparent tail streaking to the upper right | Marker `aria-label`: "Fireball {date}, {energy} kt" |
| `near-earth-icons/quiet-atmosphere.png` | C (200) | Outline horizon arc with a faint, dashed, short meteor streak high above it; one small cyan star | `""` |
| Reused | C | `neows-icons/all-clear.png` (empty), `neows-icons/rate-limit.png` (JPL HTTP 429 only) | — |
| Glyphs `asteroid`, `lunar-distance`, `palermo`, `discovery`, `fireball`, `countdown` | D (16) | Asteroid: irregular hexagon with one crater dot; lunar distance: small circle and dot joined by a dimension line with end ticks; Palermo: half-gauge arc with needle; discovery: asteroid plus a four-point sparkle; fireball: dot with three trailing lines; countdown: calendar square with a target dot | — |
| Chips `PHA`, `Unconfirmed`, `est.` | CSS | Muted outline chips; `Unconfirmed` uses `warning` text | — |
