"use client";

import Image from "next/image";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useSkyLocation } from "@/app/panels/sky-location/location-store.client";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { LocationPrompt } from "@/components/sky/location-prompt.client";
import { useSkyElements } from "@/components/sky/sky-elements-context.client";
import { SkyGlyph } from "@/components/sky/sky-glyph";
import {
  formatDurationSeconds,
  formatLocalClock,
  formatLocalTimeOnly,
  formatPassCountdown,
  formatPassDayWord,
} from "@/components/sky/time-format";
import { lookAnglesToDomePoint } from "@/lib/sources/sky/overhead";
import type { SkyLocation } from "@/lib/sources/sky/location";
import {
  groupStationPasses,
  predictPassBatch,
  prepareSatellites,
  type SkyPassCategory,
  type VisiblePass,
} from "@/lib/sources/sky/passes";
import type { PassesWorkerMessage, PassesWorkerRequest } from "./passes.worker";
import styles from "./sky-passes.module.css";

function PassDomeSketch({ pass }: { pass: VisiblePass }) {
  const cx = 64;
  const cy = 64;
  const radius = 50;

  const polyline = pass.arc
    .map((pt) => {
      const p = lookAnglesToDomePoint(pt.azimuthDeg, pt.elevationDeg);
      return `${(cx + p.x * radius).toFixed(1)},${(cy + p.y * radius).toFixed(1)}`;
    })
    .join(" ");

  const startPt = lookAnglesToDomePoint(pass.startAzimuthDeg, pass.startElevationDeg);
  const peakPt = lookAnglesToDomePoint(pass.peakAzimuthDeg, pass.peakElevationDeg);
  const endPt = lookAnglesToDomePoint(pass.endAzimuthDeg, pass.endElevationDeg);

  return (
    <div className={styles.sketchBox}>
      <svg width="128" height="128" viewBox="0 0 128 128" aria-hidden="true">
        <circle cx={cx} cy={cy} r={radius} fill="#081318" stroke="#36545D" strokeWidth="1.2" />
        <circle
          cx={cx}
          cy={cy}
          r={radius / 2}
          fill="none"
          stroke="#30454B"
          strokeDasharray="2 3"
          strokeWidth="1"
        />
        <text x={cx} y="10" textAnchor="middle" fill="#A2B5BA" fontSize="9">
          N
        </text>
        <text x="8" y={cy + 3} textAnchor="middle" fill="#A2B5BA" fontSize="9">
          E
        </text>
        <text x={cx} y="125" textAnchor="middle" fill="#A2B5BA" fontSize="9">
          S
        </text>
        <text x="120" y={cy + 3} textAnchor="middle" fill="#A2B5BA" fontSize="9">
          W
        </text>
        {polyline && (
          <polyline
            points={polyline}
            fill="none"
            stroke="#68D7DE"
            strokeWidth="2"
            strokeLinecap="round"
          />
        )}
        <circle cx={cx + startPt.x * radius} cy={cy + startPt.y * radius} r="2.8" fill="#91CED3" />
        <circle cx={cx + peakPt.x * radius} cy={cy + peakPt.y * radius} r="3.8" fill="#68D7DE" />
        <circle cx={cx + endPt.x * radius} cy={cy + endPt.y * radius} r="2.8" fill="#91CED3" />
      </svg>
      <div className={styles.sketchMeta}>
        <span>
          Appears: {pass.startCompass.word} ({Math.round(pass.startAzimuthDeg)}°),{" "}
          {Math.round(pass.startElevationDeg)}° high
        </span>
        <span>
          Culminates: {pass.peakCompass.word} ({Math.round(pass.peakAzimuthDeg)}°),{" "}
          {Math.round(pass.peakElevationDeg)}° high
        </span>
        <span>
          Fades: {pass.endCompass.word} ({Math.round(pass.endAzimuthDeg)}°),{" "}
          {Math.round(pass.endElevationDeg)}° high
        </span>
      </div>
    </div>
  );
}

type SetInput = PassesWorkerRequest["sets"][number];

type PassScan = {
  location: SkyLocation;
  inputs: SetInput[];
  passes: VisiblePass[];
  staleExcluded: number;
  // Null once the scan has finished.
  progressText: string | null;
};

const NO_PASSES: VisiblePass[] = [];
const nameList = new Intl.ListFormat("en", { type: "conjunction" });

export function SkyPassesClient({ view = "dashboard" }: { view?: PanelView }) {
  const expanded = view === "expanded";
  const { location } = useSkyLocation();
  const { sets, ensureSet, setHighlightedPass } = useSkyElements();

  const [enabledCategories, setEnabledCategories] = useState<Record<SkyPassCategory, boolean>>({
    stations: true,
    visual: false,
    "last-30-days": false,
  });
  const [scan, setScan] = useState<PassScan | null>(null);
  const [expandedPassKey, setExpandedPassKey] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const requestCounter = useRef(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!document.hidden) setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!location) return;
    if (enabledCategories.stations) ensureSet("stations");
    if (enabledCategories.visual) ensureSet("visual");
    if (enabledCategories["last-30-days"]) ensureSet("last-30-days");
  }, [enabledCategories, ensureSet, location]);

  const activeSetInputs = useMemo(() => {
    const list: SetInput[] = [];
    for (const cat of ["stations", "visual", "last-30-days"] as const) {
      if (!enabledCategories[cat]) continue;
      const state = sets[cat];
      if (state.status === "ready") {
        list.push({ category: cat, rows: state.data.rows });
      }
    }
    return list;
  }, [enabledCategories, sets]);

  const anyEnabledLoading = (["stations", "visual", "last-30-days"] as const).some(
    (cat) => enabledCategories[cat] && (sets[cat].status === "idle" || sets[cat].status === "loading"),
  );

  const currentScan =
    scan !== null && scan.location === location && scan.inputs === activeSetInputs ? scan : null;
  const computing =
    location !== null && activeSetInputs.length > 0 && (!currentScan || currentScan.progressText !== null);
  const progressText = computing ? currentScan?.progressText ?? "Scanning orbital passes…" : null;
  // Keep earlier passes on screen while a filter change recomputes, but never
  // show passes that were computed for a different location.
  const showScan =
    scan !== null && scan.location === location && (activeSetInputs.length > 0 || anyEnabledLoading);
  const scannedPasses = showScan ? scan.passes : NO_PASSES;
  const passes = useMemo(() => groupStationPasses(scannedPasses), [scannedPasses]);
  const staleExcluded = showScan ? scan.staleExcluded : 0;

  // Terminate and restart worker whenever location or active set inputs change
  useEffect(() => {
    if (!location || activeSetInputs.length === 0) return;

    const observer = location;
    const requestId = ++requestCounter.current;
    const startMs = Date.now();
    const maxObjects = window.innerWidth < 768 ? 25 : 50;

    // Compute on the main thread when the worker can't start or crashes, so a
    // worker failure never reads as "no visible passes".
    let fallbackTimer: number | null = null;
    function scheduleInlineScan() {
      if (fallbackTimer !== null) return;
      fallbackTimer = window.setTimeout(() => {
        let excluded = 0;
        const satellites = [];
        for (const item of activeSetInputs) {
          const prep = prepareSatellites(item.rows, item.category, startMs, maxObjects - satellites.length);
          excluded += prep.staleExcluded;
          satellites.push(...prep.valid);
        }
        setScan({
          location: observer,
          inputs: activeSetInputs,
          passes: predictPassBatch(satellites, observer.lat, observer.lon, startMs, 72),
          staleExcluded: excluded,
          progressText: null,
        });
      }, 0);
    }

    let worker: Worker | null = null;
    try {
      worker = new Worker(new URL("./passes.worker.ts", import.meta.url), { type: "module" });
    } catch {
      scheduleInlineScan();
    }

    if (worker) {
      worker.onmessage = ({ data }: MessageEvent<PassesWorkerMessage>) => {
        if (data.requestId !== requestId) return;
        setScan({
          location: observer,
          inputs: activeSetInputs,
          passes: data.passes,
          staleExcluded: data.staleExcluded,
          progressText: data.type === "partial"
            ? `Computed stations (${data.processedObjects}/${data.totalObjects} objects)…`
            : null,
        });
      };
      worker.onerror = scheduleInlineScan;
      const payload: PassesWorkerRequest = {
        requestId,
        lat: observer.lat,
        lon: observer.lon,
        startMs,
        sets: activeSetInputs,
        maxObjects,
      };
      worker.postMessage(payload);
    }

    return () => {
      worker?.terminate();
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
    };
  }, [activeSetInputs, location]);

  function toggleCategory(cat: SkyPassCategory) {
    setEnabledCategories((prev) => {
      const next = { ...prev, [cat]: !prev[cat] };
      if (!next.stations && !next.visual && !next["last-30-days"]) {
        next.stations = true;
      }
      return next;
    });
  }

  const newestEpochIso = useMemo(() => {
    let newest: string | null = null;
    for (const cat of ["stations", "visual", "last-30-days"] as const) {
      if (!enabledCategories[cat]) continue;
      const st = sets[cat];
      if (st.status === "ready" && (!newest || st.data.newestEpoch > newest)) {
        newest = st.data.newestEpoch;
      }
    }
    return newest;
  }, [enabledCategories, sets]);

  const epochAgeDays = useMemo(() => {
    if (!newestEpochIso) return 0;
    const ms = Date.parse(newestEpochIso);
    if (!Number.isFinite(ms)) return 0;
    return Math.floor((nowMs - ms) / 86_400_000);
  }, [newestEpochIso, nowMs]);

  function findPrimaryError() {
    const enabledList = (["stations", "visual", "last-30-days"] as const).filter(
      (cat) => enabledCategories[cat],
    );
    const hasReadyOrEmpty = enabledList.some(
      (cat) => sets[cat].status === "ready" || sets[cat].status === "empty",
    );
    if (hasReadyOrEmpty) return null;
    for (const cat of enabledList) {
      const st = sets[cat];
      if (st.status === "error") return { category: cat, error: st.error };
    }
    return null;
  }
  const primaryError = findPrimaryError();

  const frame = {
    id: "sky-passes",
    title: "Visible passes",
    label: newestEpochIso
      ? `Next 72 h · elements epoch ${newestEpochIso.slice(0, 16).replace("T", " ")} UTC`
      : "Next 72 h · sunlit passes in dark sky",
    expandedHref: "/panels/sky-passes?from=sky",
  };

  if (!location) {
    return (
      <PanelFrame {...frame} state="empty" view={view}>
        <LocationPrompt message="Set your location to predict visible satellite passes." />
      </PanelFrame>
    );
  }

  if (primaryError) {
    const nextAttemptMs = Date.parse(primaryError.error.nextAttemptAt);
    return (
      <PanelFrame {...frame} state="error" view={view}>
        <PanelState
          state="error"
          headingLevel={expanded ? 2 : 3}
          title="Orbital elements unavailable"
          error={{
            status: "error",
            kind: primaryError.error.kind,
            detail: primaryError.error.detail,
          }}
        >
          <form action={() => ensureSet(primaryError.category, true)}>
            <RetryButton
              nextAttemptAt={
                Number.isFinite(nextAttemptMs) && nextAttemptMs > nowMs ? nextAttemptMs : undefined
              }
            />
          </form>
        </PanelState>
      </PanelFrame>
    );
  }

  const isLoading = (anyEnabledLoading || computing) && passes.length === 0;
  const visibleRows = expanded ? passes : passes.slice(0, 10);
  const panelState = isLoading ? "loading" : passes.length > 0 ? "ready" : "empty";
  const firstPass = passes[0];

  return (
    <PanelFrame {...frame} state={panelState} view={view}>
      <div className={styles.body}>
        <div className={styles.controlsBar}>
          <div className={styles.chipGroup} role="group" aria-label="Satellite groups">
            <button
              type="button"
              className={styles.filterChip}
              aria-pressed={enabledCategories.stations}
              onClick={() => toggleCategory("stations")}
            >
              Stations
            </button>
            <button
              type="button"
              className={styles.filterChip}
              aria-pressed={enabledCategories.visual}
              onClick={() => toggleCategory("visual")}
            >
              Brightest (48 h)
            </button>
            <button
              type="button"
              className={styles.filterChip}
              aria-pressed={enabledCategories["last-30-days"]}
              onClick={() => toggleCategory("last-30-days")}
            >
              Recently launched satellites (may appear as a line of dots)
            </button>
          </div>
          {progressText && (
            <span className={styles.progress} role="status">
              {progressText}
            </span>
          )}
        </div>

        {(epochAgeDays > 3 || staleExcluded > 0) && (
          <p className={styles.staleNotice} role="status">
            Orbital data is {Math.max(4, epochAgeDays)} days old; pass times may be off by several
            minutes ({staleExcluded} stale {staleExcluded === 1 ? "object" : "objects"} excluded).
          </p>
        )}

        {passes.length === 0 && !isLoading ? (
          <div className={styles.emptyState} role="status">
            <Image
              className={styles.emptyIcon}
              src="/assets/sky-icons/no-passes.png"
              width={200}
              height={200}
              alt=""
              unoptimized
            />
            <p>
              No visible passes in the next 72 hours from here. Satellites still pass overhead in
              daylight or in Earth&apos;s shadow.
            </p>
          </div>
        ) : passes.length > 0 ? (
          <>
            {firstPass && (
              <p className={styles.nextCountdown}>
                <SkyGlyph name="pass" />
                <span>
                  {formatPassCountdown(firstPass.visibleStartMs, firstPass.visibleEndMs, nowMs)} (
                  {firstPass.name})
                </span>
              </p>
            )}

            <div className={styles.tableWrap}>
              <table className={styles.table} aria-label="Upcoming visible satellite passes">
                <thead>
                  <tr>
                    <th scope="col">Satellite</th>
                    <th scope="col">Day</th>
                    <th scope="col">Visible window</th>
                    <th scope="col">Sky path &amp; peak</th>
                    <th scope="col" className={styles.number}>
                      Duration
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((pass) => {
                    const key = `${pass.id}-${pass.visibleStartMs}`;
                    const isOpen = expandedPassKey === key;
                    const startClock = formatLocalClock(pass.visibleStartMs, true);
                    const endClock = formatLocalClock(pass.visibleEndMs, true);
                    return (
                      <Fragment key={key}>
                        <tr>
                          <th scope="row">
                            <button
                              type="button"
                              className={styles.rowButton}
                              aria-expanded={isOpen}
                              onClick={() => {
                                const nextOpen = isOpen ? null : key;
                                setExpandedPassKey(nextOpen);
                                setHighlightedPass(nextOpen ? pass : null);
                              }}
                            >
                              <SkyGlyph name="visible" />
                              <span>{pass.name}</span>
                            </button>
                            {pass.companions.length > 0 && (
                              <span className={styles.companions}>
                                +{pass.companions.length} docked or alongside
                              </span>
                            )}
                          </th>
                          <td>{formatPassDayWord(pass.visibleStartMs, nowMs)}</td>
                          <td>
                            <span
                              className={styles.timeSpan}
                              title={`${startClock.utcTooltip} → ${endClock.utcTooltip}`}
                            >
                              {formatLocalTimeOnly(pass.visibleStartMs, true)} →{" "}
                              {formatLocalTimeOnly(pass.visibleEndMs, true)}
                            </span>
                          </td>
                          <td>
                            <span
                              title={`${pass.startCompass.word} (${Math.round(pass.startAzimuthDeg)}°) to ${pass.peakCompass.word} (${Math.round(pass.peakAzimuthDeg)}°) to ${pass.endCompass.word} (${Math.round(pass.endAzimuthDeg)}°)`}
                            >
                              {pass.startCompass.abbr} → peak {Math.round(pass.peakElevationDeg)}°
                              high ({pass.peakCompass.abbr}) → {pass.endCompass.abbr}
                            </span>
                          </td>
                          <td className={styles.number}>
                            {formatDurationSeconds(pass.durationSeconds)}
                          </td>
                        </tr>
                        {isOpen && (
                          <tr className={styles.sketchRow}>
                            <td colSpan={5}>
                              <PassDomeSketch pass={pass} />
                              {pass.companions.length > 0 && (
                                <p className={styles.companionList}>
                                  Docked or alongside: {nameList.format(pass.companions)}
                                </p>
                              )}
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <footer className={styles.footerMeta}>
              <span>
                Times accurate to about a minute; satellite positions computed from public orbital
                data.
              </span>
              {!expanded && passes.length > visibleRows.length && (
                <span>Showing 10 of {passes.length} passes</span>
              )}
            </footer>
          </>
        ) : null}
      </div>
    </PanelFrame>
  );
}
