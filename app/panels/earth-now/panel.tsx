import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { getEarthNow } from "./data";
import { EarthGlobe } from "./earth-globe.client";
import styles from "./earth-now.module.css";

const frame = { id: "earth-now", title: "Earth Now", expandedHref: "/panels/earth-now?from=earth" };

export function EarthNowLoading({ view }: { view?: PanelView } = {}) {
  return (
    <PanelFrame {...frame} state="loading" view={view}>
      <p className={styles.viewport} role="status"><span className={styles.mapMessage}>Loading Earth globe…</span></p>
    </PanelFrame>
  );
}

export async function EarthNowPanel({ view }: { view?: PanelView } = {}) {
  const now = new Date().getTime();
  const data = await getEarthNow(now);
  return (
    <PanelFrame {...frame} state="ready" view={view}>
      <EarthGlobe data={data} now={now} expanded={view === "expanded"} />
    </PanelFrame>
  );
}
