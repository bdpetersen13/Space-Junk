import { PanelFrame } from "@/components/dashboard/panel-frame";
import { getOverviewTimeline } from "./data";
import { OverviewTimelineTrack } from "./timeline.client";
import styles from "./overview-timeline.module.css";

const id = "overview-timeline";

export function OverviewTimelineLoading() {
  return (
    <PanelFrame id={id} title="Mission timeline" label="Past 24 h · Next 7 days" state="loading">
      <div className={styles.loadingBody}>
        <p role="status">Loading cross-console timeline…</p>
        <div className={styles.skeleton} aria-hidden="true" />
      </div>
    </PanelFrame>
  );
}

export async function OverviewTimelinePanel({ now }: { now: Date }) {
  const { items, unavailableSources, nowMs } = await getOverviewTimeline(now);
  const state =
    items.length > 0
      ? "ready"
      : unavailableSources.length > 0
        ? "error"
        : "empty";

  return (
    <PanelFrame
      id={id}
      title="Mission timeline"
      label="Past 24 h · Next 7 days"
      state={state}
    >
      <OverviewTimelineTrack
        items={items}
        nowMs={nowMs}
        unavailableSources={unavailableSources}
      />
    </PanelFrame>
  );
}
