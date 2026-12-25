import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import {
  OrbitEmpty, OrbitPanelLoading, OrbitSourceError, OrbitTable, orbitUtc,
} from "@/components/orbit/support-panel";
import shared from "@/components/orbit/support-panel.module.css";
import { getSocrates } from "@/lib/server/sources/celestrak";
import { ConjunctionRow } from "./conjunction-row.client";
import styles from "./orbit-conjunctions.module.css";

const frame = {
  id: "orbit-conjunctions", title: "Conjunction Watch", label: "CelesTrak SOCRATES",
  expandedHref: "/panels/orbit-conjunctions?from=orbit",
};
const compactCount = 5;
const statuses: Record<string, string> = { "+": "Operational", "-": "Nonoperational", P: "Partially operational" };

type SocratesResult = Awaited<ReturnType<typeof getSocrates>>;
type Ready = Extract<SocratesResult, { status: "ready" }>;
type Pair = Ready["data"]["pairs"][number];

function OrbitObject({ object }: { object: Pair["primary"] }) {
  const status = object.status ? statuses[object.status] : null;
  return (
    <span>
      {object.name}{" "}
      {status && (
        <span className={styles.objectStatus} tabIndex={0}>
          <span aria-hidden="true">[{object.status}]</span>
          <span className="sr-only">{status}</span>
          <span className={styles.tooltip} aria-hidden="true">{status}</span>
        </span>
      )}
      {" "}<small>#{object.id}</small>
    </span>
  );
}

function ConjunctionTable({ pairs, label }: { pairs: Pair[]; label: string }) {
  return (
    <OrbitTable label={label}>
      <thead><tr>
        <th scope="col">Objects</th><th scope="col">Range</th><th scope="col">Relative speed</th>
        <th scope="col">TCA (UTC)</th><th scope="col">Max. probability (SOCRATES)</th>
      </tr></thead>
      <tbody>{pairs.map(({ primary, secondary, rangeKm, relativeSpeedKmS, tca, maxProbability }) => (
        <ConjunctionRow tca={tca} key={`${primary.id}:${secondary.id}:${tca}`}
          ids={[primary.id, secondary.id]} names={[primary.name, secondary.name]}
          label={<><OrbitObject object={primary} /><br /><OrbitObject object={secondary} /><br /></>}
        >
          <td className={shared.numeric}>{rangeKm < 1 ? `${Math.round(rangeKm * 1000)} m` : `${rangeKm.toFixed(2)} km`}</td>
          <td className={shared.numeric}>{relativeSpeedKmS.toFixed(2)} km/s</td>
          <td><time dateTime={new Date(tca).toISOString()}>{orbitUtc.format(tca)}</time></td>
          <td className={shared.numeric}>{maxProbability.toExponential(2)}</td>
        </ConjunctionRow>
      ))}</tbody>
    </OrbitTable>
  );
}

function ConjunctionResults({ result, expanded, query }: {
  result: SocratesResult;
  expanded: boolean;
  query?: "iss";
}) {
  if (result.status === "error") {
    return <OrbitSourceError title="Conjunction data unavailable" error={result} expanded={expanded} />;
  }

  const { pairs, metadata, excluded } = result.data;
  const sorted = pairs.toSorted((first, second) => first.rangeKm - second.rangeKm);
  const visible = expanded ? sorted : sorted.slice(0, compactCount);
  return (
    <>
      {visible.length > 0 ? (
        <ConjunctionTable pairs={visible} label={query === "iss" ? "ISS conjunctions" : "Closest approaches"} />
      ) : <OrbitEmpty icon="clear-orbit" title="No close approaches above 0.5 km/s in this run." />}
      <p className={shared.muted}>
        Excluded: {excluded} formation-flying {excluded === 1 ? "pair" : "pairs"} (relative speed &lt; 0.5 km/s)
      </p>
      <p className={shared.muted}>
        CelesTrak SOCRATES run <time dateTime={new Date(metadata.dataAt).toISOString()}>{orbitUtc.format(metadata.dataAt)}</time>
      </p>
    </>
  );
}

export function OrbitConjunctionsLoading({ view }: { view?: PanelView } = {}) {
  return <OrbitPanelLoading frame={frame} view={view} label="Loading conjunctions…" />;
}

export async function OrbitConjunctionsPanel({ view = "dashboard" }: { view?: PanelView } = {}) {
  const expanded = view === "expanded";
  const [result, iss] = await Promise.all([getSocrates(), expanded ? getSocrates("iss") : null]);
  const results = iss ? [result, iss] : [result];
  const state = results.some((item) => item.status === "ready" && item.data.pairs.length > 0) ? "ready"
    : results.some((item) => item.status === "error") ? "error" : "empty";
  const Heading = expanded ? "h2" : "h3";

  return (
    <PanelFrame {...frame} state={state} view={view}>
      <div className={shared.content}>
        <Heading>Closest this week</Heading>
        <ConjunctionResults result={result} expanded={expanded} />
        {iss && <><Heading>ISS conjunctions</Heading><ConjunctionResults result={iss} expanded query="iss" /></>}
        {result.status === "ready" && (
          <details className={styles.explainer}>
            <summary>How to read this forecast</summary>
            <p>
              SOCRATES screens tracked objects against active satellites. This run covers
              approaches within {result.data.metadata.thresholdKm} km from{" "}
              <time dateTime={new Date(result.data.metadata.startAt).toISOString()}>{orbitUtc.format(result.data.metadata.startAt)}</time>
              {" to "}
              <time dateTime={new Date(result.data.metadata.endAt).toISOString()}>{orbitUtc.format(result.data.metadata.endAt)}</time>.
              A close approach does not mean the objects will collide. Operators can maneuver
              when risk is high, and their orbital data can be more precise than the public catalog.
            </p>
          </details>
        )}
      </div>
    </PanelFrame>
  );
}
