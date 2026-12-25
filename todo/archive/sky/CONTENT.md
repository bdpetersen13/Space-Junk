# Sky Console — Content

Route `/consoles/sky`. Console patch: new `public/assets/mission-patches/sky.webp`. Heading: **Sky** with the descriptor "What you can see from where you are".

## Layout

Desktop (≥1200 px):

```text
┌────────── sky-location (12) — location bar ──────────┐
│ 📍 Use my location · Pick a city · Enter coordinates · "Your location stays in this browser." │
└──────────────────────────────────────────────────────────────────────────────────────────────┘
┌──────── sky-tonight (4) ────────┐┌──────── sky-passes (8) ────────────────────────────┐
│ dark hours · moon · planets     ││ next visible passes · ISS · Tiangong · bright set  │
└─────────────────────────────────┘└────────────────────────────────────────────────────┘
┌──────── sky-overhead (6) ────────┐┌── sky-aurora (3) ──┐┌── sky-calendar (3) ──┐
│ live sky dome                     ││ chance here        ││ next 60 days         │
└───────────────────────────────────┘└────────────────────┘└──────────────────────┘
```

(The pin in the sketch is a glyph placeholder; the real UI uses the `location` SVG glyph, never an emoji.)

Before a location is set, every panel except the calendar's location-free rows (moon phases, meteor showers) shows the `location-off` state with the same three input options inline. Below 768 px: location bar, tonight, passes, aurora, calendar, overhead.

## Panels

### `sky-location`: Location bar

- Three actions: **Use my location** (calls `navigator.geolocation.getCurrentPosition` only on click), **Pick a city** (a combobox over the bundled list: "Denver, United States"), **Enter coordinates** (two numeric fields, latitude −90 to 90 and longitude −180 to 180, with validation messages).
- Once set: "Showing the sky for 39.74° N, 104.99° W (Denver, United States) · Change · Forget".
- Checkbox: "Remember on this device". Explainer link: "How we handle location". The modal reads: "Your location is used only inside this browser to calculate sky events. It is never sent to Space Junk's servers or anyone else. If you choose 'Remember on this device', it is saved in this browser's local storage; 'Forget' deletes it."
- Permission denied: "Location permission was denied. Pick a city or enter coordinates instead." Not an error panel.
- Geolocation unavailable or timed out: "Couldn't get your location (timed out). Try again, or pick a city."
- Coordinates are rounded to 2 decimals (about 1 km) for display and computation, which is enough precision and a little extra privacy.

### `sky-tonight`: Tonight

```text
TONIGHT ──────────────────────────────── computed for your location
Sunset            16:42
Civil dusk        17:12      Nautical  17:46      Astronomical 18:21
Dark sky          18:21 → 05:47
Moon              Waxing gibbous · ~85% lit · sets 03:12
Planets (1 h after dusk)
  Jupiter   E  · 18° high · very bright
  Saturn    SW · 31° high
  Venus     below horizon
```

Illustrative layout; compute live.

- Planet brightness words come from magnitude (computed): < −2 "very bright", < 0 "bright", ≤ 3 "visible", else hidden.
- Polar day or night: "The Sun doesn't set today" or "The Sun doesn't rise today" (astronomy-engine returns `null` for the event).
- Before a location is set: `sky-icons/location-off.png` with "Set your location to see tonight's sky."
- While the Sun is up at the location, add "It's daytime: passes and planets are visible after dusk."

### `sky-passes`: Visible Passes

```text
VISIBLE PASSES ──────────────────── next 72 h · elements epoch 2026-12-20 04:05 UTC
ISS              Tonight   18:42:10 → 18:48:40   WSW → peak 64° (SSE) → NE   6 min 30 s
ISS              Tomorrow  17:55:02 → 18:01:15   W → peak 22° (SW) → S       6 min 13 s
Tiangong         Tonight   19:31:40 → 19:35:05   NW → peak 31° (N) → NE      3 min 25 s
Brightest satellites (48 h)  ›  12 passes
```

Illustrative layout; compute live.

- Each row expands to a small sky-dome sketch of the arc, with start, peak, and end labeled by compass word and elevation.
- "Next pass in 2 h 14 min" countdown on the first row (client clock).
- Filter chips: Stations (default on), Brightest, Recently launched.
- Empty (no visible passes in the window, a valid result): `sky-icons/no-passes.png` with "No visible passes in the next 72 hours from here. Satellites still pass overhead in daylight or in Earth's shadow."
- Elements older than 3 days: "Orbital data is N days old; pass times may be off by several minutes."

### `sky-overhead`: Overhead Now

- A circular sky dome: zenith at the center, horizon at the edge, N at the top, E at the **left** (sky-view convention, labeled). Satellites above the horizon as dots (station cyan with marker icon, others `orbit-payload`), sunlit ones solid and eclipsed ones outlined.
- Planets as labeled pale dots; the Moon with its phase glyph.
- Updates every second. Under reduced motion, every 10 seconds without interpolation.
- Side list (and text alternative): "Overhead now: 6 satellites: ISS 45° high in the SW (sunlit) …".

### `sky-aurora`: Aurora Chance

```text
AURORA ───────────────── NOAA SWPC OVATION · forecast for 06:47 UTC
At your location     3%
Within 5° north      14%
Guidance: Low. Auroras are most likely when the forecast intensity is high,
the sky is dark and clear, and you look toward the pole.
```

- Use "north" or "south" by hemisphere.
- Bands (forecast intensity at the location): < 10 low, 10–30 possible, > 30 good. These are labeled as our guidance, not NOAA's.
- No location: show the global maximum and "Set your location for a local estimate."

### `sky-calendar`: Sky Calendar

- A list for the next 60 days, with the type glyph, date (local), title, and a one-line note:
  - Moon phases (computed; location-free).
  - Meteor shower peaks from the curated IMO 2027 list (location-free, with "best viewed after midnight away from city lights" plus Moon interference computed for the peak night).
  - Eclipses: lunar and solar, computed for the location ("Partial solar eclipse visible from your location, max 23% at 08:14").
- Example rows (computed or curated): "Dec 24 · Full Moon" (USNO lists the 2026-12-24 01:28 UTC full Moon); "Jan 4, 2027 · Quadrantids peak (about 03h UTC) · ZHR up to about 80".

## Overview tile (Sky)

```text
SKY ──────────────────────────────── computed in your browser
Moon: waxing gibbous · ~85% lit
Set your location to see tonight's passes  ›
```

With a location remembered on this device: "Next ISS pass: tonight 18:42 · peak 64°".

## Copy rules

- Compass directions as words or standard abbreviations (N, NNE, …, NW), with the full word in a tooltip.
- Elevation in degrees "high"; azimuth as a compass word, with degrees in a tooltip.
- Times in the browser's time zone with the zone abbreviation; UTC in a tooltip.
- Never imply we know where the visitor is ("near you") unless they set a location.

## Interactions

- The location combobox is accessible (ARIA combobox pattern), filtering as you type, with Enter to choose.
- Clicking a pass row highlights its arc on the sky dome when that pass is in progress or next.
- The sky dome is decorative-plus-data: the side list is the accessible equivalent; dots aren't focusable individually (to avoid hundreds of tab stops).

## Assets

| File | Family | Composition | Alt text |
|---|---|---|---|
| `mission-patches/sky.webp` | A (512) | A small standing observer silhouette on a rounded hilltop horizon at the bottom (echoing the observatory background), looking up. Across the sky, a dashed arc (a satellite pass) from left to right with the single cyan accent dot at its highest point; a thin crescent Moon at the upper left; three sparkle stars. Navy fill, steel ring. | `""` |
| `sky-icons/location-off.png` | C (200) | Outline map pin with a small compass rose inside its head; one cyan dot at the needle tip | `""` |
| `sky-icons/daylight.png` | C | Outline Sun half above a horizon line, with short rays; a small amber detail on one ray | `""` |
| `sky-icons/no-passes.png` | C | Outline sky dome (a semicircle over a horizon) with a dashed arc and no dot; one tiny cyan star | `""` |
| Moon phase glyph | D (computed SVG) | Generated from the phase angle: a circle outline plus a lit region path (terminator ellipse). Not 8 fixed icons. `aria-hidden`; the phase name is adjacent text. | — |
| Glyphs `location`, `pass`, `visible`, `eclipsed`, `compass`, `planet`, `meteor`, `eclipse`, `twilight` | D (16) | Location: pin; pass: arc with a dot; visible: eye; eclipsed: eye with a slash; compass: circle with an N needle; planet: circle with a ring; meteor: dot with three trailing lines (shared with fireball); eclipse: overlapping circles; twilight: half-sun under a dashed line | — |
