import { Sparkline } from "@/components/console/sparkline";
import { firstRtswBucket, rtswBucketCount, rtswBucketMs, type RtswSeries } from "@/lib/sources/swpc/rtsw";
import styles from "./wind-sparklines.module.css";

const width = 560;
const height = 64;
const timeLabel = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const valueLabel = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });

type Field = "primary" | "secondary";

function Chart({ series, firstAt, name, unit, field, magnetic = false }: {
  series: RtswSeries;
  firstAt: number;
  name: string;
  unit: string;
  field: Field;
  magnetic?: boolean;
}) {
  const offset = (firstAt - series.firstBucketAt) / rtswBucketMs;
  const buckets = Array.from({ length: rtswBucketCount }, (_, index) => series.buckets[index + offset]);
  const primary = buckets.map((bucket) => bucket?.[field] ?? null);
  const secondary = magnetic ? buckets.map((bucket) => bucket?.secondary ?? null) : [];
  const readings = [...primary, ...secondary].filter((value) => value !== null);
  const changes = series.sourceChanges.filter(({ observedAt }) => observedAt >= firstAt);
  const low = Math.min(...readings, ...(magnetic ? [0] : []));
  const high = Math.max(...readings, ...(magnetic ? [1] : []));
  const y = (value: number) => height - 4 - (value - low) * (height - 8) / Math.max(high - low, 1);
  const traces = [
    { heights: primary.map((value) => value === null ? null : y(value)), className: styles.primary },
  ];
  if (magnetic) {
    traces.push({ heights: secondary.map((value) => value === null ? null : y(value)), className: styles.secondary });
  }
  const last = series.lastActive && series.lastActive.observedAt >= firstAt ? series.lastActive : null;
  const current = last?.[field] ?? null;
  const bz = magnetic ? last?.secondary ?? null : null;
  const summary = current === null
    ? `Latest ${name} unavailable`
    : `Latest ${name} ${valueLabel.format(current)} ${unit}`;
  const bzSummary = !magnetic ? "" : bz === null
    ? " · Bz unavailable" : ` · Bz ${valueLabel.format(bz)} ${unit}${bz < 0 ? " (southward)" : ""}`;

  return (
    <figure className={styles.chart}>
      <figcaption>
        <span>{name} ({unit}){magnetic && " · Bz (dashed)"}</span>
        <span>{current === null ? "—" : valueLabel.format(current)}{bzSummary}</span>
      </figcaption>
      {readings.length === 0 ? (
        <p className={styles.unavailable}>No {magnetic ? "magnetic field" : name.toLowerCase()} readings in this window.</p>
      ) : (
        <Sparkline traces={traces} width={width} height={height} summary={`24-hour ${name} chart. ${summary}${bzSummary}.`}>
          {magnetic && <>
            <rect x="0" y={y(0)} width={width} height={height - y(0)} className={styles.southward} />
            <line x1="0" x2={width} y1={y(0)} y2={y(0)} className={styles.zero} vectorEffect="non-scaling-stroke" />
          </>}
          {changes.map(({ observedAt, source, previous }) => {
            const x = (observedAt - firstAt) / (rtswBucketCount * rtswBucketMs) * width;
            return (
              <line key={observedAt} data-source-change={source} className={styles.change}
                x1={x} x2={x} y1="0" y2={height} vectorEffect="non-scaling-stroke">
                <title>{timeLabel.format(observedAt)} UTC · {previous} → {source}</title>
              </line>
            );
          })}
        </Sparkline>
      )}
    </figure>
  );
}

export function WindSparklines({ wind, field, latestTime, stale }: {
  wind: RtswSeries;
  field: RtswSeries;
  latestTime: number;
  stale: boolean;
}) {
  const firstAt = firstRtswBucket(latestTime);
  const firstLabel = timeLabel.format(firstAt);
  const lastLabel = timeLabel.format(latestTime);
  const showChanges = [wind, field].some((series) => series.sourceChanges.some(({ observedAt }) => observedAt >= firstAt));

  return (
    <div className={styles.stack} data-freshness={stale ? "stale" : "fresh"}>
      <Chart name="Speed" unit="km/s" field="primary" series={wind} firstAt={firstAt} />
      <Chart name="Density" unit="p/cm³" field="secondary" series={wind} firstAt={firstAt} />
      <Chart name="Bt" unit="nT" field="primary" series={field} firstAt={firstAt} magnetic />
      <div className={styles.axis}>
        <span>{firstLabel} UTC</span>
        <span>{lastLabel} UTC</span>
      </div>
      <p className={styles.legend}>Shaded area · Southward Bz{showChanges && " · Vertical rules mark source changes"}</p>
    </div>
  );
}
