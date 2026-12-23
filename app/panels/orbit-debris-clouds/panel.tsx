import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { OrbitPanelLoading, OrbitSourceError, orbitNumber } from "@/components/orbit/support-panel";
import shared from "@/components/orbit/support-panel.module.css";
import { getElementsSet } from "@/lib/server/sources/celestrak";
import { CloudLink } from "./cloud-link.client";
import { cloudIds, clouds } from "./clouds";
import styles from "./orbit-debris-clouds.module.css";

const frame = {
  id: "orbit-debris-clouds", title: "Debris Clouds", label: "CelesTrak GP",
  expandedHref: "/panels/orbit-debris-clouds?from=orbit",
};

function CloudCard({ set, result, expanded }: {
  set: keyof typeof clouds;
  result: Awaited<ReturnType<typeof getElementsSet>>;
  expanded: boolean;
}) {
  const { name, date, parentId, story } = clouds[set];
  const rows = result.status === "ready" ? result.data.rows : [];
  const fragments = rows.filter(([, objectName]) => objectName.toUpperCase().includes(" DEB"));
  const inclinations = fragments.map((row) => row[7]).sort((a, b) => a - b);
  const inclination = inclinations[Math.floor(inclinations.length / 2)];
  const parentInSet = rows.some(([id]) => id === parentId);
  const Heading = expanded ? "h2" : "h3";

  return (
    <article className={styles.card} data-cloud={set} data-state={result.status}>
      <header><Heading>{name}</Heading><time dateTime={date}>{date}</time></header>
      <p>{story}</p>
      {result.status === "error" ? (
        <OrbitSourceError title="Debris elements unavailable" error={result} expanded={expanded} />
      ) : (
        <>
          <p className={styles.count}>
            {fragments.length > 0
              ? <>Tracked pieces with current elements: <strong>{orbitNumber.format(fragments.length)}</strong></>
              : "No tracked pieces with current elements"}
          </p>
          {parentInSet && <small>Parent object listed separately · NORAD {parentId}</small>}
          {inclination !== undefined && <CloudLink set={set} inclination={inclination} name={name} />}
        </>
      )}
    </article>
  );
}

export function OrbitDebrisCloudsLoading({ view }: { view?: PanelView } = {}) {
  return <OrbitPanelLoading frame={frame} view={view} label="Loading debris clouds…" />;
}

export async function OrbitDebrisCloudsPanel({ view = "dashboard" }: { view?: PanelView } = {}) {
  const results = await Promise.all(cloudIds.map(async (set) => ({ set, result: await getElementsSet(set) })));
  const state = results.some(({ result }) => result.status === "ready") ? "ready"
    : results.some(({ result }) => result.status === "error") ? "error" : "empty";

  return (
    <PanelFrame {...frame} state={state} view={view}>
      <div className={`${shared.content} ${styles.cards}`}>
        {results.map(({ set, result }) => <CloudCard key={set} set={set} result={result} expanded={view === "expanded"} />)}
      </div>
    </PanelFrame>
  );
}
