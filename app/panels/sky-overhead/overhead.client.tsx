"use client";

import { useEffect, useMemo, useState } from "react";
import { useSkyLocation } from "@/app/panels/sky-location/location-store.client";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { LocationPrompt } from "@/components/sky/location-prompt.client";
import { useSkyElements } from "@/components/sky/sky-elements-context.client";
import { SkyGlyph } from "@/components/sky/sky-glyph";
import { lookAnglesToDomePoint } from "@/lib/sources/sky/overhead";
import { computeOverheadSatellites } from "@/lib/sources/sky/passes";
import { buildMoonPhaseLitPath, getSkyBodiesAboveHorizon } from "@/lib/sources/sky/tonight";
import styles from "./sky-overhead.module.css";

export function SkyOverheadClient({ view = "dashboard" }: { view?: PanelView }) {
  const expanded = view === "expanded";
  const { location } = useSkyLocation();
  const { sets, ensureSet, highlightedPass } = useSkyElements();

  const [reducedMotion, setReducedMotion] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!location) return;
    ensureSet("stations");
    ensureSet("visual");
    ensureSet("last-30-days");
  }, [ensureSet, location]);

  useEffect(() => {
    if (!location) return;
    const intervalMs = reducedMotion ? 10_000 : 1_000;
    const timer = window.setInterval(() => {
      if (!document.hidden) setNowMs(Date.now());
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [location, reducedMotion]);

  const readyRows = useMemo(() => {
    return {
      stations: sets.stations.status === "ready" ? sets.stations.data.rows : undefined,
      visual: sets.visual.status === "ready" ? sets.visual.data.rows : undefined,
      "last-30-days": sets["last-30-days"].status === "ready" ? sets["last-30-days"].data.rows : undefined,
    };
  }, [sets]);

  const allFailed =
    sets.stations.status === "error" &&
    sets.visual.status === "error" &&
    sets["last-30-days"].status === "error";

  const stillInitialLoading =
    !readyRows.stations &&
    !readyRows.visual &&
    !readyRows["last-30-days"] &&
    (sets.stations.status === "idle" ||
      sets.stations.status === "loading" ||
      sets.visual.status === "loading");

  const satellites = useMemo(() => {
    if (!location) return [];
    return computeOverheadSatellites(readyRows, location.lat, location.lon, nowMs);
  }, [location, nowMs, readyRows]);

  const skyBodies = useMemo(() => {
    if (!location) return { planets: [], moon: null };
    return getSkyBodiesAboveHorizon(location.lat, location.lon, new Date(nowMs));
  }, [location, nowMs]);

  const frame = {
    id: "sky-overhead",
    title: "Overhead now",
    label: reducedMotion ? "Sky dome · updates every 10 s" : "Live sky dome · N up, E left",
    expandedHref: "/panels/sky-overhead?from=sky",
  };

  if (!location) {
    return (
      <PanelFrame {...frame} state="empty" view={view}>
        <LocationPrompt message="Set your location to see satellites overhead right now." />
      </PanelFrame>
    );
  }

  if (allFailed && sets.stations.status === "error") {
    const err = sets.stations.error;
    const nextAttemptMs = Date.parse(err.nextAttemptAt);
    return (
      <PanelFrame {...frame} state="error" view={view}>
        <PanelState
          state="error"
          headingLevel={expanded ? 2 : 3}
          title="Overhead orbital data unavailable"
          error={{ status: "error", kind: err.kind, detail: err.detail }}
        >
          <form
            action={() => {
              ensureSet("stations", true);
              ensureSet("visual", true);
              ensureSet("last-30-days", true);
            }}
          >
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

  const cx = 120;
  const cy = 120;
  const R = 96;

  const highlightedPolyline = highlightedPass
    ? highlightedPass.arc
        .map((pt) => {
          const p = lookAnglesToDomePoint(pt.azimuthDeg, pt.elevationDeg);
          return `${(cx + p.x * R).toFixed(1)},${(cy + p.y * R).toFixed(1)}`;
        })
        .join(" ")
    : null;

  const moonPt = skyBodies.moon
    ? lookAnglesToDomePoint(skyBodies.moon.azimuthDeg, skyBodies.moon.altitudeDeg)
    : null;
  const moonMx = moonPt ? cx + moonPt.x * R : 0;
  const moonMy = moonPt ? cy + moonPt.y * R : 0;
  const moonLitPath = skyBodies.moon
    ? buildMoonPhaseLitPath(skyBodies.moon.phase.angleDeg, moonMx, moonMy, 5.5)
    : null;

  const visibleList = expanded ? satellites : satellites.slice(0, 14);

  return (
    <PanelFrame {...frame} state={stillInitialLoading ? "loading" : "ready"} view={view}>
      <div className={styles.body}>
        <div className={styles.domeWrap}>
          <svg
            className={styles.domeSvg}
            viewBox="0 0 240 240"
            aria-hidden="true"
          >
            <circle cx={cx} cy={cy} r={R} fill="#071217" stroke="#36545D" strokeWidth="1.5" />
            <circle
              cx={cx}
              cy={cy}
              r={(R * 2) / 3}
              fill="none"
              stroke="#30454B"
              strokeDasharray="3 4"
              strokeWidth="1"
            />
            <circle
              cx={cx}
              cy={cy}
              r={R / 3}
              fill="none"
              stroke="#30454B"
              strokeDasharray="3 4"
              strokeWidth="1"
            />
            <line x1={cx} y1={cy - R} x2={cx} y2={cy + R} stroke="#30454B" strokeOpacity="0.45" />
            <line x1={cx - R} y1={cy} x2={cx + R} y2={cy} stroke="#30454B" strokeOpacity="0.45" />

            <text x={cx} y="16" textAnchor="middle" fill="#A8BDC3" fontSize="11" fontWeight="500">
              N
            </text>
            <text x="12" y={cy + 4} textAnchor="middle" fill="#A8BDC3" fontSize="11" fontWeight="500">
              E
            </text>
            <text x={cx} y="234" textAnchor="middle" fill="#A8BDC3" fontSize="11" fontWeight="500">
              S
            </text>
            <text x="228" y={cy + 4} textAnchor="middle" fill="#A8BDC3" fontSize="11" fontWeight="500">
              W
            </text>

            {highlightedPolyline && (
              <polyline
                points={highlightedPolyline}
                fill="none"
                stroke="#68D7DE"
                strokeWidth="1.8"
                strokeDasharray="4 3"
              />
            )}

            {skyBodies.planets.map((planet) => {
              const p = lookAnglesToDomePoint(planet.azimuthDeg, planet.altitudeDeg);
              const px = cx + p.x * R;
              const py = cy + p.y * R;
              return (
                <g key={planet.name}>
                  <circle cx={px} cy={py} r="2.8" fill="#E3BD86" />
                  <text x={px + 5} y={py + 3} fill="#E3BD86" fontSize="9">
                    {planet.name}
                  </text>
                </g>
              );
            })}

            {skyBodies.moon && moonPt && (
              <g>
                <circle
                  cx={moonMx}
                  cy={moonMy}
                  r="5.5"
                  fill="#0A181E"
                  stroke="#E5EFF1"
                  strokeWidth="1.1"
                />
                {moonLitPath && <path d={moonLitPath} fill="#E5EFF1" />}
              </g>
            )}

            {satellites.map((sat) => {
              const p = lookAnglesToDomePoint(sat.azimuthDeg, sat.elevationDeg);
              const sx = cx + p.x * R;
              const sy = cy + p.y * R;
              const color = sat.isStation ? "#68D7DE" : "#91CED3";
              const r = sat.isStation ? 4.4 : 2.8;
              return (
                <g key={sat.id}>
                  {sat.isStation && (
                    <circle
                      cx={sx}
                      cy={sy}
                      r="7.4"
                      fill="none"
                      stroke="#68D7DE"
                      strokeOpacity="0.45"
                      strokeWidth="1.1"
                    />
                  )}
                  <circle
                    cx={sx}
                    cy={sy}
                    r={r}
                    fill={sat.sunlit ? color : "#071217"}
                    stroke={color}
                    strokeWidth="1.4"
                  />
                </g>
              );
            })}
          </svg>

          <div className={styles.legend}>
            <span className={styles.legendItem}>
              <span className={styles.dotSolid} aria-hidden="true" /> Sunlit
            </span>
            <span className={styles.legendItem}>
              <span className={styles.dotOutline} aria-hidden="true" /> Eclipsed
            </span>
          </div>
        </div>

        <div className={styles.listPane}>
          {satellites.length === 0 ? (
            <p className={styles.emptySky} role="status">
              No tracked satellites above your horizon right now.
            </p>
          ) : (
            <>
              <p className={styles.headline}>
                Overhead now: {satellites.length}{" "}
                {satellites.length === 1 ? "satellite" : "satellites"}
              </p>
              <ul className={styles.satList} aria-label="Satellites currently above your horizon">
                {visibleList.map((sat) => (
                  <li key={sat.id} className={styles.satItem}>
                    <span
                      className={
                        sat.isStation ? `${styles.satName} ${styles.stationName}` : styles.satName
                      }
                    >
                      <SkyGlyph name={sat.sunlit ? "visible" : "eclipsed"} />
                      <span>{sat.name}</span>
                    </span>
                    <span
                      className={styles.satMeta}
                      title={`${sat.compass.word} (azimuth ${Math.round(sat.azimuthDeg)}°), range ${Math.round(sat.rangeKm).toLocaleString("en-US")} km`}
                    >
                      {Math.round(sat.elevationDeg)}° high in the {sat.compass.abbr} (
                      {sat.sunlit ? "sunlit" : "eclipsed"})
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}

          {(skyBodies.moon || skyBodies.planets.length > 0) && (
            <p className={styles.celestialSummary}>
              {skyBodies.moon
                ? `Moon ${Math.round(skyBodies.moon.altitudeDeg)}° high in the ${skyBodies.moon.compass.abbr}`
                : ""}
              {skyBodies.moon && skyBodies.planets.length > 0 ? " · " : ""}
              {skyBodies.planets.length > 0
                ? `Planets up: ${skyBodies.planets
                    .map((pl) => `${pl.name} (${Math.round(pl.altitudeDeg)}° ${pl.compass.abbr})`)
                    .join(", ")}`
                : ""}
            </p>
          )}
        </div>
      </div>
    </PanelFrame>
  );
}
