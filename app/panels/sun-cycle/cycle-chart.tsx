import type { ObservedSunspots, PredictedSunspots } from "@/lib/sources/swpc/cycle";
import styles from "./cycle.module.css";

const width = 720;
const height = 182;

function monthIndex(month: string) {
  return Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;
}

type ChartPoint = { month: string; value: number };
type Extent = { month: string; low: number; high: number };

function splitMonths<T extends { month: string }>(points: T[]) {
  const segments: T[][] = [];
  let index: number | undefined;
  for (const point of points) {
    const month = monthIndex(point.month);
    if (index === undefined || month !== index + 1) segments.push([]);
    segments.at(-1)!.push(point);
    index = month;
  }
  return segments;
}

export function CycleChart({ observed, predicted, summary }: {
  observed: ObservedSunspots[];
  predicted: PredictedSunspots[];
  summary: string;
}) {
  const history = observed.flatMap(({ month, value }) => value === null ? [] : [{ month, value }]);
  const median = predicted.flatMap(({ month, median: value }) => value === null ? [] : [{ month, value }]);
  const bounds = predicted.flatMap(({ month, low, high }) => low === null || high === null ? [] : [{ month, low, high }]);
  const start = monthIndex("2019-12");
  const lastMonth = [observed.at(-1)?.month ?? "", predicted.at(-1)?.month ?? ""].sort().at(-1)!;
  const end = monthIndex(lastMonth);
  const maxValue = Math.max(1, ...history.map(({ value }) => value), ...median.map(({ value }) => value), ...bounds.map(({ high }) => high));
  const yStep = Math.max(10, Math.ceil(maxValue / 4 / 10) * 10);
  const top = yStep * 4;
  const x = (month: string) => 4 + (monthIndex(month) - start) * (width - 8) / Math.max(1, end - start);
  const y = (value: number) => 4 + (1 - value / top) * (height - 8);
  const pointList = (segment: ChartPoint[]) => segment.map(({ month, value }) => `${x(month)},${y(value)}`).join(" ");
  const boundsList = (segment: Extent[], side: "high" | "low") =>
    pointList(segment.map(({ month, [side]: value }) => ({ month, value })));
  const ticks = [top, top - yStep, top - 2 * yStep, yStep, 0];

  return (
    <figure className={styles.figure}>
      <figcaption className={styles.legend}>
        <span className={styles.observedLabel}>Observed</span>
        <span className={styles.predictedLabel}>Predicted median</span>
        <span className={styles.bandLabel}>Predicted range</span>
      </figcaption>
      <div className={styles.chart}>
        <div className={styles.yAxis} aria-hidden="true">{ticks.map((tick) => <span key={tick}>{tick}</span>)}</div>
        <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img"
          aria-label={`Monthly sunspot numbers from 2019 to ${lastMonth.slice(0, 4)}. ${summary}`}>
          {ticks.map((tick) => <line key={tick} x1="0" x2={width} y1={y(tick)} y2={y(tick)}
            className={styles.gridLine} vectorEffect="non-scaling-stroke" />)}
          {splitMonths(bounds).map((band) => band.length === 1 ? (
            <line key={band[0].month} x1={x(band[0].month)} x2={x(band[0].month)} y1={y(band[0].low)} y2={y(band[0].high)}
              className={styles.rangePoint} vectorEffect="non-scaling-stroke" />
          ) : (
            <polygon key={band[0].month} className={styles.range}
              points={`${boundsList(band, "high")} ${boundsList([...band].reverse(), "low")}`} />
          ))}
          {[{ points: history, style: styles.observed }, { points: median, style: styles.predicted }].map(({ points, style }) => (
            <g key={style} className={style}>
              {splitMonths(points).map((segment) => segment.length === 1 ? (
                <circle key={segment[0].month} cx={x(segment[0].month)} cy={y(segment[0].value)} r={2} />
              ) : (
                <polyline key={segment[0].month} points={pointList(segment)} vectorEffect="non-scaling-stroke" />
              ))}
            </g>
          ))}
        </svg>
        <div className={styles.xAxis} aria-hidden="true"><span>Dec 2019</span><span>{lastMonth.slice(0, 4)}</span></div>
      </div>
    </figure>
  );
}
