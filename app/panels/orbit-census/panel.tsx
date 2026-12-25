import { PanelViewLink } from "@/components/dashboard/panel-view-link.client";
import type { PanelView } from "@/components/dashboard/panel-frame";
import { OrbitPanelLoading, OrbitSourceError, orbitNumber, orbitUtc } from "@/components/orbit/support-panel";
import shared from "@/components/orbit/support-panel.module.css";
import { consoles } from "@/lib/consoles";
import { getElementsSet, getSocrates } from "@/lib/server/sources/celestrak";
import { CensusLive } from "./census-live.client";
import styles from "./orbit-census.module.css";

const frame = { id: "orbit-census", title: "Census", label: "CelesTrak" };

export function OrbitCensusLoading({ view }: { view?: PanelView } = {}) {
  return <OrbitPanelLoading frame={frame} view={view} label="Loading Orbit census…" />;
}

export async function OrbitCensusPanel({ view = "dashboard" }: { view?: PanelView } = {}) {
  const [screening, launched] = await Promise.all([getSocrates(), getElementsSet("last-30-days")]);
  const expanded = view === "expanded";
  const launchConsole = consoles.find(({ slug }) => slug === "launches-crew");

  return (
    <CensusLive frame={frame} primaryReady={screening.status === "ready" || launched.status === "ready"} view={view}>
      {screening.status === "ready" ? (
        <div className={styles.screening}>
          <dl>
            <div><dt>Active satellites screened this week</dt><dd>{orbitNumber.format(screening.data.metadata.primaries)}</dd></div>
            <div><dt>Objects screened</dt><dd>{orbitNumber.format(screening.data.metadata.secondaries)}</dd></div>
          </dl>
          <p className={shared.muted}>
            CelesTrak SOCRATES run{" "}
            <time dateTime={new Date(screening.data.metadata.dataAt).toISOString()}>{orbitUtc.format(screening.data.metadata.dataAt)}</time>
          </p>
        </div>
      ) : <OrbitSourceError title="Screening totals unavailable" error={screening} expanded={expanded} />}
      {launched.status === "error" ? (
        <OrbitSourceError title="Recent launches unavailable" error={launched} expanded={expanded} />
      ) : (
        <p>
          {launchConsole?.shipped ? <PanelViewLink href="/consoles/launches-crew">Launched in the last 30 days</PanelViewLink> : "Launched in the last 30 days"}
          {": "}<strong>{orbitNumber.format(launched.status === "ready" ? launched.data.rows.length : 0)}</strong>
        </p>
      )}
    </CensusLive>
  );
}
