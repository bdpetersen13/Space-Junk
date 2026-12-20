"use client";

import Image from "next/image";
import { Suspense, use, useEffect, useSyncExternalStore } from "react";
import { browser } from "react-dom";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import type { PanelResult } from "@/lib/panel-result";
import { retryIss } from "./actions";
import { IssMap } from "./iss-map.client";
import { issPanelFrame, type IssCoordinates, type IssPosition } from "./telemetry";
import styles from "./iss.module.css";

type Observation = { position: IssPosition; track: readonly IssCoordinates[] };

// Retain public telemetry across the dashboard and expanded client routes.
const noObservations: readonly Observation[] = [];
const noTrack: readonly IssCoordinates[] = [];
let observations = noObservations;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function observe(position: IssPosition, track = noTrack) {
  const previous = observations.at(-1);
  const last = previous?.position;
  if (last?.timestamp && position.timestamp && position.timestamp < last.timestamp) return;
  if (last && position.observedAt < last.observedAt) return;
  if (previous && last?.timestamp === position.timestamp &&
      last.latitude === position.latitude && last.longitude === position.longitude) {
    if (position.observedAt === last.observedAt && (!track.length || previous.track.length)) return;
    observations = [...observations.slice(0, -1), { position, track: track.length ? track : previous.track }];
    listeners.forEach((listener) => listener());
    return;
  }

  const gap = last?.timestamp && position.timestamp
    ? (position.timestamp - last.timestamp) * 1000
    : position.observedAt - (last?.observedAt ?? position.observedAt);
  const recent = gap <= 150_000 ? observations.slice(-7) : noObservations;
  observations = [...recent, { position, track }];
  listeners.forEach((listener) => listener());
}

const altitude = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const wholeNumber = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const localDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
const localTime = new Intl.DateTimeFormat(undefined, {
  hour: "numeric", minute: "2-digit", second: "2-digit", timeZoneName: "short",
});

function LocalTimestamp({ timestamp }: { timestamp: number }) {
  use(browser());
  const instant = new Date(timestamp);
  return (
    <time dateTime={instant.toISOString()} title={localTime.resolvedOptions().timeZone}>
      {localDate.format(instant)}{" "}{localTime.format(instant)}
    </time>
  );
}

function IssHistory({ history, position }: { history: Promise<IssCoordinates[]>; position: IssPosition }) {
  const track = use(history);
  useEffect(() => {
    if (track.length) observe(position, track);
  }, [position, track]);
  return null;
}

function coordinate(value: number | null, positive: string, negative: string) {
  return value === null ? "Unavailable" : `${Math.abs(value).toFixed(2)}° ${value < 0 ? negative : positive}`;
}

function Readout({ position }: { position: IssPosition }) {
  const { latitude, longitude, altitudeKm, velocityKph, footprintDiameterKm, solarLatitude, solarLongitude } = position;
  const values = [
    ["Latitude", coordinate(latitude, "N", "S")],
    ["Longitude", coordinate(longitude, "E", "W")],
    ["Altitude", altitudeKm === null ? "Unavailable" : `${altitude.format(altitudeKm)} km`],
    ["Velocity", velocityKph === null ? "Unavailable" : `${wholeNumber.format(velocityKph)} km/h`],
    ["Footprint diameter", footprintDiameterKm === null ? "Unavailable" : `${wholeNumber.format(footprintDiameterKm)} km`],
    ["Solar latitude", coordinate(solarLatitude, "N", "S")],
    ["Solar longitude", coordinate(solarLongitude, "E", "W")],
  ];
  return (
    <dl className={styles.readout} aria-label="ISS telemetry">
      {values.map(([label, value]) => (
        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
      ))}
      <div>
        <dt>Observed</dt>
        <dd>
          <Suspense fallback={<span aria-hidden="true">—</span>}>
            <LocalTimestamp timestamp={position.observedAt} />
          </Suspense>
        </dd>
      </div>
    </dl>
  );
}

function StateIcon({ kind }: { kind: "signal-loss" | "request-failed" }) {
  return <Image className={styles.stateIcon} src={`/assets/iss-icons/iss-marker-${kind}@2x.png`} alt="" width={32} height={32} unoptimized />;
}

export function IssTracker({ result, view, history }: {
  result: PanelResult<IssPosition>;
  view: PanelView;
  history: Promise<IssCoordinates[]> | null;
}) {
  const recent = useSyncExternalStore(subscribe, () => observations, () => noObservations);
  const current = result.status === "ready" ? result.data : null;

  useEffect(() => {
    if (current) observe(current);
  }, [current]);

  const last = result.status === "empty" ? recent.at(-1) : undefined;
  const position = current ?? last?.position;
  const state = position ? "ready" : result.status;
  const lastKnownAt = last ? (last.position.timestamp === null ? last.position.observedAt : last.position.timestamp * 1000) : null;
  let track = noTrack;
  if (last) {
    const seed = recent.findLastIndex((sample) => sample.track.length > 0);
    track = [
      ...(recent[seed]?.track ?? noTrack),
      ...recent.slice(Math.max(seed, 0)).map((sample) => sample.position),
    ];
  }

  return (
    <PanelFrame {...issPanelFrame} view={view} state={state}>
      {current && history && <Suspense fallback={null}><IssHistory history={history} position={current} /></Suspense>}
      {result.status === "error" ? (
        <PanelState state="error" title="Connection failed" error={result} icon={<StateIcon kind="request-failed" />} headingLevel={view === "expanded" ? 2 : 3}>
          <form action={retryIss}><RetryButton /></form>
        </PanelState>
      ) : position ? (
        <div className={styles.tracker} data-freshness={last ? "stale" : "live"}>
          <div className={styles.viewport}>
            <IssMap position={position} stale={Boolean(last)} track={track} />
            {!last && position.footprintDiameterKm !== null && (
              <p className={styles.legend}><span aria-hidden="true" /> Ground coverage</p>
            )}
          </div>
          <div className={styles.telemetry}>
            {lastKnownAt !== null ? (
              <div className={styles.signalLoss} role="status">
                <StateIcon kind="signal-loss" />
                <div>
                  <p className={styles.signalTitle}>Signal lost</p>
                  <p>Out of tracking range</p>
                  <p className={styles.timestamp}>
                    Last known
                    <Suspense fallback={<span aria-hidden="true"> —</span>}>
                      <LocalTimestamp timestamp={lastKnownAt} />
                    </Suspense>
                  </p>
                </div>
              </div>
            ) : (
              <p className={styles.live}>
                <span className={styles.liveLabel}>Live</span>
                <span>{position.visibility === "daylight" ? "Daylight" : position.visibility === "eclipsed" ? "Eclipsed" : "Visibility unavailable"}</span>
              </p>
            )}
            <Readout position={position} />
          </div>
        </div>
      ) : (
        <PanelState state="empty" title="No position" detail="Out of tracking range" icon={<StateIcon kind="signal-loss" />} headingLevel={view === "expanded" ? 2 : 3} />
      )}
    </PanelFrame>
  );
}
