# Earth Console — Content

Route `/consoles/earth`. Console patch: reuse `public/assets/mission-patches/earth-events.webp`. Heading: **Earth** with the descriptor "The planet today".

## Layout

Desktop (≥1200 px):

```text
┌────────────────────── earth-now (8) — layered globe ──────────────────────┐┌── earth-epic (4) ──┐
│ layer panel (left, collapsible) · legend · time stamps per layer         ││ full-disk Earth     │
└──────────────────────────────────────────────────────────────────────────┘└────────────────────┘
┌──── earth-quakes (4) ────┐┌──── earth-disasters (4) ────┐┌──── earth-storms (4) ────┐
└──────────────────────────┘└─────────────────────────────┘└──────────────────────────┘
┌──────────── eonet (6) (existing) ───────────┐┌──────────── earth-vitals (6) ───────────┐
└─────────────────────────────────────────────┘└─────────────────────────────────────────┘
```

From 768 to 1199 px: globe full width (minimum 420 px), EPIC and vitals side by side, the three hazard panels as a row of two plus one. Below 768 px: globe, quakes, disasters, storms, EONET, vitals, EPIC.

## Panels

### `earth-now`: Earth Now (hero globe)

**Layers panel** (collapsible list; each item a checkbox with name, source, and freshness):

| Layer | Default | Source | Freshness label example |
|---|---|---|---|
| True color (today) | On | NASA GIBS · NOAA-20 VIIRS | "Imagery date 2026-12-20" |
| Night lights | On | NASA GIBS · VIIRS Black Marble (2016 composite) | "Composite (2016)" |
| Day/night line | On | Computed | "Updated every minute" |
| Natural events | On | NASA EONET | "Updated 05:40 UTC" |
| Earthquakes (24 h, M4.5+) | On | USGS | "Feed 05:48 UTC" |
| Disaster alerts | Off | GDACS | "Updated 05:30 UTC" |
| Tropical cyclones | Off | NOAA NHC + GDACS | "Advisory 03:00 UTC" |
| Aurora forecast | Off | NOAA SWPC OVATION | "Forecast for 06:47 UTC" |
| Precipitation (30 min) | Off | NASA GIBS · IMERG | "00:30 UTC" |
| Place labels | Off | NASA GIBS · Reference labels | — |

- Night lights draw only on the nightside, masked per pixel using the computed solar altitude, with a soft 6° twilight gradient. Under reduced motion the terminator still updates (it is data), with no animation between positions.
- If the true-color layer's latest date is more than 3 days old, swap to Blue Marble and show "Today's imagery unavailable: showing Blue Marble".
- **Legend:** quake circles sized by magnitude with labeled sizes (M4.5, M6, M7+), M6+ outlined in `warning`; GDACS chips Orange and Red; the aurora ramp labeled "Forecast aurora intensity".
- **Click popups** (dismissible card, the EONET pattern) for any feature: title, key values, time, source link.
- **Accessible alternative:** "View as list" link that jumps to the hazard panels below.

### `earth-quakes`: Earthquakes

```text
EARTHQUAKES ───────────────────── USGS · M4.5+ past 24 h · 16 events
M 4.9  Southwest Indian Ridge          10 km deep   1 h ago
M 4.7  Southwest Indian Ridge          10 km deep   2 h ago
M 4.6  264 km W of Tual, Indonesia     73 km deep   3 h ago
…
Significant this month (26)  ›
```

- Row: magnitude with type in a tooltip (`mb`, `Mw`, …), place, depth (km, from the third coordinate), relative time with the absolute UTC time in a `title`, PAGER chip when `alert` is not null (green, yellow, orange, red, always with the word), a tsunami tag when `tsunami === 1` ("Tsunami flag: see official warnings"), and felt reports count when present.
- Selecting a row highlights the quake on the globe (if visible) and opens the USGS event page link.
- Empty (no M4.5+ in 24 h, a valid result): `earth-icons/quiet-quakes.png` with "No magnitude 4.5+ earthquakes in the past 24 hours."
- Expanded view: tabs for Past day M4.5+, Past 7 days M4.5+, Significant past 30 days.

### `earth-disasters`: Disaster Alerts (GDACS)

- Cards for current Orange and Red events, Red first: type icon (Family B), name ("Earthquake in Turkey"), alert chip, severity text verbatim ("Magnitude 5.8M, Depth:10km"; "Medium impact for agricultural drought in 1594788 km2"), date range, "GDACS report" link.
- Long-running events (droughts) show "Ongoing since Mar 21, 2026".
- Explainer: "GDACS alert levels estimate humanitarian impact: Green, Orange, Red. They are not hazard magnitudes."
- Empty: "No current Orange or Red alerts."

### `earth-storms`: Tropical Cyclones

- NHC section (when storms exist): name, classification in words (TD tropical depression, TS tropical storm, HU hurricane), intensity (kt and km/h), pressure (mb), position, movement (direction and speed), last update, links to the public advisory and forecast graphics.
- Global section: GDACS TC events (current), so typhoons and cyclones outside NHC basins appear.
- Empty (NHC returned `activeStorms: []` and no GDACS TC): `earth-icons/no-storms.png` with "No active tropical cyclones in NHC basins." Add "(Atlantic hurricane season runs Jun 1 – Nov 30)" when the date falls outside it.

### `eonet`: Earth Events (existing)

Unchanged. Its events also feed the globe's Natural events layer through the same cached response.

### `earth-vitals`: Vital Signs

Three rows, each a `StatTile` with sparkline:

```text
CARBON DIOXIDE        431.32 ppm     Dec 18, 2026      +X.XX ppm vs a year ago
Mauna Loa Observatory, daily · NOAA GML (preliminary)      [12-month sparkline]

GLOBAL TEMPERATURE    +1.72 °C       Nov 2026          vs 1951–1980 average
Land-ocean anomaly, monthly · NASA GISS GISTEMP v4         [36-month sparkline]

ARCTIC SEA ICE        X.XX M km²     Dec 18, 2026      X.XX M km² below 1981–2010 median
Daily extent · NSIDC Sea Ice Index v4                       [this year vs median]
```

- Compute "vs a year ago" from the same series (same calendar day ±3 days for CO₂).
- Mark preliminary CO₂ data as GML instructs ("Recent months are preliminary").
- Copy stays neutral: no "alarming", no "record" unless the data says so and the copy shows the comparison.

### `earth-epic`: Earth from a Million Miles

- Large circular frame (the image is a disc on black) showing the latest frame; a time scrubber below with the day's frames (11 on 2026-12-17) labeled by UTC time.
- Caption: "NASA EPIC camera on NOAA's DSCOVR, about 1.5 million km away at Lagrange point 1. Centered on 28.35° S, 179.25° E."
- Play button for a day time-lapse (off by default; hidden under reduced motion).
- Note "Latest available day: Dec 17, 2026": EPIC images publish with a delay of about a day or more. Never call it "live".
- Empty (an empty list for the latest date): "No EPIC images published for this date yet."

## Overview tile (Earth)

```text
EARTH ─────────────────────────────── 05:48 UTC
N active natural events · Largest quake 24 h: M4.9
GDACS: 2 Orange alerts
CO₂ 431.32 ppm (Dec 18)
```

## Copy rules

- Use agencies' terms: "PAGER alert", "GDACS alert level", "public advisory".
- Magnitude format: `M 4.6` (a space after M, matching USGS titles).
- Depth always in km; distances as USGS writes them in `place` (don't rewrite).
- Vital signs carry value, unit, date, baseline, and source, every time.

## Interactions

- Layer checkboxes update the map immediately; their state persists in the URL (`?layers=truecolor,night,eonet,quakes`) so links reproduce views (no storage).
- Clicking a list item in any hazard panel pans the globe to it and opens its popup.
- EPIC scrubber: slider with arrow-key steps; each step announces the frame time to screen readers.

## Assets

| File | Family | Composition | Alt text |
|---|---|---|---|
| `earth-icons/earthquake.png` | B (200) | Navy disc, steel ring; an amber (`#E3BD86`-like) seismograph trace (flat, then three sharp spikes, then flat) across the middle | `""` on the map (the marker has an `aria-label` with the quake summary) |
| `earth-icons/tropical-cyclone.png` | B | Two-armed spiral in pale white-blue with a small dark eye; arms taper | `""` |
| `earth-icons/flood.png` | B | Three stacked wave lines in mid-blue over a simple house roofline in pale blue | `""` |
| `earth-icons/drought.png` | B | Ochre ground with three crack lines and a small sun disc above | `""` |
| `earth-icons/tsunami.png` | B | A single tall curling wave in deep blue with a white crest | `""` |
| `earth-icons/no-storms.png` | C (200) | Outline spiral drawn in a thin dashed stroke, with a small cyan dot at the center | `""` |
| `earth-icons/quiet-quakes.png` | C | Outline seismograph baseline, perfectly flat, with one cyan dot at the right end | `""` |
| Reused | B | `wildfire.png`, `volcano.png`, `severe-storm.png`, `iceberg.png` for GDACS WF/VO and EONET | — |
| Glyphs `co2`, `thermometer`, `sea-ice`, `terminator`, `layers`, `epic` | D (16) | CO₂: three linked circles (center larger); thermometer: bulb and tube; sea ice: six-pointed snowflake; terminator: circle split by a curved line; layers: three stacked rhombi; epic: circle with a small camera notch | — |
| Chips `PAGER`, `GDACS level` | CSS | Word always printed; color only reinforces | — |
