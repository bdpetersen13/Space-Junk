import { getElementsSet } from "@/lib/server/sources/celestrak";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { getIssPosition, getIssTrack } from "./data";
import { issPanelFrame } from "./telemetry";
import { IssTracker } from "./tracker.client";
import styles from "./iss.module.css";

export function IssLoading({ view = "dashboard" }: { view?: PanelView }) {
  return (
    <PanelFrame {...issPanelFrame} view={view} state="loading">
      <p className={styles.loading} role="status">Acquiring ISS position…</p>
    </PanelFrame>
  );
}

async function getPrediction() {
  const stations = await getElementsSet("stations");
  return stations.status === "ready" ? stations.data.rows.find(([id]) => id === 25544) ?? null : null;
}

export async function IssPanel({ view = "dashboard" }: { view?: PanelView }) {
  const result = await getIssPosition();
  const history = result.status === "ready" && result.data.timestamp ? getIssTrack(result.data.timestamp) : null;
  const prediction = result.status === "ready" ? getPrediction().catch(() => null) : null;
  return <IssTracker result={result} view={view} history={history} prediction={prediction} />;
}
