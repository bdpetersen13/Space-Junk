"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { OrbitGlyph } from "@/components/orbit/orbit-glyph";
import { useOrbitFieldContext } from "@/components/orbit/orbit-field-context.client";
import type { OrbitClass } from "@/lib/sources/celestrak/compact";
import type { SetId } from "@/lib/sources/celestrak/sets";
import type { OrbitGlobeProps } from "./orbit-globe.client";
import { bands, classes, classCounts, mergeObjects, rounded, setIds, shortUtc, type Band } from "./orbit-field-data";
import { ObjectDetails, type ListedConjunction } from "./object-details.client";
import { ObjectTable } from "./object-table";
import { SetControls, SetNotices } from "./set-controls.client";
import { useElementSets } from "./use-element-sets";
import { useOrbitPropagation } from "./use-orbit-propagation";
import styles from "./orbit-field.module.css";

function UnavailableGlobe({ onUnavailable }: OrbitGlobeProps) {
  useEffect(() => { onUnavailable(); }, [onUnavailable]);
  return null;
}

const Globe = dynamic(
  () => import("./orbit-globe.client").catch(() => ({ default: UnavailableGlobe })),
  { ssr: false, loading: () => <p role="status" className={styles.viewportStatus}>Loading the globe…</p> },
);

function preference(query: string) {
  return {
    subscribe: (notify: () => void) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", notify);
      return () => media.removeEventListener("change", notify);
    },
    read: () => window.matchMedia(query).matches,
  };
}
const desktop = preference("(min-width: 1200px)");
const reducedMotion = preference("(prefers-reduced-motion: reduce)");
const serverPreference = () => false;
const noSelection: number[] = [];

export function OrbitField({ view, conjunctions }: { view: PanelView; conjunctions: Promise<ListedConjunction[] | null> }) {
  const desktopDefault = useSyncExternalStore(desktop.subscribe, desktop.read, serverPreference);
  const reduced = useSyncExternalStore(reducedMotion.subscribe, reducedMotion.read, serverPreference);
  const [enabledOverrides, setEnabledOverrides] = useState<Partial<Record<SetId, boolean>>>({});
  const enabled = useMemo(() => setIds.filter((set) =>
    enabledOverrides[set] ?? (set === "stations" || set === "visual" || (set === "active" && desktopDefault))),
  [desktopDefault, enabledOverrides]);
  const [hidden, setHidden] = useState<OrbitClass[]>([]);
  const [band, setBand] = useState<Band>("all");
  const [viewPreset, setViewPreset] = useState<"leo" | "geo">("leo");
  const [paused, setPaused] = useState(false);
  const [fallback, setFallback] = useState<boolean>();
  const [adaptive, setAdaptive] = useState<"default" | "limited" | "forced">("default");
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState<number | null>(null);
  const [page, setPage] = useState(0);
  const [showTable, setShowTable] = useState(false);
  const [drawerId, setDrawerId] = useState<number | null>(null);
  const [selection, setSelection] = useState<{ ids: number[]; until?: number }>({ ids: noSelection });
  const [cloud, setCloud] = useState<{ set: SetId; inclination: number; sequence: number }>();
  const [highlighted, setHighlighted] = useState<SetId>();
  const [selectionMissing, setSelectionMissing] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const { publish, command } = useOrbitFieldContext();
  const { frame, paths, workerError, load, refresh, requestPath } = useOrbitPropagation(enabled, paused, reduced);
  const selected = selection.until !== undefined && frame.at >= selection.until ? noSelection : selection.ids;
  const { states, catalog, fetchSet } = useElementSets(enabled, load, refresh);
  const objects = useMemo(() => mergeObjects(catalog, frame.frames, enabled), [catalog, frame.frames, enabled]);

  useEffect(() => {
    const task = window.setTimeout(() => {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
      setFallback(!gl);
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    }, 0);
    return () => window.clearTimeout(task);
  }, []);

  useEffect(() => {
    const counts = Object.fromEntries(enabled.flatMap((set) => {
      const data = states[set];
      const batch = frame.frames.find((entry) => entry.set === set);
      if (!data?.ready && data?.status !== "empty") return [];
      return [[set, { count: data.ready?.count ?? 0, failed: batch?.failed ?? 0 }]];
    }));
    publish({
      sets: counts,
      objects: objects.flatMap(({ id, class: kind, set, position }) => position ?
        [{ id, class: kind, set, altitude: position.altitude }] : []),
    });
  }, [objects, enabled, frame.frames, publish, states]);

  const open = useCallback((id: number) => {
    setSelection({ ids: [id] });
    setDrawerId(id);
    setSelectionMissing(false);
  }, []);
  const unavailable = useCallback(() => setFallback(true), []);
  const limitActive = useCallback(() => {
    setAdaptive("limited");
    setEnabledOverrides((current) => ({ ...current, active: false }));
  }, []);

  const runCommand = useEffectEvent((next: NonNullable<typeof command>) => {
    viewport.current?.scrollIntoView({ block: "nearest" });
    if ("ids" in next) {
      const known = next.ids.filter((id) => objects.some((object) => object.id === id));
      setSelection({ ids: known, until: next.until });
      setDrawerId(null);
      setSelectionMissing(known.length < next.ids.length);
      setHighlighted(undefined);
    } else {
      setEnabledOverrides((current) => ({ ...current, [next.set]: true }));
      setCloud(next);
      setHighlighted(next.set);
    }
  });
  useEffect(() => {
    if (!command) return;
    const task = window.setTimeout(() => runCommand(command), 0);
    return () => window.clearTimeout(task);
  }, [command]);

  const cloudReady = cloud !== undefined && states[cloud.set]?.status === "ready";
  useEffect(() => {
    if (!cloud || !cloudReady || reduced) return;
    const task = window.setTimeout(() => setHighlighted(undefined), 3_000);
    return () => window.clearTimeout(task);
  }, [cloud, cloudReady, reduced]);

  const pathSelection = useMemo(() => selected.flatMap((id) => {
    for (const set of enabled) {
      const item = catalog[set]?.get(id);
      if (item) return [item.row];
    }
    return [];
  }), [catalog, enabled, selected]);
  useEffect(() => {
    if (pathSelection.length) requestPath(pathSelection);
  }, [pathSelection, requestPath]);

  const visible = useMemo(() => objects.filter((object) =>
    !hidden.includes(object.class) && (band === "all" || object.band === band) &&
    (object.set !== "stations" || object.class === "station" || selected.includes(object.id))),
  [band, hidden, objects, selected]);
  const matches = useMemo(() => {
    const term = query.trim().toLowerCase();
    return term ? objects.filter(({ id, name }) => name.toLowerCase().includes(term) || String(id).startsWith(term)) : objects;
  }, [objects, query]);
  const now = frame.at;
  const newest = Math.max(...enabled.flatMap((set) => {
    const stamp = states[set]?.ready;
    return stamp ? [Date.parse(stamp.newestEpoch)] : [];
  }));
  const latestTime = Number.isFinite(newest) ? `${shortUtc.format(newest)} UTC` : undefined;
  const loading = enabled.some((set) => !states[set] || states[set]?.status === "loading");
  const calculating = !workerError && enabled.some((set) => {
    const batch = frame.frames.find((entry) => entry.set === set);
    const ready = states[set]?.ready;
    return ready && ready.count !== (batch ? batch.ids.length + batch.failed : 0);
  });
  const hasObjects = objects.some(({ position }) => position);
  const failureCount = frame.frames.filter(({ set }) => enabled.includes(set)).reduce((sum, { failed }) => sum + failed, 0);
  const errored = !loading && (workerError || failureCount > 0 || enabled.some((set) => states[set]?.status === "error"));
  const phase = hasObjects ? "ready" : errored ? "error" : loading || calculating ? "loading" : "empty";
  const counts: Record<OrbitClass, number> = { station: 0, payload: 0, "rocket-body": 0, debris: 0, unknown: 0 };
  for (const object of objects) if (object.position) counts[object.class] += 1;
  const selectedObject = objects.find(({ id }) => id === drawerId);
  const tableVisible = fallback || showTable || query.trim().length > 0;
  const selectedIndex = matches.findIndex(({ id }) => id === cursor);
  const retainingElements = enabled.some((set) => states[set]?.status === "error" && states[set]?.ready);
  const monitorActive = adaptive === "default" && enabled.includes("active") && !!states.active?.ready;

  function moveSearch(event: KeyboardEvent<HTMLInputElement>) {
    if (!matches.length) return;
    if (event.key === "Enter") {
      event.preventDefault();
      open(matches[Math.max(0, selectedIndex)].id);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const index = Math.min(matches.length - 1, Math.max(0, selectedIndex + (event.key === "ArrowDown" ? 1 : -1)));
      setCursor(matches[index].id);
      setPage(Math.floor(index / 25));
      setShowTable(true);
    }
  }

  return (
    <PanelFrame id="orbit-field" state={phase} render={fallback ? "table" : fallback === false ? "globe" : undefined}
      view={view} title="The Junkyard" label="CelesTrak GP" expandedHref="/panels/orbit-field?from=orbit">
      <div className={styles.field}>
        {fallback === false && (
          <div className={styles.viewport} ref={viewport} tabIndex={0} role="region" aria-label="Interactive orbital globe"
            data-worker-ms={frame.tickMs || undefined} data-retained={retainingElements || undefined}
            onKeyDown={(event) => {
              if (event.key === "/") {
                event.preventDefault();
                search.current?.focus();
              }
            }}>
            <Globe objects={visible} paths={paths} selected={selected} view={viewPreset} cloud={cloud} highlighted={highlighted}
              reduced={reduced} monitorActive={monitorActive} onSelect={open} onUnavailable={unavailable} onOverBudget={limitActive} />
            <ul aria-label="Object classes" className={styles.legend}>
              {classes.map((kind) => (
                <li key={kind}>
                  <label>
                    <input type="checkbox" checked={!hidden.includes(kind)} onChange={(event) =>
                      setHidden((current) => event.target.checked ? current.filter((value) => value !== kind) : [...current, kind])} />
                    <span className={styles.swatch} style={{ color: `var(--orbit-${kind})` }}><OrbitGlyph name={kind} /></span>
                    <span>{classCounts[kind]} {rounded.format(counts[kind])}</span>
                  </label>
                </li>
              ))}
            </ul>
            <div className={styles.views} role="group" aria-label="Globe view">
              <button type="button" className={styles.control} aria-pressed={viewPreset === "leo"} onClick={() => {
                setViewPreset("leo"); setCloud(undefined);
              }}>Low Earth orbit</button>
              <button type="button" className={styles.control} aria-pressed={viewPreset === "geo"} onClick={() => {
                setViewPreset("geo"); setCloud(undefined);
              }}>Geostationary belt</button>
            </div>
          </div>
        )}
        <SetControls enabled={enabled} states={states} now={now} toggle={(set) => {
          if (set === "active") setAdaptive("forced");
          setEnabledOverrides((current) => ({ ...current, [set]: !enabled.includes(set) }));
        }} />
        <div className={styles.toolbar}>
          <label className={styles.search}>
            <span>Find a satellite by name or catalog number</span>
            <input type="search" ref={search} value={query} placeholder="Name or NORAD ID"
              onKeyDown={moveSearch} onChange={(event) => {
                setQuery(event.target.value);
                setCursor(null);
                setPage(0);
              }} />
          </label>
          <fieldset className={styles.bands}>
            <legend>Altitude band</legend>
            <div className={styles.controls}>
              {(Object.keys(bands) as Band[]).map((key) =>
                <button type="button" className={styles.control} key={key} aria-pressed={band === key} onClick={() => setBand(key)}>
                  {bands[key]}
                </button>)}
            </div>
          </fieldset>
        </div>
        <SetNotices enabled={enabled} states={states} now={now} offline={phase === "error"}
          retry={(set) => { void fetchSet(set); }} />
        {adaptive === "limited" && !enabled.includes("active") && (
          <div className={styles.notice}>
            <p>Showing stations, brightest, and debris only for smoother motion.</p>
            <button type="button" className={styles.control} onClick={() => {
              setAdaptive("forced");
              setEnabledOverrides((current) => ({ ...current, active: true }));
            }}>Show active satellites</button>
          </div>
        )}
        {selectionMissing && (
          <p role="status" className={styles.notice}>
            Object not in the loaded sets. <a href="https://celestrak.org/SOCRATES/">SOCRATES</a>
          </p>
        )}
        {workerError && <p className={styles.notice} role="alert">Orbital propagation is unavailable.</p>}
        {phase === "error" && failureCount > 0 && !hasObjects && (
          <p className={styles.notice} role="alert">No loaded elements could produce an orbital position.</p>
        )}
        {fallback && <p className={styles.meta}>The interactive globe needs WebGL.</p>}
        {phase === "loading" && <p className={styles.meta} role="status">Loading orbital elements…</p>}
        {phase === "empty" && <p className={styles.meta}>No objects in the enabled sets.</p>}
        {tableVisible && (
          <ObjectTable objects={matches} page={page} cursor={cursor} onPage={setPage} onSelect={open} />
        )}
        <div className={styles.footer}>
          {latestTime && (
            <p className={styles.meta}>
              Positions computed {paused ? "(paused)" : "live"} from orbital elements · Elements updated {latestTime} (CelesTrak)
            </p>
          )}
          <div className={styles.controls}>
            {!fallback && (
              <button type="button" className={styles.control} aria-expanded={showTable} onClick={() => setShowTable(!showTable)}>
                {showTable ? "Hide object table" : "Show object table"}
              </button>
            )}
            {reduced && <button type="button" className={styles.control} onClick={refresh}>Update positions</button>}
            {hasObjects && (
              <button type="button" className={styles.control} aria-pressed={paused} onClick={() => setPaused(!paused)}>
                {paused ? "Resume positions" : "Pause positions"}
              </button>
            )}
          </div>
        </div>
        {selectedObject && (
          <ObjectDetails key={selectedObject.id} object={selectedObject} conjunctions={conjunctions} now={now || Date.parse(selectedObject.row[4])}
            onClose={() => { setDrawerId(null); setSelection({ ids: noSelection }); }} />
        )}
      </div>
    </PanelFrame>
  );
}
