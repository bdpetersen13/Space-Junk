import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { getSolarImages } from "./data";
import { SolarImagery } from "./imagery.client";
import styles from "./imagery.module.css";

const frame = { id: "sun-imagery", title: "The Sun Today", expandedHref: "/panels/sun-imagery?from=sun" };

export function SolarImageryLoading({ view }: { view?: PanelView; now?: Date }) {
  return (
    <PanelFrame {...frame} state="loading" view={view}>
      <div className={styles.content}>
        <p className={styles.loadingPanel} role="status">Loading solar imagery…</p>
      </div>
    </PanelFrame>
  );
}

export function SolarImageryPanel({ now, view }: { now: Date; view?: PanelView }) {
  return <SolarImagery frame={frame} images={getSolarImages(now)} view={view} />;
}
