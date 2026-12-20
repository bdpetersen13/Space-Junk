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

export async function IssPanel({ view = "dashboard" }: { view?: PanelView }) {
  const result = await getIssPosition();
  const history = result.status === "ready" && result.data.timestamp ? getIssTrack(result.data.timestamp) : null;
  return <IssTracker result={result} view={view} history={history} />;
}
