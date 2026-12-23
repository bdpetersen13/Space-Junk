---
version: alpha
name: Space Junk Mission Desk
description: A calm, dark observatory for read-only space and Earth data.
colors:
  primary: "#68D7DE"
  background: "#071116"
  background-deep: "#050C10"
  surface: "#102025"
  surface-fallback: "#101F24"
  surface-raised: "#172A30"
  border: "#36545D"
  divider: "#30454B"
  text-primary: "#E5EFF1"
  text-secondary: "#A8BDC3"
  text-muted: "#A2B5BA"
  accent: "#68D7DE"
  accent-soft: "#91CED3"
  warning: "#E3BD86"
  error: "#E7A7A1"
  focus: "#9EEBF0"
  map-land: "#385059"
  map-water: "#102025"
  orbit-payload: "#91CED3"
  orbit-rocket-body: "#C9B48A"
  orbit-debris: "#9AA7AD"
  orbit-station: "#68D7DE"
  orbit-unknown: "#5F767D"
  aurora-low: "#1F5E4A"
  aurora-high: "#8FE3B6"
  scale-0: "#A2B5BA"
  scale-minor: "#E3BD86"
  scale-strong: "#E7A7A1"
typography:
  wordmark:
    fontFamily: IBM Plex Mono
    fontSize: 24px
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: 0.02em
  hero-title:
    fontFamily: IBM Plex Mono
    fontSize: 28px
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: 0em
  panel-heading:
    fontFamily: IBM Plex Mono
    fontSize: 15px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0.08em
  body:
    fontFamily: IBM Plex Mono
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  data:
    fontFamily: IBM Plex Mono
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.45
    letterSpacing: 0em
    fontFeature: '"tnum" 1'
  metadata:
    fontFamily: IBM Plex Mono
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: 0.03em
rounded:
  panel: 14px
  control: 6px
  marker: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  xxl: 32px
motion:
  feedback:
    duration: 150ms
    timingFunction: ease-out
components:
  panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.panel}"
    padding: "{spacing.xl}"
  retry:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.text-primary}"
    typography: "{typography.data}"
    rounded: "{rounded.control}"
    padding: "{spacing.md}"
---

## Overview

Space Junk should feel like an observatory at night: measured, quiet, readable, and useful. The selected reference is `design/dashboard-concepts/mission-desk-globe.png`. It is a visual study, not a source of actual NASA data or an exact measurement. The values below are implementation choices matched to its appearance.

The Overview is the home for Astronomy Picture of the Day (APOD) and the entry point to the specialized consoles. APOD stays the largest visual anchor. The Sun tile and Now row show current space weather. Storm history lives in the Sun console. The ISS Now row links to the expanded tracker. The Orbit tile summarizes CelesTrak screening data, and the tracker lives in the Orbit console. The Earth tile leads with the count of active natural events. The Earth Events maps live in the Earth console and its expanded panel. Near-Earth Objects (NeoWs) stays on the home page until its console ships. ISS Tracker shows a globe in both views. Use the current project contract for data and state behavior.

## Colors

The background is nearly black with a blue-green cast. Panels are dark slate glass, not pale or milky. Primary text is soft white; secondary and muted text are cool gray-blue. The palette values in the front matter are opaque hex colors. Opacity for glass, borders, and decorative effects is specified separately below.

The `primary` and `accent` tokens share the same cyan. Use it sparingly for panel-heading dashes, interactive focus, a live indicator, map markers, and selected meaningful data. A short underline or a small dot is enough. Normal body copy, table values, borders, and entire panel backgrounds are not cyan. Use `warning` for a warning glyph and `error` for an error glyph when distinction helps; pair both with explicit text. Empty states use muted text and a muted glyph, not a cyan success indicator. Never communicate state by color alone.

Set ordinary text contrast to at least 4.5:1 and large text to at least 3:1 against the actual composited background. Essential non-text indicators and focus boundaries need at least 3:1 against adjacent colors. Test over the lightest imagery allowed underneath glass; add an opaque backing or dark overlay where needed. Decorative borders, noise, and stars need not serve as state indicators.

Use the orbital palette for points and legend swatches. Pair each class with a label or shape and use the standard text tokens for class names. Check swatches against their backing. The `orbit-unknown` swatch needs an opaque `background` backing to meet 3:1. Use `aurora-low` through `aurora-high` for forecast cells and identify the ramp with the “Forecast aurora intensity” legend. Show the civil twilight boundary so viewers can orient the forecast against Earth's night side. NOAA scale chips show the R, S, or G category with its level and severity word. Use `scale-0` for level 0, `scale-minor` for levels 1–2, and `scale-strong` for levels 3–5 on opaque `surface-fallback`.

## Typography

Use [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono), a free, open-source Google Font, throughout; its restrained, technical forms approximate the reference. Load weights 400 and 500 with `next/font/google`; fall back to `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`. Do not assume the generated reference uses this exact font.

Use the front-matter type styles as the source of truth. Panel headings and short metadata labels may be uppercase; keep descriptions, titles, error details, and action labels in normal sentence case. Use tabular figures and right-align comparable numeric columns. Keep labels at least 12px and body copy at least 14px. Avoid letter-spaced long paragraphs and all-caps explanatory text.

## Layout

At desktop widths of 1200px and above, use a 12-column grid with 20px gutters and 32px outer margins. In the Overview, give APOD 8 columns and the Now stack 4 columns. Place console tiles below the hero row as their consoles ship. Near-Earth Objects takes a full-width row in the Panels section.

Each console uses a header with its patch, page heading, and one-line descriptor, followed by a 12-column panel grid and a linked source footer. Align outer panel edges and keep 20px between stacked panels. The APOD image occupies about 68% of its panel width on desktop, with the title and explanation in the remaining area. Crop with `object-fit: cover` without obscuring text. On a 1440px viewport, target roughly 360px for the hero row and 270px for compact map panels. Allow content to increase heights.

Use a 4px base spacing rhythm. Panel padding is 24px on desktop and 16px on narrow screens. Use 8px between related labels and values, 16px between content groups, and 24px between major sections. In tables, use a minimum 40px row height with a 1px divider; keep units and dates legible rather than compressing columns.

From 768px to 1199px, give APOD a full-width row, arrange Now horizontally, and use two columns for console tiles. Give Near-Earth Objects a full-width row. Below 768px, use one column and collapse console navigation into a Consoles disclosure when links are available. Place the APOD image above its text. Use 16px page gutters and gaps, avoid page-level horizontal scrolling, and let dense data wrap or scroll inside its own labeled region. Maps and the globe must retain a usable height of at least 200px. Text must remain readable at 200% zoom.

In the Sun console on desktop, give Space Weather Now 8 columns and Solar Imagery 4, then split Solar Flares and Solar Wind evenly. Aurora gets 6 columns beside 3 each for Coronal Mass Ejections and Alerts and Forecast. Finish with 8 columns for Solar Cycle 25 and 4 for Storm history. On tablet, give Space Weather Now the full width and pair the remaining panels. On mobile, stack Space Weather Now, Solar Imagery, Solar Flares, Solar Wind, Aurora, Alerts and Forecast, Coronal Mass Ejections, Solar Cycle 25, and Storm history.

In the Orbit console, give The Junkyard 8 desktop columns and Census 4. Pair Conjunction Watch with Reentry Watch, then ISS Tracker with Tiangong. Debris Clouds spans the full width. Put the globe above the dataset controls so it is visible on narrow screens. On tablet, stack the field and Census before the paired rows. On mobile, stack every panel and open object details as a bottom sheet.

## Elevation & Depth

Apply this concrete glass treatment to each main panel:

```css
.panel {
  background: rgb(16 32 37 / 82%); /* #102025 at 0.82 opacity */
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgb(54 84 93 / 75%); /* #36545D at 0.75 opacity */
  border-radius: 14px;
  box-shadow: inset 0 1px 0 rgb(145 206 211 / 6%),
              0 8px 24px rgb(0 0 0 / 16%);
}
@supports not ((backdrop-filter: blur(16px)) or (-webkit-backdrop-filter: blur(16px))) {
  .panel { background: #101F24; }
}
```

The upper inset highlight is the only inner glow: 6% opacity, no spreading cyan halo. Avoid bright rims, neon bloom, or strong shadows. The border separates the panel from the background without implying interactivity. Keep the APOD image crisp rather than applying backdrop blur to it.

Behind the grid, use a dark observatory landscape over `background` fading to `background-deep`. Keep the silhouette and sparse, tiny sky points subordinate to the panels. Keep all decorative layers behind content, noninteractive, and hidden from assistive technology. Do not depend on decorative imagery to make the glass treatment legible.

## Shapes

Panels have a 14px radius, controls 6px, and markers are circular. Use clean 1px dividers in `divider`; keep interior charts and maps inside the parent panel rather than adding a second border around every item. Favor short horizontal rules, small dots, and simple geometric marks over ornamental frames.

## Motion & Micro-interaction

Keep the panels visually still. In the background, let the faint stars drift slowly and let one short meteor pass roughly every 20 seconds. Use the 150ms feedback token for hover, focus, and retry feedback, without shifting layout. A live indicator can be static. Do not continuously pulse markers or rotate the globe automatically. Under `prefers-reduced-motion: reduce`, remove nonessential transitions and animation. Provide visible keyboard focus with a 2px `focus` outline and 2px offset; provide a 44px minimum interactive target even when its visible icon is smaller.

## Voice & Content Strategy

Use concise, factual, calm labels and real units. Identify data timestamps and time zones when relevant. Never present placeholder or illustrative values as live data. Report provider, network, parsing, schema, and rate-limit failures as the distinct causes available from the data layer. Refer to [the project contract](CONTRACT.md) for data and state text; visual design never overrides the panel contract.

In the Earth console, give Earth Now 8 desktop columns and DSCOVR / EPIC 4. Follow with three equal hazard panels and an even split for Earth Events and Vital Signs. On tablet, give the globe a full-width row, pair DSCOVR / EPIC with Vital Signs, then arrange the hazard and Earth Events panels in pairs. On mobile, put the globe first, followed by earthquakes, disasters, storms, Earth Events, Vital Signs, and DSCOVR / EPIC.

## Components

**Header.** Show the Space Junk wordmark beside a slowly rotating Earth, with the descriptor `Earth Mission-Control Dashboard` and a clock formatted in the viewer's browser locale and time zone. Include the time zone in the clock. Keep the globe still under `prefers-reduced-motion: reduce`. The decorative Earth texture uses [Blue Marble imagery](https://svs.gsfc.nasa.gov/2915/), credited to NASA/Goddard Space Flight Center Scientific Visualization Studio, with data courtesy of Reto Stockli (NASA/GSFC) and NASA's Earth Observatory.

**Panel frame.** Each panel has one heading row, a short 16px cyan dash before the heading, and optional muted source or freshness text aligned opposite. Keep the heading and state visible while content loads or fails. Use the glass treatment and spacing above.

**APOD.** Lead with the supplied astronomy image when available; keep the title, date, and readable explanation on the glass surface. A valid item may lack an image or explanation: preserve the item and show the available information. Respect the source's media type and article link.

**NeoWs and Storm history.** Display compact rows or tables with explicit units. Show as many complete NeoWs rows as fit in the dashboard panel and link the remaining count to the expanded list. Storm history previews the latest five observations. Keep usable data visible alongside a separate feed's error.

Give the geomagnetic Kp gauge the largest graphic in Space Weather Now. Use cyan for Quiet, amber for Active, and muted red for Storm. Increase the current arc's stroke weight and add an inner arc in the higher bands. For stale data, mute all three tracks and pair the last observed time with the hourglass icon.

**EONET.** Use a dark, flat geographic map in the Earth console with muted land and dark water. Use the wildfire, severe storm, volcano, and iceberg icons for their event categories and a neutral marker for everything else. Show the open-event count and a keyboard-accessible event selector. The expanded globe fills the panel until an event is selected, then displays only that event’s details. The expanded event selector appears on keyboard focus. A valid empty response shows the Earth Events mission patch and an empty-state label.

**Earth Now.** Use MapLibre's globe projection and NOAA-20 true color. Show the imagery date and label the Blue Marble fallback when imagery is unavailable. Mask Black Marble lights to the nightside with a soft 6° twilight band. Use a collapsible layer checklist with source, freshness, and inline errors. Keep up to three raster layers visible and turn off the oldest optional raster when a fourth is enabled. Distinguish earthquake magnitudes with labeled circle sizes (M4.5, M6, M7+) and outline M6+ in the warning color. Print severity words on PAGER and GDACS chips. A “View as list” link leads to the hazard panels.

**DSCOVR / EPIC.** Use a circular frame for full-disk photos, with a timestamp, centroid, and keyboard-operable time scrubber. Playback is opt-in and hidden when the viewer prefers reduced motion.

**ISS Tracker.** Use a dark, three-dimensional Earth globe inside the panel, with one small cyan marker for a current valid position and a compact list of latitude, longitude, altitude, and other available fields. The globe is a map visualization, not a decorative background; provide accessible text for the current position. Use MapLibre GL JS per `AGENTS.md`. Use distinct labeled strokes for the observed recent trail and the predicted path from CelesTrak elements. For a last-known point, use 35% marker opacity, a timestamp, and the contract's stale labels; with no prior point, show no marker.

**The Junkyard.** Use the 2:1 NASA GIBS Blue Marble texture at `public/assets/orbit-textures/blue-marble-2048.jpg` and dim it in the renderer. Use the existing five orbit tokens with labeled legend controls. Render satellites at their computed altitude, cap station points at 6px and debris points at 1.75px, and keep the globe still until the viewer moves it. The searchable text table stays available when the renderer cannot start.

**Loading and states.** Preserve panel dimensions with quiet skeletons using `surface-raised`, without flashing or a looping shimmer. Use one compact, single-color vector glyph beside a visible state label: a 16px icon on a 16px square grid, approximately 1.5px stroke, rounded joins, and no gradient, background disc, tiny detail, or emoji. Use `currentColor` and a single path color per icon; decorative icons have `aria-hidden="true"` because their adjacent text supplies meaning. A live state may use a simple cyan dot; empty uses a muted outline circle; errors use a restrained error-colored outlined triangle with a simple exclamation mark; a rate-limit warning uses the warning color and a simple pause glyph. Glyphs supplement text, never replace it.

For NeoWs, successful no-results show `EMPTY SKY`, `LIVE`, and the selected date band; rate limits show `DATA PAUSED`, `RATE LIMIT REACHED`, and a reliable reset time with timezone or `RESET TIME UNAVAILABLE`. ISS successful no-position and failed-request states follow `CONTRACT.md`: failed requests show the specific error and a labeled Retry action, never a signal-loss label. Empty, stale, and error states must remain distinct across all panels. Announce errors accessibly without repeatedly interrupting users during refresh.

**Controls.** Retry and other necessary actions use sentence-case labels, `surface-raised`, a 1px `border` outline, 6px corners, and visible focus. Do not make the whole panel look clickable when only a link or button is interactive.

## Asset families

| Family | Format and size | Treatment |
| --- | --- | --- |
| A. Mission patch | 512 × 512 WebP with transparent corners | Deep navy circular fill, steel-blue ring, pale-blue line art, one cyan accent, and sparse four-point stars. Keep text off the patch. |
| B. Category marker | 200 × 200 PNG displayed at 32 or 64px | Navy disc, steel-blue ring, and one full-color glyph with about 22% padding. |
| C. State illustration | 200 × 200 transparent PNG | Pale-blue outline art in a thin circle with one cyan or amber accent. |
| D. UI glyph | Inline SVG on a 16 × 16 grid | Single-color `currentColor` outline, approximately 1.5px stroke, round caps and joins, and `aria-hidden="true"` when accompanied by a label. |
| E. Map marker | 32px PNG plus 64px PNG at 2× | Monochrome line silhouette readable at 24px. Use 35% opacity for a stale position. |

## Do's and Don'ts

- Do preserve the APOD-led Overview hierarchy and restrained cyan accents across consoles.
- Do prefer legible data, clear units, actual timestamps, and descriptive state text.
- Do retain source-specific error details and valid empty results.
- Don't use neon, sci-fi HUD ornament, excessive glow, or oversized status icons.
- Don't let decorative stars or imagery reduce text contrast, and don't treat the generated mockup's sample data as a live feed.
