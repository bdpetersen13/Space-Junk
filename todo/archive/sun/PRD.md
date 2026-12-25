# Sun Console — Product Requirements

Status: proposed. Build order 2 (after Overview tiles). Size M. Route `/consoles/sun`.

## Problem

The shipped Space Weather panel (`donki`) reads Kp only from DONKI's geomagnetic storm (GST) feed. GST records exist **only during storms**. On most days the panel shows either "Quiet" with no reading or a days-old storm reading marked "Stale data". It never shows the current Kp, even though NOAA publishes it every minute. The panel cannot answer "is the Sun affecting us right now?", the one question a space-weather display must answer.

Solar flares, CMEs, solar wind, aurora forecasts, and the solar cycle are all freely available. None of them appear today, although CME and flare feeds are already described in the root `CONTRACT.md`.

## Vision

The Sun console is the dashboard's weather station for space. In five seconds a visitor knows whether the Sun is quiet, active, or stormy, whether that is likely to change in the next three days, and whether they might see an aurora tonight. In five minutes they can follow a flare from the X-ray spike, through the CME it launched, to the solar wind arriving at L1 and the Kp response at Earth.

## Audience

- **Curious visitors:** want a plain answer ("Quiet", "Minor storm expected tomorrow") and a beautiful live image of the Sun.
- **Aurora chasers and amateur astronomers:** want Kp forecasts, Bz, solar wind speed, and the aurora oval.
- **Radio amateurs, pilots, and space enthusiasts:** want NOAA R/S/G scales, flare classes, and alerts.

## Goals

1. Always show the **current** geomagnetic state from a continuous source (NOAA SWPC), never a storm-only feed.
2. Explain the chain Sun → solar wind → Earth with linked panels and plain language.
3. Show NOAA's official scales (R radio blackouts, S radiation storms, G geomagnetic storms) for today and the next three days.
4. Provide the aurora forecast once and share it with the Earth and Sky consoles.
5. Keep DONKI for what it does best: curated event records (CMEs, flares, storms) with links to analyses.

## Non-goals

- Issuing our own forecasts or alerts. We display NOAA's and NASA's.
- Predicting CME arrival times ourselves. Show DONKI or WSA-Enlil predictions only once their fields are verified (see the contract).
- Real-time push notifications (they would require storing subscriptions).
- Scientific-grade plotting tools. Charts are for reading, not analysis.

## User stories

- As a visitor, I see "Quiet · Kp 1.67" and "G1 minor storm expected Dec 20–21" without reading a chart.
- As an aurora chaser, I see the latest Kp, Bz, and wind speed with timestamps, and the aurora oval with its forecast time.
- As an enthusiast, I see today's biggest flare and its class, and can open the X-ray chart to see when it peaked.
- As anyone, I see a live image of the Sun and can switch wavelengths.
- As anyone, when a feed fails, I see which feed failed and why, while the other panels keep working.

## Functional requirements

| ID | Requirement |
|---|---|
| SUN-FR-01 | Show current NOAA R, S, G scale levels and the next three days' forecast probabilities and expected G level from `noaa-scales.json`. |
| SUN-FR-02 | Show the latest estimated planetary Kp (1-minute product) on the existing 0–9 gauge, with the latest official 3-hour Kp beside it and the observation time. Band the gauge the way NOAA does (decided 2026-12-20): Quiet for Kp ≤ 3.33, Active for 3.67–4.33, Storm for Kp ≥ 4.67, with the G level (G1–G5) printed beside "Storm". |
| SUN-FR-03 | Show the Kp forecast for the next three days in 3-hour blocks, marking observed, estimated, and predicted values distinctly. |
| SUN-FR-04 | Show the GOES X-ray flux for the last 24 hours (0.1–0.8 nm channel) on a log scale with A/B/C/M/X bands, the current class, and the latest flare event (begin, peak, end, peak class). |
| SUN-FR-05 | List flares of class C and above from the last 7 days (SWPC) and from the last 30 days (DONKI FLR, with source region and link). |
| SUN-FR-06 | List CMEs from the last 30 days (DONKI) with start time, speed, type, half angle, and source location. Show arrival predictions only after their fields are verified. |
| SUN-FR-07 | Show solar wind speed, density, total field (Bt), and Bz for the last 24 hours from the active real-time solar wind source, naming that source. |
| SUN-FR-08 | Show the OVATION aurora forecast (north and south) with observation and forecast times, as a globe layer, and expose the reduced grid to the Earth and Sky consoles. |
| SUN-FR-09 | Show the latest SDO images (AIA 193 Å, AIA 171 Å, HMI intensitygram) and the SOHO LASCO C3 coronagraph, credited, without inventing capture times. |
| SUN-FR-10 | Show Solar Cycle 25 progress: observed monthly sunspot number against NOAA's predicted range, plus today's numbered sunspot regions. |
| SUN-FR-11 | List SWPC alerts, watches, and warnings from the last 7 days, newest first, with issue time and message code. |
| SUN-FR-12 | Keep DONKI GST as "Storm history": past storms and their Kp peaks for 30 days (the existing expanded table). |
| SUN-FR-13 | Provide a Sun tile for the Overview: Kp now, G/R/S levels, the latest notable flare class, and freshness. |

## Non-functional requirements

- **Freshness:** Kp and solar wind ≤ 5 minutes behind the provider; X-ray ≤ 5 minutes; scales ≤ 5 minutes; aurora ≤ 10 minutes; DONKI ≤ 15 minutes; images loaded directly by the browser.
- **Cache size:** reduce RTSW (2.97 MB), X-ray (656 KB), and OVATION (919 KB) inside the cache boundary to under 300 KB each.
- **Accessibility:** every chart has a text summary (for example "Peak today: B2.7 at 21:16 UTC"). Color always comes with a label. Gauge bands keep the DESIGN.md pattern of arc weight plus label.
- **Resilience:** each panel fails independently. A failed RTSW feed must not blank the scales or the Kp gauge.

## Success measures

- The Kp gauge shows a non-stale reading at least 99% of the time the SWPC feed is up (today it is stale or empty most days).
- During a G1+ watch, the Overview alert strip and Sun tile show it within 10 minutes of issue.
- Zero cases where a feed error renders as "Quiet" (the contract's state tests enforce this).

## Dependencies

- Phase 0 fetch helper (`select` inside the cache, JSON mode, size assertion).
- Shared map base with an aurora layer (also used by Earth and Sky).
- `StatusChip`, `Sparkline`, and `SourceStamp` components.

## Risks

| Risk | Mitigation |
|---|---|
| SWPC changes formats again (it did in 2026) | Strict schema checks produce `schema` errors, never silent zeros. Watch NWS Service Change Notices. |
| RTSW source switches (ACE, IMAP, SOLAR1) mid-day create jumps | Filter `active === true` and label the source. Draw a gap or marker where the source changes. |
| Users read the aurora "probability" as the chance they will see one | Use the label "Forecast aurora intensity (OVATION)" and explain visibility rules in the expanded view. |
| A shipped-panel behavior change breaks tests | Keep panel ID `donki`. Rewrite `tests/e2e/donki.spec.ts` alongside the data source switch, preserving every state case. |

## Open questions

1. Should the Overview's existing Space Weather tile become the Sun tile immediately, before the full console ships? (Recommended: yes, as soon as `sun-now` exists.)
2. Should the WSA-Enlil CME arrival time be shown at all? It is a model prediction with large error bars. (Recommended: only in the expanded CME view, labeled "Model prediction".)
3. Show both hemispheres' aurora by default, or pick by the viewer's time zone? (Recommended: north by default with a toggle; no location needed.)
4. ~~Align the gauge's bands with NOAA?~~ **Decided 2026-12-20: yes.** One correction to the earlier recommendation ("Storm ≥ 5"): NOAA's own Kp forecast product labels Kp **4.67** (written "5−") as `G1` (verified 2026-12-20 in `noaa-planetary-k-index-forecast.json`: `kp` 4.67 → `noaa_scale` "G1"). NOAA rounds thirds to the nearest whole Kp before applying the G-scale. So the bands are Quiet ≤ 3.33 (unchanged), Active 3.67–4.33, Storm ≥ 4.67 with G1–G5 shown. The exact rule is in `CONTRACT.md` §2d. This changes the root `CONTRACT.md` (Geomagnetic storm gauge), `app/panels/donki/kp-gauge.tsx`, and `tests/e2e/donki.spec.ts`; `PLAN.md` step 2 does it.

## Milestones

1. `sun-now` (scales + Kp from SWPC) replaces the GST gauge; DONKI GST moves to "Storm history".
2. `sun-xray` and `sun-wind`.
3. `sun-aurora` (shared grid route) and `sun-imagery`.
4. `sun-cme`, `sun-cycle`, `sun-alerts`.
