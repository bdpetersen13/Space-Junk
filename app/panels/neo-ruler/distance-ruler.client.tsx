"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useNearEarthFocus } from "@/components/near-earth/near-earth-focus.client";
import { SbdbDrawer } from "@/components/near-earth/sbdb-drawer.client";
import { LD_TO_KM } from "@/lib/sources/jpl/cad";
import { formatApproxUtcDate, formatDistanceKm, formatDistanceLd } from "@/lib/sources/jpl/format";
import { placeLabels, type PlacedLabel } from "./label-layout";
import styles from "./neo-ruler.module.css";

const MIN_KM = 100;
const MAX_KM = 10 * LD_TO_KM;
const LOG_MIN = Math.log10(MIN_KM);
const LOG_SPAN = Math.log10(MAX_KM) - LOG_MIN;

export type RulerPoint = {
  des: string;
  fullname: string;
  distKm: number;
  distLd: number;
  approxUtcMinuteMs: number;
};

const REFERENCE_MARKS = [
  { id: "iss", label: "ISS", sublabel: "420 km", km: 420 },
  { id: "geo", label: "GEO", sublabel: "35,786 km", km: 35_786 },
  { id: "moon", label: "Moon", sublabel: "384,400 km (1 LD)", km: LD_TO_KM },
  { id: "5ld", label: "5 LD", sublabel: "1.92 M km", km: 5 * LD_TO_KM },
  { id: "10ld", label: "10 LD", sublabel: "3.84 M km", km: 10 * LD_TO_KM },
] as const;

export function logPositionPercent(km: number): number {
  const clamped = Math.min(MAX_KM, Math.max(MIN_KM, km));
  return ((Math.log10(clamped) - LOG_MIN) / LOG_SPAN) * 100;
}

const APOPHIS_LABEL = "Apophis · Apr 13, 2029";
// How far labels may reach past the track, within the stage's margins.
const OVERHANG_LEFT_PX = 24;
const OVERHANG_RIGHT_PX = 136;
const COMPACT_TRACK_PX = 860;

// 11px labels with 5px side padding, rounded up so estimates never fall short.
function labelWidth(text: string) {
  return Math.ceil(text.length * 6.6) + 12;
}

function labelStyle(label: PlacedLabel | null, x: number, width: number, trackWidth: number) {
  // Unplaced labels appear on hover, in the lowest lane.
  const left = label?.left ?? Math.min(trackWidth + OVERHANG_RIGHT_PX - width, Math.max(-OVERHANG_LEFT_PX, x - width / 2));
  return { "--lane": label?.lane ?? 0, "--label-offset": `${(left - x).toFixed(1)}px` } as CSSProperties;
}

export function DistanceRuler({
  approaches,
  apophisKm,
}: {
  approaches: readonly RulerPoint[];
  apophisKm: number | null;
}) {
  const focus = useNearEarthFocus();
  const [localSelectedDes, setLocalSelectedDes] = useState<string | null>(null);

  const stage = useRef<HTMLDivElement>(null);
  const [trackWidth, setTrackWidth] = useState(1_100);

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setTrackWidth(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const sortedByDist = [...approaches].sort((a, b) => a.distKm - b.distKm);
  const labels = [
    ...(apophisKm === null ? [] : [{ text: APOPHIS_LABEL, km: apophisKm }]),
    ...sortedByDist.map((point) => ({
      text: `${point.des} · ${formatApproxUtcDate(point.approxUtcMinuteMs)}`, km: point.distKm,
    })),
  ].map(({ text, km }) => ({ x: (logPositionPercent(km) / 100) * trackWidth, width: labelWidth(text) }));
  const placements = placeLabels(labels, -OVERHANG_LEFT_PX, trackWidth + OVERHANG_RIGHT_PX);
  const stylesFor = labels.map(({ x, width }, index) => labelStyle(placements[index]!, x, width, trackWidth));
  const firstApproach = apophisKm === null ? 0 : 1;
  const labelled = placements.slice(firstApproach).filter((label) => label !== null).length;

  function openObject(des: string) {
    if (focus) focus.openObject(des);
    else setLocalSelectedDes(des);
  }

  return (
    <div className={styles.rulerWrap}>
      <div className={styles.trackStage} ref={stage} data-compact={trackWidth < COMPACT_TRACK_PX || undefined}
        role="group" aria-label="Logarithmic distance scale from 100 kilometers to 10 lunar distances">
        <div className={styles.trackLine} />

        {REFERENCE_MARKS.map((mark) => (
          <div
            key={mark.id}
            className={styles.tick}
            style={{ left: `${logPositionPercent(mark.km).toFixed(3)}%` }}
            data-reference-mark={mark.id}
          >
            <span className={styles.tickStem} />
            <span className={styles.tickLabel}>{mark.label}</span>
            <span className={styles.tickSub}>{mark.sublabel}</span>
          </div>
        ))}

        {apophisKm !== null && (
          <button
            type="button"
            className={styles.apophisMarker}
            style={{ left: `${logPositionPercent(apophisKm).toFixed(3)}%` }}
            data-apophis-marker="true"
            data-labelled={placements[0] !== null || undefined}
            data-highlighted={focus?.hoveredDes === "99942" || undefined}
            onMouseEnter={() => focus?.setHoveredDes("99942")}
            onMouseLeave={() => focus?.setHoveredDes(null)}
            onFocus={() => focus?.setHoveredDes("99942")}
            onBlur={() => focus?.setHoveredDes(null)}
            onClick={() => openObject("99942")}
            title={`99942 Apophis · Apr 13, 2029 · ${formatDistanceKm(apophisKm)}`}
          >
            <span className={styles.apophisDot} aria-hidden="true" />
            <span className={styles.labelWrap} style={stylesFor[0]}>
              <span className={styles.stem} aria-hidden="true" />
              <span className={styles.apophisTag} data-ruler-label>{APOPHIS_LABEL}</span>
            </span>
          </button>
        )}

        {sortedByDist.map((point, index) => {
          const highlighted = focus?.hoveredDes === point.des;
          const dateLabel = formatApproxUtcDate(point.approxUtcMinuteMs);
          return (
            <button
              key={`${point.des}-${point.approxUtcMinuteMs}`}
              type="button"
              className={styles.approachMarker}
              data-ruler-des={point.des}
              data-labelled={placements[index + firstApproach] !== null || undefined}
              data-highlighted={highlighted || undefined}
              style={{ left: `${logPositionPercent(point.distKm).toFixed(3)}%` }}
              onMouseEnter={() => focus?.setHoveredDes(point.des)}
              onMouseLeave={() => focus?.setHoveredDes(null)}
              onFocus={() => focus?.setHoveredDes(point.des)}
              onBlur={() => focus?.setHoveredDes(null)}
              onClick={() => openObject(point.des)}
              title={`${point.fullname} · ${dateLabel} · ${formatDistanceLd(point.distLd)} (${formatDistanceKm(point.distKm)})`}
            >
              <span className={styles.approachDot} aria-hidden="true" />
              <span className={styles.labelWrap} style={stylesFor[index + firstApproach]}>
                <span className={styles.stem} aria-hidden="true" />
                <span className={styles.approachLabel} data-ruler-label>
                  {point.des} · {dateLabel}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {labelled < sortedByDist.length && (
        <p className={styles.labelNote}>
          {labelled} of {sortedByDist.length} approaches labelled, nearest first
        </p>
      )}

      <table className="sr-only" aria-label="Near-Earth distance ruler markers and approaches">
        <thead>
          <tr>
            <th scope="col">Marker</th>
            <th scope="col">Type</th>
            <th scope="col">Distance</th>
          </tr>
        </thead>
        <tbody>
          {REFERENCE_MARKS.map((mark) => (
            <tr key={mark.id}>
              <th scope="row">{mark.label}</th>
              <td>Reference</td>
              <td>{mark.sublabel}</td>
            </tr>
          ))}
          {apophisKm !== null && (
            <tr>
              <th scope="row">Apophis · Apr 13, 2029</th>
              <td>Future approach</td>
              <td>{formatDistanceKm(apophisKm)}</td>
            </tr>
          )}
          {sortedByDist.map((point) => (
            <tr key={`${point.des}-${point.approxUtcMinuteMs}`}>
              <th scope="row">
                {point.des} ({formatApproxUtcDate(point.approxUtcMinuteMs)})
              </th>
              <td>Upcoming approach</td>
              <td>
                {formatDistanceLd(point.distLd)} ({formatDistanceKm(point.distKm)})
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {!focus && localSelectedDes !== null && (
        <SbdbDrawer designation={localSelectedDes} onClose={() => setLocalSelectedDes(null)} />
      )}
    </div>
  );
}
