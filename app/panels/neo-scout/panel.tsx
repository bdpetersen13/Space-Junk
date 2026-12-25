import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { getScout } from "@/lib/server/sources/jpl-ssd";
import { retryScout } from "./actions";
import styles from "./neo-scout.module.css";
import { ScoutTable } from "./scout-table.client";

const frame = {
  id: "neo-scout",
  title: "Fresh discoveries",
  label: "JPL Scout · NEOCP",
  expandedHref: "/panels/neo-scout?from=near-earth",
};

export function NeoScoutLoading({ view }: { view?: PanelView }) {
  return (
    <PanelFrame {...frame} state="loading" view={view}>
      <div className={styles.loading} role="status">
        <span className="sr-only">Loading Scout NEO Confirmation Page discoveries</span>
        <span aria-hidden="true" />
        <span aria-hidden="true" />
      </div>
    </PanelFrame>
  );
}

export async function NeoScoutPanel({ view = "dashboard" }: { view?: PanelView }) {
  const result = await getScout();

  if (result.status === "error") {
    return (
      <PanelFrame {...frame} state="error" view={view}>
        <PanelState
          state="error"
          headingLevel={view === "expanded" ? 2 : 3}
          title="Fresh discoveries unavailable"
          error={result}
        >
          <form action={retryScout}>
            <RetryButton />
          </form>
        </PanelState>
      </PanelFrame>
    );
  }

  const hasHighLikelihood = result.data.objects.some((item) => item.neoScore >= 50);

  return (
    <PanelFrame {...frame} state={hasHighLikelihood ? "ready" : "empty"} view={view}>
      <ScoutTable
        count={result.data.count}
        lastRun={result.data.lastRun}
        objects={result.data.objects}
        view={view}
      />
    </PanelFrame>
  );
}
