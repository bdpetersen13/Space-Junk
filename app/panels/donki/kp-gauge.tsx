import styles from "./donki.module.css";

const quietMax = 3.33;
const stormMin = 6;
const kpMax = 9;
const segments = [
  { band: "quiet", start: 0, end: quietMax },
  { band: "active", start: quietMax, end: stormMin },
  { band: "storm", start: stormMin, end: kpMax },
] as const;

type KpBand = (typeof segments)[number]["band"];
export const bandLabels = { quiet: "Quiet", active: "Active", storm: "Storm" };
const center = { x: 210, y: 204 };
const radius = 155;
const gap = 0.13;
const tickValues = Array.from({ length: kpMax + 1 }, (_, kp) => kp);

export function kpBand(kp: number): KpBand {
  if (kp <= quietMax) return "quiet";
  return kp < stormMin ? "active" : "storm";
}

function point(kp: number, distance: number) {
  const angle = Math.PI * (1 + kp / kpMax);
  return {
    x: center.x + distance * Math.cos(angle),
    y: center.y + distance * Math.sin(angle),
  };
}

function arc(start: number, end: number, distance: number) {
  const from = point(start, distance);
  const to = point(end, distance);
  return `M ${from.x} ${from.y} A ${distance} ${distance} 0 0 1 ${to.x} ${to.y}`;
}

export function KpGauge({ value, band, stale }: { value: number | null; band: KpBand; stale: boolean }) {
  const marker = value === null ? null : point(value, radius);
  const readingLabel = value === null ? "Kp index unavailable" : `Kp index ${value} out of 9`;
  const currentBand = segments.find((segment) => segment.band === band)!;
  const start = currentBand.start === 0 ? 0 : currentBand.start + gap;
  const end = currentBand.end === kpMax ? kpMax : currentBand.end - gap;
  const progress = value === null ? start : Math.min(value, end);

  return (
    <figure className={styles.gauge} data-gauge="" data-band={band} role="img" aria-label={readingLabel}>
      <svg viewBox="0 0 420 234" aria-hidden="true">
        {tickValues.map((kp) => {
          const major = kp % 3 === 0;
          const inner = point(kp, 174);
          const outer = point(kp, major ? 183 : 179);
          const label = point(kp, 197);
          return (
            <g key={kp} className={styles.tick}>
              <line x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} />
              {major && <text x={label.x} y={label.y + 4} textAnchor="middle">{kp}</text>}
            </g>
          );
        })}
        {segments.map((segment) => (
          <path
            key={segment.band}
            className={styles.arcTrack}
            data-arc-band={segment.band}
            data-current={!stale && segment.band === band}
            d={arc(segment.start === 0 ? 0 : segment.start + gap,
              segment.end === kpMax ? kpMax : segment.end - gap, radius)}
          />
        ))}
        {!stale && progress > start && (
          <path className={styles.progress} d={arc(start, progress, radius)} />
        )}
        {!stale && band !== "quiet" && (
          <path className={styles.innerArc} d={arc(start, end, band === "storm" ? 132 : 137)} />
        )}
        {marker && <circle className={styles.marker} cx={marker.x} cy={marker.y} r={band === "storm" && !stale ? 7 : 5} />}
        <text className={styles.scaleLabel} x={center.x} y="121" textAnchor="middle">Kp index</text>
        <text className={styles.gaugeValue} x={center.x} y="186" textAnchor="middle">{value ?? "—"}</text>
      </svg>
    </figure>
  );
}
