import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { EarthGlyph } from "@/components/earth/earth-glyph";
import { getEpicNatural } from "@/lib/server/sources/epic";
import { retryEpic } from "./actions";
import { EpicPlayer } from "./epic-player.client";
import styles from "./epic.module.css";

const frame = {
  id: "earth-epic", title: "Earth from a Million Miles", label: "NASA EPIC",
  expandedHref: "/panels/earth-epic?from=earth",
};

export function EarthEpicLoading({ view }: { view?: PanelView } = {}) {
  return <PanelFrame {...frame} state="loading" view={view}>
    <p className={styles.loading} role="status">Loading EPIC imagery…</p>
  </PanelFrame>;
}

export async function EarthEpicPanel({ view }: { view?: PanelView } = {}) {
  const result = await getEpicNatural();
  return <PanelFrame {...frame} state={result.status} view={view}>
    {result.status === "ready" && <EpicPlayer key={result.data.date} {...result.data} />}
    {result.status === "empty" && <PanelState state="empty" title="No EPIC images published for this date yet."
      detail="NASA EPIC images publish with a delay of about a day or more." icon={<EarthGlyph name="epic" />} />}
    {result.status === "error" && <PanelState state="error" title="EPIC imagery unavailable" error={result}>
      <form action={retryEpic}><RetryButton nextAttemptAt={result.nextAttemptAt ?? result.retryAt} /></form>
    </PanelState>}
  </PanelFrame>;
}
