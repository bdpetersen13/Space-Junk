# Orbit Console — Content

Route `/consoles/orbit`. Console patch: new `public/assets/mission-patches/orbit.webp`. Heading: **Orbit** with the descriptor "Everything we track around Earth".

## Layout

Desktop (≥1200 px):

```text
┌──────────────────── orbit-field (8) — The Junkyard ───────────────────┐┌── orbit-census (4) ──┐
│ live globe · class legend · set toggles · altitude band filter       ││ counts by class/set  │
│ search box · selected-object drawer slides in from the right         ││ screening totals     │
└───────────────────────────────────────────────────────────────────────┘└──────────────────────┘
┌──── orbit-conjunctions (6) ────┐┌──── orbit-reentry (6) ────┐
└────────────────────────────────┘└───────────────────────────┘
┌──── iss (6) ────┐┌──── orbit-tiangong (6) ────┐
└─────────────────┘└────────────────────────────┘
┌──────────────────────── orbit-debris-clouds (12) ────────────────────────┐
└───────────────────────────────────────────────────────────────────────────┘
```

From 768 to 1199 px: field full width (minimum 420 px tall), census below it, then pairs. Below 768 px: single column; the field keeps at least 320 px of height. The drawer becomes a bottom sheet.

## Panels

### `orbit-field`: The Junkyard (hero)

**What you see.** A 3D Earth (globe.gl) floating in the dark panel, wrapped in NASA GIBS Blue Marble imagery dimmed to about half brightness, with thin atmosphere glow. Around it, at their true altitudes, thousands of moving points: a dense swarm hugging the planet (low Earth orbit), sparse shells around 20,000 km (navigation satellites), and a thin ring at 35,786 km above the equator (geostationary). Positions are Earth-fixed, so geostationary satellites hold still while low-orbit ones race. Point sizes are screen pixels (size attenuation off), so far objects stay visible:

| Class | Token | Point size | Notes |
|---|---|---|---|
| Station | `orbit-station` | 6 px with the station marker icon | ISS, Tiangong; always on top |
| Payload | `orbit-payload` | 2.5 px | Active satellites |
| Rocket body | `orbit-rocket-body` | 3 px | Names containing `R/B` |
| Debris | `orbit-debris` | 1.75 px | Names containing `DEB`, or debris-cloud sets |
| Unknown | `orbit-unknown` | 1.75 px | Anything not classified |

**Legend (top left):** each class with its swatch, its count, and a checkbox. Counts update as sets load: "Payloads 16,954 · Rocket bodies … · Debris …".

**Sets (toggle chips):** Stations (on), Brightest (on), Active satellites (on), Launched in last 30 days, Potential decays, Fengyun-1C debris, Iridium 33 debris, Cosmos 2251 debris, Cosmos 1408 debris. Chips show a loading spinner while their set downloads.

**Altitude band (segmented control):** All · LEO (< 2,000 km) · MEO · GEO (35,586–35,986 km) · Other.

**View (segmented control):** "Low Earth orbit" (default; camera about 2.2 globe radii up, the swarm fills the panel) · "Geostationary belt" (camera about 9 globe radii up, the whole ring in view). Transitions animate over 1 s, and are instant under `prefers-reduced-motion`. Drag rotates, scroll or pinch zooms; no auto-rotation.

**Search:** "Find a satellite by name or catalog number". Results list shows name, NORAD ID, class, and set. Enter opens the drawer.

**Time line (bottom bar):** "Positions computed live from orbital elements · Elements updated 04:05 UTC (CelesTrak)". A pause button stops motion; under `prefers-reduced-motion`, motion starts paused with a "Update positions" button.

**Selected-object drawer (right side):**

```text
STARLINK-11106                          ×
NORAD 59765 · 2024-xxxA · Payload
───────────────────────────────────────
Altitude      550 km        Speed  27,300 km/h
Latitude      12.41° N      Longitude 88.02° W
Period        95.6 min      Inclination 53.1°
Perigee       548 km        Apogee  556 km
Elements epoch 2026-12-20 01:12 UTC (5 h old)
───────────────────────────────────────
Orbit: next 90 minutes (line at altitude) · ground track (dashed, on the surface)
Conjunctions this week: 1 (links to Conjunction Watch)
Computed from public GP data; accurate to a few km.
```

Values above are illustrative layout only; never ship them. Perigee and apogee are computed from mean motion and eccentricity (label "computed").

Selecting an object draws two lines: its next 90 minutes of orbit as a thin `accent-soft` line at the object's altitude, and the matching ground track as a dashed line on the surface. A future epoch (CelesTrak sometimes publishes elements dated a few hours or days ahead, as seen for 18 active objects on 2026-12-20) reads "Elements epoch 2026-12-23 03:14 UTC (in 2 d)", never a negative age.

**States**

| State | Shows |
|---|---|
| loading | Globe with the stations set first; other chips spin |
| ready | Points moving; legend counts |
| partial | One set failed: its chip shows an error glyph; tooltip and inline row give the cause; other sets keep moving |
| paused (CelesTrak backoff) | Globe shows the last cached elements, dimmed to 60%, with banner "CelesTrak paused our access (HTTP 403). Next attempt after 06:00 UTC." Retry disabled until then. If no cached elements exist, this is the `error` state with `orbit-icons/catalog-paused.png`. |
| stale elements | Any set whose elements are older than 3 days shows "Elements 3+ days old: positions may be off by tens of km" |
| error | Elements route failed for every set: `role="alert"`, cause, Retry (subject to backoff) |
| unsupported | WebGL unavailable (or the 3D chunk fails to load): the text table of objects with search, plus the note "The interactive globe needs WebGL." This is not an error state. |
| reduced motion | Points are positioned once and refreshed every 10 s (no per-frame motion); camera moves are instant; an "Update positions" button refreshes on demand. |

### `orbit-census`: Census

- Big numbers: "**16,954** active satellites screened this week" and "**33,071** objects screened" (SOCRATES totals, source line "CelesTrak SOCRATES run 2026-12-19 12:29 UTC").
- Loaded right now: counts per class and per set (from the elements route).
- "Highest catalog number loaded: 101,527" (the maximum `NORAD_CAT_ID` across loaded sets, computed live; 101,527 was the stations-set maximum on 2026-12-20). A tooltip explains that catalog numbers passed five digits on 2026-07-11, which is why old TLE software can't see new objects.
- "Launched in the last 30 days: N objects" (last-30-days set) with a link to Launches & Crew.
- Altitude histogram (2D "orbital shells"): bars of objects per 100 km band from 200 to 2,000 km, plus MEO and GEO bars, computed from the loaded elements. It is the numeric, accessible companion to the 3D field: the 3D view shows the shape, the histogram gives the counts.

### `orbit-conjunctions`: Conjunction Watch

```text
CONJUNCTION WATCH ─────────────────────────────── CelesTrak SOCRATES · next 7 days
Closest this week
STARLINK-11106 ⟷ 57429 (name)          9 m   14.30 km/s   Dec 23 18:46 UTC
...
Excluded: 1 formation-flying pair (relative speed < 0.5 km/s)
```

- Columns: objects (with status markers `[+]` operational, `[-]` nonoperational, `[P]` partially operational, shown as words in a tooltip), minimum range (meters when < 1 km, else km with 2 decimals), relative speed (km/s, 2 decimals), TCA (UTC), maximum probability (scientific notation, labeled "Max. probability (SOCRATES)").
- Explainer (expandable): "SOCRATES screens every tracked object against active satellites for approaches within 5 km over 7 days. A close approach is not a collision. Operators maneuver when risk is high, and public orbital data is less precise than operators' own."
- Each row links to the CelesTrak SOCRATES entry and selects both objects on the globe.
- Empty (no pair passes the filter, a valid result): `orbit-icons/clear-orbit.png` with "No close approaches above 0.5 km/s in this run."
- Expanded view adds an "ISS conjunctions" sub-table.

### `orbit-reentry`: Reentry Watch

- List from the decaying set (141 objects seen): name, NORAD ID, class (payload, rocket body, or debris from the name), computed perigee (km), elements age.
- Sort by computed perigee, ascending.
- No predicted dates. Footer link: "Reentry predictions: Aerospace Corporation, ESA" (external links).
- Empty: `orbit-icons/no-reentries.png` with "No objects flagged as potential decays."

### `iss`: ISS Tracker (moved, unchanged)

The existing panel and every ISS acceptance criterion stay as they are. The globe gains a dashed **forward** ground track for the next 90 minutes from SGP4. It is labeled "Predicted" and drawn distinct from the existing past track ("Recent positions", from WhereTheISS.at).

### `orbit-tiangong`: Tiangong

- The same layout as the ISS panel, using SGP4 from the stations set (`CSS (TIANHE)`). Marker: `orbit-icons/tiangong-marker.png`.
- Readout: latitude, longitude, altitude (computed), speed, elements epoch. "Live" label replaced by "Computed".
- Crew count comes from Launches & Crew (link), not computed here.

### `orbit-debris-clouds`: Debris Clouds

Three or four cards side by side:

```text
FENGYUN-1C · 2007-01-11
China destroyed its own weather satellite with a ground-launched missile,
creating the largest debris cloud on record.
Tracked pieces in orbit now: N            [Show on globe]
```

| Card | Set | Date | One-line story (factual, neutral) |
|---|---|---|---|
| Fengyun-1C | `fengyun-1c-debris` | 2007-01-11 | Destroyed in an anti-satellite missile test by China |
| Iridium 33 | `iridium-33-debris` | 2009-02-10 | Collided with the defunct Russian Cosmos 2251: the first accidental collision between two intact satellites |
| Cosmos 2251 | `cosmos-2251-debris` | 2009-02-10 | The other half of the same collision |
| Cosmos 1408 | `NAME=COSMOS 1408 DEB` | 2021-11-15 | Destroyed in an anti-satellite missile test by Russia |

Counts come from the loaded sets ("Tracked pieces with current elements"). Never state historical totals unless a source is cited in the card.

Counts measured on 2026-12-20: Fengyun-1C 1,996 objects, Cosmos 2251 578, Iridium 33 108, Cosmos 1408 only **2**. Each debris group also contains its parent object (for example the remnant named `FENGYUN 1C`), so the card counts names containing ` DEB` and mentions the parent separately. Cosmos 1408's fragments orbited low and most have reentered, so its card must read well with a tiny count: "Tracked pieces with current elements: 2". Any statement about how many have reentered needs a cited source.

## Overview tile (Orbit)

```text
ORBIT ───────────────────────────── CelesTrak · 04:05 UTC
16,954 active satellites · 33,071 objects screened
Closest approach this week: 9 m at 14.3 km/s
141 objects may reenter soon
```

## Copy rules

- "Objects", not "pieces of junk", in data labels. The brand name carries the attitude; the data stays factual.
- Altitude in km; speed in km/h for the drawer and km/s for conjunctions (the field's convention).
- Always name the data age: "Elements epoch …".
- Don't call a conjunction a "near-miss" in headings. The explainer may use the phrase "close approach".

## Interactions

- Click or tap a point: select it; the drawer opens and the 90-minute ground track draws.
- Hover a point (desktop): small tooltip with name and class.
- Keyboard: Tab into the globe region, then `/` focuses search; arrow keys step through search results; Enter selects; Esc closes the drawer.
- Toggling a debris card's "Show on globe" turns on that set, fits the camera to the cloud's main inclination band, and highlights its points for 3 seconds (static highlight under reduced motion).
- Selecting a conjunction row selects both objects and draws both ground tracks until TCA.

## Assets

| File | Family | Composition | Alt text |
|---|---|---|---|
| `mission-patches/orbit.webp` | A (512) | Small Earth (pale-blue continents outline) at center. Three thin orbit ellipses at different tilts around it. Along the outermost ellipse, a scatter of 8–12 small, irregular, angular fragments in pale blue, spaced unevenly. One cyan dot (the accent) sits on the innermost ellipse. Two or three sparkle stars outside the rings. Navy fill, steel ring, no text. | `""` where decorative; "Orbit console patch" where used as a heading image |
| `orbit-icons/clear-orbit.png` | C (200) | Two thin orbit arcs crossing at a shallow angle, with a visible gap where they would meet; a small cyan check mark in the gap | `""` |
| `orbit-icons/no-reentries.png` | C | Outline Earth limb (a large arc at the bottom); above it, a small outline satellite on a level dotted path; one cyan dot | `""` |
| `orbit-icons/catalog-paused.png` | C | Outline satellite inside a circle with a pause glyph (two vertical bars) at its lower right in `warning` amber | `""` |
| `orbit-icons/tiangong-marker.png` (+`@2x`) | E (32/64) | Monochrome line silhouette: a T-shaped station (core module with two side modules) and two large solar wings, matching the ISS marker's stroke weight | Marker uses `role="img"` with `aria-label` "Tiangong position (computed)" |
| `orbit-icons/satellite-marker.png` (+`@2x`) | E | Generic satellite: square body with two rectangular panels; used for the selected object (and as the globe.gl HTML marker for the selection) | `aria-label` "{name} position (computed)" |
| `orbit-textures/blue-marble-2048.jpg` | Texture (not a family) | Equirectangular 2048×1024 JPEG of GIBS `BlueMarble_ShadedRelief_Bathymetry`, generated once from GIBS WMS (`orbit/CONTRACT.md` §6) and committed; dimmed at render time, not in the file | Not shown as an image; the field's text alternative describes the view |
| Glyphs `payload`, `rocket-body`, `debris`, `unknown` | D (16) | Payload: square with two side panels; rocket body: rounded cylinder with a nozzle; debris: three small irregular shards; unknown: dotted circle | — |
| Glyphs `conjunction`, `reentry`, `epoch` | D | Conjunction: two arcs crossing with a dot at the intersection; reentry: a descending arc meeting a horizon line with a short flare tick; epoch: a clock with a small orbit tick | — |
