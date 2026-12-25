import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { OrbitGlyph } from "@/components/orbit/orbit-glyph";
import { SourceStamp } from "@/components/console/source-stamp";
import {
  OrbitEmpty, OrbitPanelLoading, OrbitSourceError, OrbitTable, orbitClassLabels,
} from "@/components/orbit/support-panel";
import styles from "@/components/orbit/support-panel.module.css";
import { getElementsSet } from "@/lib/server/sources/celestrak";
import { elements, epochAge } from "@/lib/sources/orbit/elements";

const frame = {
  id: "orbit-reentry", title: "Reentry Watch", label: "CelesTrak GP",
  expandedHref: "/panels/orbit-reentry?from=orbit",
};
const compactCount = 5;

export function OrbitReentryLoading({ view }: { view?: PanelView } = {}) {
  return <OrbitPanelLoading frame={frame} view={view} label="Loading potential decays…" />;
}

export async function OrbitReentryPanel({ now = new Date(), view = "dashboard" }: {
  now?: Date; view?: PanelView;
} = {}) {
  const result = await getElementsSet("decaying");
  const expanded = view === "expanded";
  const records = result.status === "ready"
    ? result.data.rows.map((row) => {
      const [id, name, , objectClass, epoch] = row;
      return { id, name, objectClass, epoch, perigee: elements(row).perigeeKm };
    }).sort((first, second) => first.perigee - second.perigee)
    : [];
  const visible = expanded ? records : records.slice(0, compactCount);

  return (
    <PanelFrame {...frame} state={result.status} view={view}>
      <div className={styles.content}>
        {result.status === "ready" && <>
          <OrbitTable label="Objects flagged as potential decays">
            <thead><tr>
              <th scope="col">Object</th><th scope="col">Class</th>
              <th scope="col">Computed perigee</th><th scope="col">Elements age</th>
            </tr></thead>
            <tbody>{visible.map(({ id, name, objectClass, epoch, perigee }) => (
              <tr key={id}>
                <th scope="row">{name}<br /><small>NORAD {id}</small></th>
                <td>{orbitClassLabels[objectClass]}</td>
                <td className={styles.numeric}>{perigee.toFixed(1)} km</td>
                <td className={styles.numeric}><time dateTime={epoch}>{epochAge(now.getTime(), epoch)}</time></td>
              </tr>
            ))}</tbody>
          </OrbitTable>
          {records.length > visible.length && <p className={styles.muted}>Showing {visible.length} of {records.length} objects</p>}
          <SourceStamp source="CelesTrak GP" retrievedAt={result.retrievedAt} />
        </>}
        {result.status === "empty" && <OrbitEmpty icon="no-reentries" title="No objects flagged as potential decays." />}
        {result.status === "error" && (
          <OrbitSourceError title="Potential decays unavailable" error={result} expanded={expanded} />
        )}
        <footer>
          <OrbitGlyph name="reentry" /> Reentry predictions · <a href="https://aerospace.org/reentries/grid">Aerospace Corporation</a> ·{" "}
          <a href="https://reentry.esoc.esa.int/home/">ESA</a>
        </footer>
      </div>
    </PanelFrame>
  );
}
