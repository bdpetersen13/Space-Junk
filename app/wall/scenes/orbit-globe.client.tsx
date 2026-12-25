"use client";

import dynamic from "next/dynamic";
import { useEffect, useEffectEvent, useMemo, useState, useSyncExternalStore } from "react";
import { classes, classCounts, mergeObjects } from "@/app/panels/orbit-field/orbit-field-data";
import type { OrbitGlobeProps } from "@/app/panels/orbit-field/orbit-globe.client";
import { useElementSets } from "@/app/panels/orbit-field/use-element-sets";
import { useOrbitPropagation } from "@/app/panels/orbit-field/use-orbit-propagation";
import { OrbitGlyph } from "@/components/orbit/orbit-glyph";
import type { SetId } from "@/lib/sources/celestrak/sets";
import { useSceneVisit } from "../scene-visit.client";
import styles from "../wall.module.css";

function UnavailableGlobe({ onUnavailable }: OrbitGlobeProps) {
  useEffect(() => { onUnavailable(); }, [onUnavailable]);
  return null;
}

const Globe = dynamic(
  () => import("@/app/panels/orbit-field/orbit-globe.client").catch(() => ({ default: UnavailableGlobe })),
  { ssr: false, loading: () => <p className={styles.globeMessage}>Loading the globe…</p> },
);

// The full active catalog is left out: it is several times larger than these sets
// together, too much to propagate every second on an always-on screen.
const debrisField: SetId[] = [
  "stations", "visual", "fengyun-1c-debris", "iridium-33-debris", "cosmos-2251-debris", "cosmos-1408-debris",
];
const noSelection: number[] = [];
const noPaths: OrbitGlobeProps["paths"] = [];
const ignore = () => {};
const count = new Intl.NumberFormat("en-US");

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
function subscribeReducedMotion(notify: () => void) {
  const media = window.matchMedia(reducedMotionQuery);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}

export function WallOrbitGlobe() {
  const visit = useSceneVisit();
  // Load on the first visit, then keep the scene mounted so an always-on wall
  // doesn't rebuild its WebGL context every loop.
  const [started, setStarted] = useState(visit !== null);
  if (visit !== null && !started) setStarted(true);
  return (
    <div className={styles.globeStage}>
      {started && <DebrisField visit={visit} />}
    </div>
  );
}

function DebrisField({ visit }: { visit: number | null }) {
  const active = visit !== null;
  const reduced = useSyncExternalStore(
    subscribeReducedMotion, () => window.matchMedia(reducedMotionQuery).matches, () => false,
  );
  // A failed globe gets another try on the next loop.
  const [lastVisit, setLastVisit] = useState(visit ?? 0);
  if (visit !== null && visit !== lastVisit) setLastVisit(visit);
  const [failedVisit, setFailedVisit] = useState<number | null>(null);
  const unavailable = failedVisit === lastVisit;

  const { frame, workerError, load, refresh } = useOrbitPropagation(debrisField, !active, reduced);
  const { states, catalog, fetchSet } = useElementSets(debrisField, load, refresh);
  const objects = useMemo(() => mergeObjects(catalog, frame.frames, debrisField).filter((object) =>
    object.position && (object.set !== "stations" || object.class === "station")), [catalog, frame.frames]);

  const retryFailedSets = useEffectEvent(() => {
    for (const set of debrisField) {
      const result = states[set]?.result;
      if (states[set]?.status !== "error" || result?.status !== "error") continue;
      if (Date.parse(result.nextAttemptAt) <= Date.now()) void fetchSet(set);
    }
  });
  useEffect(() => {
    if (active) retryFailedSets();
  }, [active]);

  const loading = debrisField.some((set) => !states[set] || states[set]?.status === "loading");
  const failed = debrisField.filter((set) => states[set]?.status === "error" && !states[set]?.ready);
  const firstError = states[failed[0]]?.result;

  let message: string | null = null;
  if (unavailable) message = "Globe unavailable on this device.";
  else if (workerError) message = "Orbital propagation is unavailable.";
  else if (objects.length === 0) {
    if (loading) message = "Loading orbital elements…";
    else if (firstError?.status === "error") message = firstError.detail;
    else if (frame.frames.some((batch) => batch.failed > 0)) message = "No loaded elements could produce an orbital position.";
    else if (debrisField.some((set) => (states[set]?.ready?.count ?? 0) > 0)) message = "Calculating positions…";
    else message = "No objects in the tracked sets.";
  }

  return (
    <>
      <div className={styles.globeViewport} role="img" data-wall-globe="orbit"
        data-globe-state={message ? "message" : "ready"} data-running={active}
        aria-label="Globe showing stations, bright satellites, and four debris clouds at their computed positions">
        {!unavailable && (
          <Globe objects={objects} paths={noPaths} selected={noSelection} view="leo" reduced={reduced}
            monitorActive={false} paused={!active} spin={!reduced} onSelect={ignore}
            onUnavailable={() => setFailedVisit(lastVisit)} onOverBudget={ignore} />
        )}
        {message && <p className={styles.globeMessage}>{message}</p>}
      </div>
      {objects.length > 0 && !unavailable && (
        <div className={styles.globeCaption}>
          <ul className={styles.globeLegend} aria-label="Objects on the globe">
            {classes.map((kind) => {
              const total = objects.reduce((sum, object) => sum + Number(object.class === kind), 0);
              return total > 0 && (
                <li key={kind}>
                  <span style={{ color: `var(--orbit-${kind})` }}><OrbitGlyph name={kind} /></span>
                  {classCounts[kind]} {count.format(total)}
                </li>
              );
            })}
          </ul>
          <p>
            Stations, brightest satellites, and four debris clouds
            {failed.length > 0 && ` · ${failed.length} of ${debrisField.length} sets unavailable`}
          </p>
        </div>
      )}
    </>
  );
}
