import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { retryGst } from "./actions";
import { getGstReadings, type KpObservation } from "./data";
import styles from "./donki.module.css";

const frame = { id: "donki", title: "Storm history", label: "NASA DONKI", expandedHref: "/panels/donki?from=sun" };
const observedTime = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  hourCycle: "h23", timeZone: "UTC", timeZoneName: "short",
});

function History({ readings }: { readings: KpObservation[] }) {
  return (
    <table className={styles.history}>
      <caption>Recorded Kp observations</caption>
      <thead>
        <tr><th scope="col">Observed</th><th scope="col">Kp index</th></tr>
      </thead>
      <tbody>
        {readings.map(({ kp, observedAt }) => (
          <tr key={`${observedAt}:${kp}`}>
            <td><time dateTime={new Date(observedAt).toISOString()}>{observedTime.format(observedAt)}</time></td>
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
  const headingLevel = view === "expanded" ? 2 : 3;
  return (
    <PanelFrame {...frame} state={result.status} view={view}>
      {result.status === "error" && (
        <PanelState state="error" title="Geomagnetic storm data unavailable" headingLevel={headingLevel} error={result}>
          <form action={retryGst}><RetryButton /></form>
        </PanelState>
      )}
      {result.status === "empty" && (
        <p className={styles.empty}>No geomagnetic storms in the last 30 days.</p>
      )}
      {result.status === "ready" && (
        <History readings={view === "expanded" ? result.data : result.data.slice(0, 5)} />
      )}
    </PanelFrame>
  );
}
