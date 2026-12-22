"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { flareBands, type FluxPoint, type XraySeries } from "@/lib/sources/swpc/xray";
import styles from "./flux-chart.module.css";

export type FlareMarker = {
  id: string;
  at: number;
  value: number;
  flareClass: string;
  target?: string;
};

const onDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
  timeZone: "UTC", timeZoneName: "short", hourCycle: "h23",
});

const percent = (fraction: number) => `${fraction * 100}%`;

function closestPoint(points: FluxPoint[], offset: number) {
  let low = 0;
  let high = points.length - 1;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (points[mid][0] < offset) low = mid + 1;
    else high = mid;
  }
  return low > 0 && offset - points[low - 1][0] <= points[low][0] - offset ? low - 1 : low;
}

function pathFor(points: FluxPoint[], x: (offset: number) => number, y: (flux: number) => number, maxGap: number) {
  return points.map(([offset, flux], index) => {
    const segmentStart = offset - (points[index - 1]?.[0] ?? -Infinity) > maxGap;
    const isolated = segmentStart && (points[index + 1]?.[0] ?? Infinity) - offset > maxGap;
    // A tiny, round-capped segment keeps isolated measurements visible across gaps.
    return `${segmentStart ? "M" : "L"}${(x(offset) * 1_000).toFixed(2)},${(y(flux) * 1_000).toFixed(2)}${isolated ? "h.001" : ""}`;
  }).join(" ");
}

export function FluxChart({ series, markers, expanded }: {
  series: XraySeries;
  markers: FlareMarker[];
  expanded: boolean;
}) {
  const [selected, setSelected] = useState<number>();
  const { long, startsAt, endsAt } = series;
  const short = expanded ? series.short : [];
  const last = long.length - 1;
  const active = Math.min(selected ?? last, last);
  const [offset, flux] = long[active];
  const shortReading = short.find(([shortOffset]) => shortOffset === offset);
  const activeAt = new Date(startsAt + offset * 1_000);
  const reading = `${onDate.format(activeAt)} · ${flux.toExponential()} W/m²`;
  const duration = (endsAt - startsAt) / 1_000;
  const lower = Math.floor(Math.min(-9, ...long.map(([, value]) => Math.log10(value)), ...short.map(([, value]) => Math.log10(value)),
    ...markers.map(({ value }) => Math.log10(value))));
  const upper = Math.ceil(Math.max(-3, ...long.map(([, value]) => Math.log10(value)), ...short.map(([, value]) => Math.log10(value)),
    ...markers.map(({ value }) => Math.log10(value))));
  const x = (offset: number) => offset / duration;
  const y = (value: number) => 0.05 + 0.9 * (upper - Math.log10(value)) / (upper - lower);

  function inspect(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "touch") return;
    const bounds = event.currentTarget.getBoundingClientRect();
    setSelected(closestPoint(long, ((event.clientX - bounds.left) / bounds.width) * duration));
  }

  function move(event: KeyboardEvent<HTMLDivElement>) {
    let next: number;
    switch (event.key) {
      case "ArrowLeft":
      case "ArrowDown":
        next = Math.max(0, active - 1);
        break;
      case "ArrowRight":
      case "ArrowUp":
        next = Math.min(last, active + 1);
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = last;
        break;
      default:
        return;
    }
    event.preventDefault();
    setSelected(next);
  }

  return (
    <figure className={styles.figure} aria-label="GOES X-ray flux">
      <figcaption className={styles.legend}>
        <span>X-ray flux · W/m² · {expanded ? "7 days" : "24 hours"}</span>
        <span className={styles.primary}>0.1–0.8 nm</span>
        {expanded && (short.length ? <span className={styles.secondary}>0.05–0.4 nm</span> : <span>Short channel unavailable</span>)}
      </figcaption>
      <div className={styles.graph}>
        {flareBands.map(({ letter, base }) => (
          <div key={letter} className={styles.band} style={{ top: percent(y(base)) }}>
            <span>{letter}</span>
          </div>
        ))}
        <div className={styles.plot}>
          <svg className={styles.lines} viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
            {short.length > 0 && <path className={styles.shortLine} d={pathFor(short, x, y, expanded ? 5_400 : 900)} />}
            <path className={styles.longLine} d={pathFor(long, x, y, expanded ? 1_800 : 180)} />
          </svg>
          <div
            role="slider"
            tabIndex={0}
            className={styles.scrubber}
            aria-label="Inspect X-ray flux readings"
            aria-valuemin={1}
            aria-valuemax={long.length}
            aria-valuenow={active + 1}
            aria-valuetext={shortReading ? `${reading}, short channel ${shortReading[1].toExponential()} W/m²` : reading}
            onKeyDown={move}
            onPointerMove={inspect}
          />
          <span className={styles.cursor} aria-hidden="true" style={{ left: percent(x(offset)) }} />
          <span className={styles.readingPoint} aria-hidden="true" style={{ left: percent(x(offset)), top: percent(y(flux)) }} />
          {markers.map(({ id, at, value, flareClass, target }) => {
            const position = { left: percent(x((at - startsAt) / 1_000)), top: percent(y(value)) };
            const label = `${flareClass} flare peak · ${onDate.format(at)}`;
            return target ? (
              <a key={id} className={styles.marker} href={`#${target}`} style={position} title={label} aria-label={label}>
                <span>{flareClass}</span>
              </a>
            ) : (
              <span key={id} className={styles.marker} data-static style={position} title={label} aria-label={label}>
                <span>{flareClass}</span>
              </span>
            );
          })}
        </div>
      </div>
      <div className={styles.axis}>
        <time dateTime={new Date(startsAt).toISOString()}>{onDate.format(startsAt)}</time>
        <time dateTime={new Date(endsAt).toISOString()}>{onDate.format(endsAt)}</time>
      </div>
      <p className={styles.reading}>
        <time dateTime={activeAt.toISOString()}>{onDate.format(activeAt)}</time>
        {" · "}{flux.toExponential()} W/m²
        {shortReading && <> · Short channel {shortReading[1].toExponential()} W/m²</>}
      </p>
    </figure>
  );
}
