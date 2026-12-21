import { PanelFrame } from "@/components/dashboard/panel-frame";
import { PanelViewLink } from "@/components/dashboard/panel-view-link.client";
import { issPanelFrame } from "@/app/panels/iss/telemetry";
import { getOverviewIss } from "./data";
import styles from "./now.module.css";

const id = "overview-now";

export function OverviewNowLoading() {
  return (
    <PanelFrame id={id} title="Now" state="loading">
      <p className={styles.message} role="status">Acquiring ISS position…</p>
    </PanelFrame>
  );
}

export async function OverviewNowPanel() {
  const result = await getOverviewIss();

  return (
    <PanelFrame id={id} title="Now" state={result.status}>
      <ul className={styles.rows}>
        <li>
          {result.status === "ready" ? (
            <PanelViewLink className={styles.row} href={issPanelFrame.expandedHref}>
              <span className={styles.label}>ISS</span>
              <span className={styles.coordinates}>{result.data}</span>
              <span className={styles.live}>Live</span>
            </PanelViewLink>
          ) : (
            <PanelViewLink className={styles.unavailable} href={issPanelFrame.expandedHref}
              data-error-kind={result.status === "error" ? result.kind : undefined}
              title={result.status === "error" ? result.detail : undefined}>
              {result.status === "error" ? "ISS position unavailable" : "No ISS position"}
            </PanelViewLink>
          )}
        </li>
      </ul>
    </PanelFrame>
  );
}
