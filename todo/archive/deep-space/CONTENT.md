# Deep Space Console — Content

Route `/consoles/deep-space`. Console patch: new `public/assets/mission-patches/deep-space.webp`. Heading: **Deep Space** with the descriptor "Who's out there, how far, and what they see".

## Layout

Desktop (≥1200 px):

```text
┌──────────────────────── dsn-now (12) — Who's phoning home ────────────────────────┐
│ ┌ Goldstone ─────────┐ ┌ Madrid ─────────────┐ ┌ Canberra ───────────┐            │
│ │ 23:48 local · night│ │ 08:48 local · day   │ │ 18:48 local · day   │            │
│ │ DSS-26 → JWST  ↓28M│ │ DSS-63 → Voyager 1  │ │ DSS-43 → …          │            │
│ └────────────────────┘ └─────────────────────┘ └─────────────────────┘            │
└────────────────────────────────────────────────────────────────────────────────────┘
┌────────── deep-space-distances (6) ──────────┐┌──────── deep-space-spotlight (6) ────────┐
│ fleet on a log ruler + table (light-time)    ││ Roman's first images · carousel           │
└──────────────────────────────────────────────┘└──────────────────────────────────────────┘
┌──────── deep-space-mars (6) ────────┐┌──────── deep-space-exoplanets (6) ────────┐
└─────────────────────────────────────┘└───────────────────────────────────────────┘
```

From 768 to 1199 px: DSN full width with complexes stacked in a row of three cards (scroll-snap if needed), then pairs. Below 768 px: single column in the order DSN, distances, spotlight, Mars, exoplanets.

The illustrative values in the sketches above are layout only, not data.

## Panels

### `dsn-now`: Who's Phoning Home (Deep Space Network Now)

**Per complex card:**

```text
GOLDSTONE · California, USA                     23:48 local (UTC−8) · Night
─────────────────────────────────────────────────────────────────────
DSS-26 · 34 m        James Webb Space Telescope
  ↓ Downlink  K-band   28 Mbps
  ↓ Downlink  S-band   40 kbps
  ↑ Uplink    S-band   carrier
  Activity: Spacecraft telemetry, tracking, and command
  Pointing: az 133° · el 58°
DSS-14 · 70 m        Engineering upgrades (no spacecraft)
DSS-25 · 34 m        Very Long Baseline Interferometry
```

- Spacecraft names come from `config.xml` (`friendlyName`, for example "James Webb Space Telescope"), falling back to the code (`JWST`) with "unknown spacecraft code".
- Dishes with placeholder targets (`DSN`, `TEST`) show their activity and "no spacecraft".
- Data rates: format `dataRate` (bits per second) as kbps or Mbps with 3 significant figures. A rate of 0 on an active uplink displays "carrier" (no data rate).
- Arrows and words together: "↓ Downlink", "↑ Uplink". Inactive signals are hidden.
- Day or night at each complex: computed from its coordinates and the time (astronomy-engine or the terminator helper), shown as a small sun or moon glyph with the word.
- Header line: "Tracking 8 spacecraft right now · NASA Deep Space Network · Updated 23:48:36 local" (the `timeUTC` attribute converted to the viewer's local time).
- A dish with no targets shows `deep-space-icons/dish-idle.png` at 32 px with "Idle".
- A small explainer: "Three complexes about 120° apart in longitude keep every deep-space mission in view as Earth turns."

**States:** ready; empty (feed valid but no dish has a spacecraft target: "No spacecraft being tracked at this moment", rare); error ("DSN Now feed unavailable (HTTP 503)." plus a link to NASA's DSN Now page).

### `deep-space-distances`: Where Are They Now

- A logarithmic ruler from 0.01 au to 200 au, with the Sun–Earth distance (1 au), Jupiter (~5 au), Pluto's mean distance (~39.5 au), and **1 light-day** (173.145 au) as reference marks. Spacecraft are labeled dots.
- Table:

```text
Spacecraft            Distance from Earth       Signal travel time    Trend
Voyager 1             173.48 au · 25.95 B km    24 h 3 min            receding 12.1 km/s
Voyager 2             145.48 au                 20 h 10 min           receding 24.1 km/s
New Horizons          67.25 au                  9 h 19 min            receding
Lucy                  6.08 au                   50 min 32 s           approaching
Juno                  4.75 au                   39 min 32 s           approaching
Parker Solar Probe    1.45 au                   12 min 2 s            receding
Psyche                1.37 au                   11 min 26 s           approaching
Solar Orbiter         0.59 au                   4 min 54 s            receding
Europa Clipper        0.11 au                   54.6 s                receding
James Webb Space Tel. 0.0114 au · 1.70 M km     5.7 s                 —
```

  Values above are from Horizons for 2026-12-20 00:00 UT, as a layout example. Render live values.
- Milestone badge, generated from data: when distance ≥ 173.145 au, show "Beyond one light-day" (Voyager 1 since November 2026).
- Caption: "Distances from Earth's center, computed by JPL Horizons for 00:00 UTC today. Signal travel time is one way at the speed of light."

### `deep-space-spotlight`: Observatory Spotlight

- Carousel (one large image, a thumbnail strip below) of manifest entries, newest release first.
- Each slide: title, release date, mission ("Nancy Grace Roman Space Telescope"), a two-sentence description written from NASA's caption, credit line verbatim, "Read NASA's article ↗", and "Featured on APOD Dec 8, 2026 ›" when `apodDate` is set (an internal link to `/panels/apod?apod=2026-12-08`).
- Header: "First light: Roman Space Telescope · Released Dec 7, 2026" with the badge `First light`.
- Image fit: `object-fit: contain` on a dark backing; the thumbnail strip uses `cover`.
- Beta Carinae is a coronagraph **video**. Show its thumbnail (once verified) with a play link to NASA's page, or a text card if no still is available.
- Footer: "Spotlight curated by Space Junk · Updated Dec 20, 2026".

### `deep-space-mars`: Mars Today

- Two columns: **Perseverance** (sol 2,073) and **Curiosity** (sol 5,108). For each, the 6 newest raw images as a grid of thumbnails (`small` size), with instrument name, sol, and UTC capture time on hover or focus. Clicking opens the `large` image in a lightbox with the caption and credit "NASA/JPL-Caltech".
- Label: "Raw images: unprocessed and uncalibrated, as received from Mars."
- Empty: `deep-space-icons/no-raw-images.png` with "No raw images received recently for {rover}."

### `deep-space-exoplanets`: Exoplanet Census

- Big number: "**6,488** confirmed exoplanets" (NASA Exoplanet Archive).
- A horizontal bar chart by discovery method: Transit 4,803 · Radial velocity 1,207 · Microlensing 296 · Imaging 99 · Transit timing 29 · Eclipse timing 17 · Astrometry 17 · Orbital brightness modulation 9 · Pulsar timing 8 · Pulsation timing 2 · Disk kinematics 1. Values as of 2026-12-20; render live.
- "Discovered in 2026 so far: 399 (2025: 246 · 2024: 260)."
- Plain explainer of the top two methods (one sentence each).

## Overview tile (Deep Space)

```text
DEEP SPACE ──────────────────────── NASA DSN · live
Tracking 8 spacecraft right now
Voyager 1: signal takes 24 h 3 min to reach us
Spotlight: Roman's first images
```

## Copy rules

- Use the mission's full friendly name on first mention, then its short name.
- Light-time format: under 1 min → seconds with one decimal; under 1 h → `m min s s`; otherwise `h h m min`.
- Distances: au with 2 decimals above 1 au, 3–4 significant figures below; km in millions (M) or billions (B) in the tooltip.
- Never say "live image" for rover raw images. Say "latest received".

## Interactions

- DSN dish rows expand on click to show all signals and pointing.
- Hovering a spacecraft on the distance ruler highlights its table row.
- Spotlight: arrow keys move slides; Esc closes the lightbox; focus returns to the thumbnail.
- Mars lightbox: arrow keys move between images; the caption is announced.

## Assets

| File | Family | Composition | Alt text |
|---|---|---|---|
| `mission-patches/deep-space.webp` | A (512) | A large dish antenna (DSN 70 m style, parabolic dish on a pedestal) standing on a horizon arc at the bottom, tilted up and to the right. Three concentric signal arcs travel from it toward a small spacecraft silhouette (Voyager-like: a dish with a long boom) near the top right. The single cyan accent is a dot on the outermost signal arc. Sparse sparkle stars. Navy fill, steel ring, no text. | `""` decorative |
| `mission-patches/observatory-spotlight.webp` | A (512) | A space telescope silhouette (a cylindrical tube with a flat sunshade panel angled beneath it) at the lower left, pointing at a spiral galaxy drawn in pale-blue line art at the upper right. The cyan accent is one bright point of light (a star) inside the galaxy's arm. | `""` |
| `deep-space-icons/dish-idle.png` | C (200) | Outline dish pointing straight up, with no signal arcs; a small cyan dot at the feed horn | `""` (text says "Idle") |
| `deep-space-icons/no-raw-images.png` | C | Outline rover side view (six wheels, mast camera) inside a dashed rectangular frame | `""` |
| `deep-space-icons/dsn-dish-marker.png` (+`@2x`) | E (32/64) | Monochrome dish silhouette for the optional complexes globe | `aria-label` "{complex} Deep Space Communications Complex" |
| Glyphs `uplink`, `downlink`, `light-time`, `spacecraft`, `rover`, `exoplanet`, `telescope`, `milestone` | D (16) | Uplink: arrow up from a dish base; downlink: arrow down into a dish; light-time: clock face with a wave tail; spacecraft: dish plus boom; rover: box with two wheels and a mast; exoplanet: star with a small dot crossing in front; telescope: angled tube on a tripod; milestone: flag on a pole | — |
| Chips `First light`, `Beyond one light-day`, band chips `S`/`X`/`K`/`Ka` | CSS | Outline chips. `First light` uses the accent color text (the one sanctioned cyan use in this panel); band chips are muted. | Text is the label |
