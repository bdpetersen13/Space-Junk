import Image from "next/image";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { retryEonet } from "./actions";
import { getEonetFeed } from "./data";
import { EventMap } from "./event-map.client";
import styles from "./eonet.module.css";

const frame = { id: "eonet", title: "Earth Events", expandedHref: "/panels/eonet?from=earth" };

export function EonetLoading({ view }: { view?: PanelView }) {
  return (
    <PanelFrame {...frame} state="loading" view={view}>
      <p className={styles.loading} role="status">Loading open Earth events…</p>
    </PanelFrame>
  );
}

export async function EonetPanel({ view = "dashboard" }: { view?: PanelView }) {
  const result = await getEonetFeed();
  const Heading = view === "expanded" ? "h2" : "h3";
  const count = result.status === "ready" ? result.data.count : 0;
  const label = result.status === "error" ? undefined : `${count} active ${count === 1 ? "event" : "events"}`;

  return (
    <PanelFrame {...frame} label={label} state={result.status} view={view}>
      {result.status === "ready" ? <EventMap feed={result.data.feed} view={view} /> : (
        result.status === "empty" ? (
          <div className={styles.empty} role="status">
            <Image src="/assets/mission-patches/earth-events.webp" width={512} height={512} alt="" unoptimized />
            <div>
              <Heading>No open events to map</Heading>
              <p>Last 30 days</p>
            </div>
          </div>
        ) : (
          <PanelState state="error" headingLevel={view === "expanded" ? 2 : 3} title="Earth Events unavailable" error={result}>
            <form action={retryEonet}><RetryButton /></form>
          </PanelState>
        )
      )}
    </PanelFrame>
  );
}
