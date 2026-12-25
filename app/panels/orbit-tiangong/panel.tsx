import { OrbitPanelLoading, OrbitSourceError } from "@/components/orbit/support-panel";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { getElementsSet } from "@/lib/server/sources/celestrak";
import { stationPosition } from "@/lib/sources/orbit/station-position";
import { TiangongTracker } from "./tracker.client";

const frame = { id: "orbit-tiangong", title: "Tiangong", label: "CSS (TIANHE)", expandedHref: "/panels/orbit-tiangong?from=orbit" };

export function TiangongLoading({ view }: { view?: PanelView } = {}) {
  return <OrbitPanelLoading frame={frame} view={view} label="Computing Tiangong position…" />;
}

export async function TiangongPanel({ now, view = "dashboard" }: { now: Date; view?: PanelView }) {
  const result = await getElementsSet("stations");
  const expanded = view === "expanded";
  if (result.status === "error") {
    return <PanelFrame {...frame} view={view} state="error">
      <OrbitSourceError title="Station elements unavailable" error={result} expanded={expanded} />
    </PanelFrame>;
  }
  const elements = result.status === "ready" ? result.data.rows.find(([id]) => id === 48274) : undefined;
  if (!elements) {
    return <PanelFrame {...frame} view={view} state="empty">
      <PanelState state="empty" title="Tiangong elements not in this update" detail="CelesTrak GP" headingLevel={expanded ? 2 : 3} />
    </PanelFrame>;
  }
  const position = stationPosition(elements, now);
  return position ? (
    <PanelFrame {...frame} view={view} state="ready">
      <TiangongTracker elements={elements} initialPosition={position} />
    </PanelFrame>
  ) : (
    <PanelFrame {...frame} view={view} state="error">
      <PanelState state="error" title="Tiangong position unavailable" headingLevel={expanded ? 2 : 3}
        error={{ status: "error", kind: "schema", detail: "The station’s orbital elements could not produce a position." }}>
        {null}
      </PanelState>
    </PanelFrame>
  );
}
