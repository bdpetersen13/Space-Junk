import Image from "next/image";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { getFireballs } from "@/lib/server/sources/jpl-ssd";
import { retryFireballs } from "./actions";
import { FireballExplorer } from "./fireball-explorer.client";
import styles from "./neo-fireballs.module.css";

const frame = {
  id: "neo-fireballs",
  title: "Fireballs",
  label: "JPL CNEOS",
  expandedHref: "/panels/neo-fireballs?from=near-earth",
};

export function NeoFireballsLoading({ view }: { view?: PanelView }) {
  return (
    <PanelFrame {...frame} state="loading" view={view}>
      <div className={styles.loading} role="status">
        <span className="sr-only">Loading recent fireball detections</span>
      </div>
    </PanelFrame>
  );
}

export async function NeoFireballsPanel({ view = "dashboard" }: { view?: PanelView }) {
  const result = await getFireballs();

  if (result.status === "error") {
    return (
      <PanelFrame {...frame} state="error" view={view}>
        <PanelState
          state="error"
          headingLevel={view === "expanded" ? 2 : 3}
          title="Fireball detections unavailable"
          error={result}
        >
          <form action={retryFireballs}>
            <RetryButton />
          </form>
        </PanelState>
      </PanelFrame>
    );
  }

  if (result.data.length === 0) {
    return (
      <PanelFrame {...frame} state="empty" view={view}>
        <div className={styles.empty} role="status">
          <Image
            className={styles.emptyIcon}
            src="/assets/near-earth-icons/quiet-atmosphere.png"
            width={200}
            height={200}
            alt=""
            unoptimized
          />
          <p>No fireballs reported in this period.</p>
        </div>
      </PanelFrame>
    );
  }

  return (
    <PanelFrame {...frame} state="ready" view={view}>
      <FireballExplorer events={result.data} view={view} />
    </PanelFrame>
  );
}
