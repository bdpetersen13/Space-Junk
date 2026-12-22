import Image from "next/image";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { retryGst } from "./actions";
import { getGstReadings, gstStaleAfterMs, type KpObservation } from "./data";
import { bandLabel, kpBand } from "@/lib/sources/swpc/kp-bands";
import { KpGauge } from "./kp-gauge";
import styles from "./donki.module.css";

const frame = { id: "donki", title: "Space Weather", label: "Geomagnetic storms", expandedHref: "/panels/donki" };
const observedTime = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  hourCycle: "h23", timeZone: "UTC", timeZoneName: "short",
});

function ObservationTime({ timestamp }: { timestamp: number }) {
  return <time dateTime={new Date(timestamp).toISOString()}>{observedTime.format(timestamp)}</time>;
}

function History({ readings }: { readings: KpObservation[] }) {
  return (
    <table className={styles.history}>
      <caption>Earlier Kp observations</caption>
      <thead>
        <tr><th scope="col">Observed</th><th scope="col">Kp index</th></tr>
      </thead>
      <tbody>
        {readings.map(({ kp, observedAt }) => (
          <tr key={`${observedAt}:${kp}`}>
            <td><ObservationTime timestamp={observedAt} /></td>
            <td>{kp}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function DonkiLoading({ view }: { view?: PanelView }) {
  return (
    <PanelFrame {...frame} state="loading" view={view}>
      <p className={styles.loading} role="status">Loading geomagnetic storm data…</p>
    </PanelFrame>
  );
}

export async function DonkiPanel({ now, view = "dashboard" }: { now: Date; view?: PanelView }) {
  const result = await getGstReadings(now);
  const Heading = view === "expanded" ? "h2" : "h3";
  if (result.status === "error") {
    return (
      <PanelFrame {...frame} state="error" view={view}>
        <PanelState state="error" title="Geomagnetic storm data unavailable" headingLevel={view === "expanded" ? 2 : 3} error={result}>
          <form action={retryGst}><RetryButton /></form>
        </PanelState>
      </PanelFrame>
    );
  }

  const [latest, ...earlier] = result.status === "ready" ? result.data : [];
  const band = latest ? kpBand(latest.kp) : "quiet";
  const stale = latest ? now.getTime() - latest.observedAt > gstStaleAfterMs : false;
  return (
    <PanelFrame {...frame} state={result.status} view={view}>
      <div className={styles.content} data-band={band} data-freshness={latest ? (stale ? "stale" : "fresh") : undefined}>
        <div className={styles.overview}>
          <KpGauge value={latest?.kp ?? null} band={band} stale={stale} />
          <div className={styles.summary}>
            {stale && <Image src="/assets/donki-icons/stale-data.png" width={200} height={200} alt="" unoptimized className={styles.staleIcon} />}
            <div>
              <Heading className={styles.status}>{stale ? "Stale data" : latest ? bandLabel(latest.kp) : "Quiet"}</Heading>
              {latest ? (
                <dl className={styles.observation}>
                  <dt>{stale ? "Last observed" : "Observed"}</dt>
                  <dd><ObservationTime timestamp={latest.observedAt} /></dd>
                </dl>
              ) : <p className={styles.empty}>No geomagnetic storms reported in the last 30 days.</p>}
            </div>
          </div>
        </div>
        {view === "expanded" && earlier.length > 0 && <History readings={earlier} />}
      </div>
    </PanelFrame>
  );
}
