"use client";

import { useMemo, type ReactNode } from "react";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { type OrbitSnapshot, useOrbitFieldContext } from "@/components/orbit/orbit-field-context.client";
import { OrbitTable, orbitClassLabels, orbitNumber } from "@/components/orbit/support-panel";
import shared from "@/components/orbit/support-panel.module.css";
import { sets, setIds } from "@/lib/sources/celestrak/sets";
import styles from "./orbit-census.module.css";

const classes = ["station", "payload", "rocket-body", "debris", "unknown"] as const;
const altitudeStart = 200;
const altitudeBinKm = 100;
const altitudeBinCount = 18;
const altitudeEnd = altitudeStart + altitudeBinKm * altitudeBinCount;
const geoMin = 35_586;
const geoMax = 35_986;
const meoIndex = altitudeBinCount;
const geoIndex = meoIndex + 1;
const otherIndex = geoIndex + 1;

const bins = [
  ...Array.from({ length: altitudeBinCount }, (_, index) => {
    const from = altitudeStart + index * altitudeBinKm;
    return `${orbitNumber.format(from)}–${orbitNumber.format(from + altitudeBinKm - 1)} km`;
  }),
  "MEO", "GEO", "Other altitudes",
];

function histogramIndex(altitude: number) {
  if (altitude >= altitudeStart && altitude < altitudeEnd) return Math.floor((altitude - altitudeStart) / altitudeBinKm);
  if (altitude >= geoMin && altitude <= geoMax) return geoIndex;
  if (altitude >= altitudeEnd && altitude < geoMin) return meoIndex;
  return otherIndex;
}

function tally(objects: OrbitSnapshot["objects"]) {
  const byClass = { station: 0, payload: 0, "rocket-body": 0, debris: 0, unknown: 0 };
  const histogram = bins.map(() => 0);
  let maxId = 0;
  const visited = new Set<number>();
  for (const object of objects) {
    if (visited.has(object.id)) continue;
    visited.add(object.id);
    byClass[object.class]++;
    histogram[histogramIndex(object.altitude)]++;
    maxId = Math.max(maxId, object.id);
  }
  return { byClass, histogram, maxId, count: visited.size };
}

function AltitudeHistogram({ counts }: { counts: number[] }) {
  const max = Math.max(...counts, 1);
  return (
    <div className={styles.histogram}>
      <h3>Current altitude</h3>
      <div className={styles.bars} aria-hidden="true">
        {counts.map((count, index) => (
          <div className={styles.bin} key={bins[index]} title={`${bins[index]} · ${orbitNumber.format(count)}`}>
            <span style={{ height: `${Math.max(count / max * 100, 1)}%` }} />
          </div>
        ))}
      </div>
      <p className={styles.scale} aria-hidden="true"><span>200 km</span><span>2,000 km</span><span>MEO · GEO · Other</span></p>
      <details>
        <summary>Altitude counts</summary>
        <OrbitTable label="Current altitude counts">
          <thead><tr><th scope="col">Altitude band</th><th scope="col">Objects</th></tr></thead>
          <tbody>{counts.map((count, index) => (
            <tr key={bins[index]}><th scope="row">{bins[index]}</th><td>{orbitNumber.format(count)}</td></tr>
          ))}</tbody>
        </OrbitTable>
      </details>
    </div>
  );
}

export function CensusLive({ children, frame, primaryReady, view }: {
  children: ReactNode;
  frame: { id: string; title: string; label: string };
  primaryReady: boolean;
  view: PanelView;
}) {
  const { connected, snapshot } = useOrbitFieldContext();
  const census = useMemo(() => tally(snapshot.objects), [snapshot.objects]);
  const loadedSets = setIds.filter((set) => snapshot.sets[set] !== undefined);
  const failures = loadedSets.reduce((total, set) => total + (snapshot.sets[set]?.failed ?? 0), 0);
  const state = primaryReady || loadedSets.some((set) => (snapshot.sets[set]?.count ?? 0) > 0) ? "ready" : "error";
  const Heading = view === "expanded" ? "h2" : "h3";

  return (
    <PanelFrame {...frame} state={state} view={view}>
      <div className={shared.content}>
        {children}
        {connected && (
          <section className={styles.loaded} aria-label="Loaded orbital objects">
            <Heading>Loaded right now</Heading>
            {loadedSets.length > 0 ? (
              <>
                <p><strong>{orbitNumber.format(census.count)}</strong> {census.count === 1 ? "object" : "objects"}</p>
                <dl className={styles.counts} aria-label="Objects by class">
                  {classes.map((orbitClass) => <div key={orbitClass}>
                    <dt>{orbitClassLabels[orbitClass]}</dt><dd>{orbitNumber.format(census.byClass[orbitClass])}</dd>
                  </div>)}
                </dl>
                <dl className={styles.counts} aria-label="Objects by set">
                  {loadedSets.map((set) => <div key={set}>
                    <dt>{sets[set].label}</dt><dd>{orbitNumber.format(snapshot.sets[set]?.count ?? 0)}</dd>
                  </div>)}
                </dl>
                {failures > 0 && <p className={styles.failures}>Propagation failed: {orbitNumber.format(failures)}</p>}
                {census.maxId > 0 && (
                  <>
                    <details>
                      <summary>Highest catalog number loaded: {orbitNumber.format(census.maxId)}</summary>
                      <p>Catalog numbers passed five digits on July 11, 2026. The older TLE format cannot represent these newer objects.</p>
                    </details>
                    <AltitudeHistogram counts={census.histogram} />
                  </>
                )}
              </>
            ) : <p className={shared.muted}>Objects will appear here as the globe loads each set.</p>}
          </section>
        )}
      </div>
    </PanelFrame>
  );
}
