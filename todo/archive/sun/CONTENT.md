# Sun Console — Content

Route `/consoles/sun`. Console patch: reuse `public/assets/mission-patches/space-weather.webp`. Heading: **Sun** with the descriptor "Space weather from the Sun to Earth".

## Layout

Desktop (≥1200 px, 12-column grid, DESIGN.md spacing):

```text
┌──────────────── sun-now (8) ────────────────┐┌──── sun-imagery (4) ────┐
│ R ░ S ░ G ░  scales today + 3 days           ││ live Sun image          │
│ Kp gauge · Kp forecast strip · wind summary  ││ 193 · 171 · HMI · C3    │
└──────────────────────────────────────────────┘└─────────────────────────┘
┌──────── sun-xray (6) ────────┐┌──────── sun-wind (6) ─────────┐
│ 24 h X-ray flux, flare bands │ speed · density · Bt/Bz       │
└──────────────────────────────┘└───────────────────────────────┘
┌──────── sun-aurora (6) ──────┐┌── sun-cme (3) ──┐┌ sun-alerts (3) ┐
│ globe with OVATION oval      ││ last 30 days    ││ last 7 days    │
└──────────────────────────────┘└─────────────────┘└────────────────┘
┌────────────── sun-cycle (8) ───────────────┐┌── donki (4) storm history ──┐
└────────────────────────────────────────────┘└─────────────────────────────┘
```

From 768 to 1199 px: `sun-now` full width, then panels in pairs. Below 768 px: single column in the order `sun-now`, `sun-imagery`, `sun-xray`, `sun-wind`, `sun-aurora`, `sun-alerts`, `sun-cme`, `sun-cycle`, `donki`.

The story reads top to bottom: **now**, then **what the Sun did** (flares), then **what arrived** (wind), then **what it means at Earth** (aurora, alerts), then **long-term context** (cycle, storm history).

## Panels

### `sun-now` — Space Weather Now (hero)

- **Scales row.** Three chips: `R0 Radio blackouts`, `S0 Radiation storms`, `G0 Geomagnetic storms`, each with its NOAA text ("none", "minor", …). Beside them, a compact three-day strip from `noaa-scales.json` keys `1`–`3`: expected G level and R/S probabilities (for example "Dec 21 · G1 minor · R1–2 1% · S1 1%"). Chip colors: level 0 muted, 1–2 `warning`, 3–5 `error`. The level number always appears as text.
- **Kp gauge.** Reuse `app/panels/donki/kp-gauge.tsx`. The value is the latest `estimated_kp` from the 1-minute product; the label shows its band, aligned with NOAA (decided 2026-12-20): **Quiet** (Kp ≤ 3.33), **Active** (3.67–4.33), **Storm · G1 minor** … **Storm · G5 extreme** (Kp ≥ 4.67; G level from `CONTRACT.md` §2d). The arc segments are drawn at Kp 3.5 and 4.5 so every reading sits inside the segment of its band. Below it: "Official 3-hour Kp 1.67 · 00:00–03:00 UTC". Mark the reading stale after 15 minutes without a new 1-minute sample, using the hourglass illustration.
- **Band vs. NOAA's current G scale.** The band comes from the latest 1-minute estimate; NOAA's G chip comes from `noaa-scales.json`, which follows the official 3-hour Kp. They can briefly differ (estimate at Kp 5.33, official G0). Show both, never hide one, and label the band "(estimated)" when it is above NOAA's current G level.
- **Kp forecast strip.** 24 bars (3 days × 8 blocks of 3 hours). Observed blocks solid, estimated hatched, predicted outlined. Blocks at G1+ carry a small `G1` label. Text summary: "Highest expected: Kp 5.00 (G1) Dec 20 21–24 UTC".
- **Wind summary.** "Solar wind 395 km/s · Bt 4 nT · Bz +1 nT" with its time. Bz is southward when negative: label "Bz −7 nT (southward)" so the sign is never the only cue.
- **Panel label (top right):** "NOAA SWPC · Updated 05:46 UTC".

**States**

| State | Shows |
|---|---|
| ready | All of the above |
| ready (stale) | Gauge muted, hourglass, "Last estimate 05:31 UTC" |
| partial | Scales failed but Kp succeeded (or the reverse): show the working part and an inline error row with Retry for the failed feed |
| error | `role="alert"` with the specific cause (for example "NOAA SWPC returned HTTP 503."), Retry |

There is no `empty` state: these products always contain values. An empty array is a `schema` error.

### `sun-imagery` — The Sun Today

- One large image with tabs: **AIA 193 Å** (default; corona, coronal holes), **AIA 171 Å** (loops), **HMI** (visible sunspots), **LASCO C3** (coronagraph; CMEs leave the Sun here).
- Caption per tab, in plain words: "Extreme ultraviolet at 193 Å shows the hot corona. Dark patches are coronal holes, where fast solar wind escapes."
- Credit line: "Image: NASA/SDO and the AIA and HMI science teams" or "Image: SOHO/LASCO (ESA & NASA)".
- Timestamp: "Latest available image". Never invent a capture time. The image itself carries a burned-in timestamp; the expanded view may add the HTTP `Last-Modified` time, read server-side.
- Image failure: `sun-icons/image-unavailable.png` with "SDO image unavailable" and a retry link that reloads the image.

### `sun-xray` — Solar Flares

- Log-scale chart of the last 24 hours of the 0.1–0.8 nm channel, with horizontal bands labeled A, B, C, M, X at 10⁻⁸ to 10⁻⁴ W/m². Flare peaks from the 7-day list are marked with their class.
- Headline: "Now A9.9 · Today's peak B2.7 at 21:16 UTC".
- List: flares of class C and above from the last 7 days (SWPC), then from the last 30 days (DONKI, with source region `S12E90` and a "DONKI analysis" link).
- Empty case (no flare at C or above in 7 days, a valid result): `sun-icons/quiet-sun.png` with "No C-class or stronger flares in the last 7 days." The chart still shows.
- Expanded: a 7-day chart and both channels (0.05–0.4 nm as a thin secondary line).

### `sun-wind` — Solar Wind at L1

- Three stacked sparklines for 24 hours: speed (km/s), density (p/cm³), and Bt with Bz (nT; Bz below zero shaded, labeled "southward").
- Source badge: "Measured by SOLAR1 · active source". Draw a thin vertical rule where the active source changes.
- Plain-language line: "Fast wind (> 500 km/s) with southward Bz favors auroras."
- Stale after 15 minutes without a new active sample.

### `sun-aurora` — Aurora Forecast

- A globe (shared map base) with the OVATION grid drawn as a heat layer (`aurora-low` → `aurora-high`), hemisphere toggle (North/South), and the day/night terminator.
- Label: "Forecast for 06:47 UTC · Observed 05:42 UTC · NOAA SWPC OVATION".
- Legend: "Forecast aurora intensity", not "chance you will see it". The expanded view explains that auroras can be visible several hundred kilometers equatorward of the oval when skies are dark and clear.
- Fallback: if the grid fails but the SWPC image loads, show `images/animations/ovation/north/latest.jpg` with the label "Image fallback".
- Empty case (the grid's maximum is below the display threshold, a valid result): `sun-icons/aurora-quiet.png` with "Aurora activity is low right now."

### `sun-cme` — Coronal Mass Ejections

- List of the last 30 days from DONKI: start time (UTC), speed (km/s, from the analysis marked `isMostAccurate`), type (S, C, O, R, or ER, explained in a tooltip), half angle, source location, note excerpt, and a "DONKI" link.
- Empty case: "No CMEs catalogued in the last 30 days."
- Arrival predictions are out of scope until verified (see the contract).

### `sun-alerts` — Alerts and Forecast

- SWPC messages from the last 7 days, newest first: issue time, code (for example `WATA20` watch, `WARK04` warning, `ALTK04` alert), and the first meaningful line ("WATCH: Geomagnetic Storm Category G1 Predicted").
- An expandable block shows the full message in a monospace preformatted text block, with no reformatting.
- "3-Day Forecast" link opens the NOAA text product in the expanded view.

### `sun-cycle` — Solar Cycle 25

- Monthly sunspot number from 2019 to now (solid line) against NOAA's predicted band to 2030 (shaded from `low_ssn` to `high_ssn`, with the median line).
- Headline: "Sunspot number (Nov 2026): 67.0 · Predicted for Dec 2026: …". Use the actual values at render time.
- Today's numbered regions: a small table of region, location, flare counts (C/M/X), and magnetic class when present.

### `donki` — Storm History (existing panel, re-scoped)

- Title becomes **Storm history**. Content: the existing GST table of Kp observations from the last 30 days, compact form on the console and full table expanded.
- Empty: "No geomagnetic storms in the last 30 days."

## Overview tile (Sun)

```text
SUN ─────────────────────────────  NOAA SWPC · 05:46 UTC
Kp 1.67  Quiet      R0  S0  G0
Tomorrow: G1 minor expected
Latest flare: B2.7 · Dec 18
```

States: ready; stale (muted plus hourglass); error ("Space weather unavailable" plus cause). Clicking the title opens `/consoles/sun`.

## Copy rules

- Units always: km/s, p/cm³, nT, W/m², Å, UTC.
- Scale names from NOAA: "Radio blackouts", "Solar radiation storms", "Geomagnetic storms"; levels in words: none, minor, moderate, strong, severe, extreme.
- Flare classes in upper case with one decimal (`M1.4`), never "M1.40".
- Don't say "solar storm incoming" unless NOAA has issued a watch or warning. Quote NOAA's wording.

## Interactions

- Hovering or focusing a chart point shows its exact value and time; keyboard arrow keys move between points.
- Clicking a flare marker scrolls the flare list to that event.
- The aurora hemisphere toggle is a two-option segmented control (44 px targets).
- Image tabs are a tablist with arrow-key navigation.

## Assets

| File | Family | Description | Alt text |
|---|---|---|---|
| `sun-icons/quiet-sun.png` | C (200×200) | Thin pale-blue circle. Inside: an outline Sun disc with eight short, evenly spaced rays and a small cyan dot at the upper right of the disc, suggesting calm. No flares or loops. | `""` (decorative; the adjacent text states the condition) |
| `sun-icons/aurora-quiet.png` | C | Outline horizon line with two low, faint curtain arcs above it, drawn with dashed strokes; one tiny cyan star | `""` |
| `sun-icons/image-unavailable.png` | C | Outline Sun disc whose rim is a dashed circle; a small amber dot at the lower right | `""` |
| Glyph `flare` | D (16 px) | Small circle with a three-line burst on its upper right | — |
| Glyph `cme` | D | Circle at left, a thin arc bubble expanding to the right | — |
| Glyph `solar-wind` | D | Three parallel streamlines, the middle one longest | — |
| Glyph `bz` | D | Vertical arrow with a short horizontal bar at its base (direction set by data) | — |
| Glyph `aurora` | D | Two wavy vertical curtains over a short horizon line | — |
| Glyphs `scale-r`, `scale-s`, `scale-g` | D | R: three concentric radio arcs; S: five particle dots in a diagonal stream; G: two field-line loops | — |
| Chip `NOAA scale` | CSS component | Rounded 6 px chip: letter and number in `data` type, word in `metadata` type; colors per the README tokens | Text is the label |
| Chip `flare class` | CSS component | `A`–`C` muted, `M` `warning`, `X` `error`; class string always printed | — |
