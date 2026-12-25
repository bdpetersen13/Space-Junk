import styles from "./console.module.css";

const utc = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  timeZone: "UTC", timeZoneName: "short", hourCycle: "h23",
});

function SourceTime({ timestamp }: { timestamp: string | number }) {
  const time = new Date(timestamp);
  return <time dateTime={time.toISOString()}>{utc.format(time)}</time>;
}

export function SourceStamp({ source, observedAt, retrievedAt, stale = false }: {
  source: string;
  observedAt?: string | number;
  retrievedAt: string | number;
  stale?: boolean;
}) {
  const observedLabel = stale ? "Last updated" : "Observed";
  const retrievedLabel = observedAt !== undefined ? "Retrieved" : stale ? "Last updated" : "Updated";
  return (
    <p className={styles.sourceStamp}>
      {source}
      {observedAt !== undefined && <> · {observedLabel} <SourceTime timestamp={observedAt} /></>}
      {" · "}{retrievedLabel}{" "}
      <SourceTime timestamp={retrievedAt} />
    </p>
  );
}
