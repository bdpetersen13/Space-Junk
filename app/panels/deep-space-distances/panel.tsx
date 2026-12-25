import { SourceStamp } from "@/components/console/source-stamp";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { getFleetDistances } from "@/lib/server/sources/horizons";
import { retryHorizonsDistances } from "./actions";
import { FleetDistancesView, type SerializedFleetRow } from "./fleet-ruler.client";
import styles from "./distances.module.css";

const frame = {
  id: "deep-space-distances",
  title: "Where Are They Now",
  expandedHref: "/panels/deep-space-distances?from=deep-space",
};

export function DeepSpaceDistancesLoading({ view }: { view?: PanelView } = {}) {
  return (
    <PanelFrame {...frame} state="loading" view={view}>
      <div className={styles.body}>
        <p role="status">Loading spacecraft distances…</p>
        <div className={styles.skeleton} aria-hidden="true" />
      </div>
    </PanelFrame>
  );
}

export async function DeepSpaceDistancesPanel({
  now = new Date(),
  view = "dashboard",
}: {
  now?: Date;
  view?: PanelView;
} = {}) {
  const todayUtc = now.toISOString().slice(0, 10);
  const result = await getFleetDistances(todayUtc);
  const headingLevel = view === "expanded" ? 2 : 3;

  if (result.status === "error") {
    return (
      <PanelFrame {...frame} state="error" view={view}>
        <PanelState
          state="error"
          title="Spacecraft distances unavailable"
          headingLevel={headingLevel}
          error={result}
        >
          <form action={retryHorizonsDistances}>
            <RetryButton nextAttemptAt={result.nextAttemptAt ?? result.retryAt} />
          </form>
        </PanelState>
      </PanelFrame>
    );
  }

  const serializedRows: SerializedFleetRow[] = result.rows.map(({ craft, result: item }) => ({
    id: craft.id,
    name: craft.name,
    shortName: craft.shortName,
    data: item.status === "ready" ? item.data : null,
    errorDetail: item.status === "error" ? item.detail : null,
  }));

  return (
    <PanelFrame {...frame} state="ready" view={view}>
      <div className={styles.body}>
        <FleetDistancesView rows={serializedRows} />
        <div className={styles.footer}>
          <p className={styles.caption}>
            Distances from Earth&apos;s center, computed by JPL Horizons for 00:00 UTC today. Signal travel time is one way at the speed of light.
          </p>
          <SourceStamp source="JPL Horizons" retrievedAt={result.retrievedAt} />
        </div>
      </div>
    </PanelFrame>
  );
}
