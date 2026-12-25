"use client";

import { useState } from "react";
import { LightDayMilestoneChip } from "@/components/deep-space/deep-space-chip";
import {
  formatDistanceAu,
  formatDistanceKm,
  formatLightTime,
  formatTrendText,
  ONE_LIGHT_DAY_AU,
  type SpacecraftDistance,
} from "@/lib/sources/horizons/observer";
import styles from "./distances.module.css";

export type SerializedFleetRow = {
  id: string;
  name: string;
  shortName: string;
  data: SpacecraftDistance | null;
  errorDetail: string | null;
};

const MIN_AU = 0.01;
const MAX_AU = 200;
const LOG_MIN = Math.log10(MIN_AU);
const LOG_SPAN = Math.log10(MAX_AU) - LOG_MIN;

function logPositionPercent(au: number): number {
  const clamped = Math.max(MIN_AU, Math.min(MAX_AU, au));
  return ((Math.log10(clamped) - LOG_MIN) / LOG_SPAN) * 100;
}

const REFERENCE_MARKS = [
  { label: "1 au", detail: "Earth–Sun", au: 1 },
  { label: "~5 au", detail: "Jupiter", au: 5.2 },
  { label: "~39.5 au", detail: "Pluto", au: 39.5 },
  { label: "1 light-day", detail: "173.15 au", au: ONE_LIGHT_DAY_AU },
] as const;

export function FleetDistancesView({ rows }: { rows: readonly SerializedFleetRow[] }) {
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const readyRows = rows.filter((row): row is SerializedFleetRow & { data: SpacecraftDistance } => row.data !== null);

  return (
    <div className={styles.view}>
      <div className={styles.rulerBox} role="group" aria-label="Logarithmic distance scale from 0.01 to 200 astronomical units">
        <div className={styles.rulerTrack}>
          {REFERENCE_MARKS.map((mark) => (
            <div
              key={mark.label}
              className={styles.referenceTick}
              style={{ left: `${logPositionPercent(mark.au)}%` }}
            >
              <span className={styles.tickLine} aria-hidden="true" />
              <span className={styles.tickLabel}>{mark.label}</span>
            </div>
          ))}
          {readyRows.map((row) => {
            const active = highlightedId === row.id;
            return (
              <button
                key={row.id}
                type="button"
                className={active ? `${styles.dotButton} ${styles.dotActive}` : styles.dotButton}
                style={{ left: `${logPositionPercent(row.data.deltaAu)}%` }}
                aria-label={`${row.name}: ${formatDistanceAu(row.data.deltaAu)}, signal travel time ${formatLightTime(row.data.lightTimeSeconds)}`}
                title={`${row.shortName} · ${formatDistanceAu(row.data.deltaAu)}`}
                onMouseEnter={() => setHighlightedId(row.id)}
                onMouseLeave={() => setHighlightedId(null)}
                onFocus={() => setHighlightedId(row.id)}
                onBlur={() => setHighlightedId(null)}
              >
                <span className={styles.dot} aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.tableWrap}>
        <table className={styles.table} aria-label="Spacecraft distances and signal travel times">
          <thead>
            <tr>
              <th scope="col">Spacecraft</th>
              <th scope="col" className={styles.numeric}>Distance from Earth</th>
              <th scope="col" className={styles.numeric}>Signal travel time</th>
              <th scope="col" className={styles.numeric}>Trend</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const active = highlightedId === row.id;
              if (!row.data) {
                return (
                  <tr key={row.id} className={styles.unavailableRow}>
                    <th scope="row">{row.name}</th>
                    <td colSpan={3} className={styles.unavailableCell} title={row.errorDetail ?? undefined}>
                      Unavailable
                    </td>
                  </tr>
                );
              }
              const kmText = formatDistanceKm(row.data.distanceKm);
              return (
                <tr
                  key={row.id}
                  className={active ? styles.activeRow : undefined}
                  onMouseEnter={() => setHighlightedId(row.id)}
                  onMouseLeave={() => setHighlightedId(null)}
                >
                  <th scope="row">
                    <div className={styles.craftCell}>
                      <span>{row.name}</span>
                      {row.data.beyondOneLightDay && <LightDayMilestoneChip />}
                    </div>
                  </th>
                  <td className={styles.numeric} title={kmText}>
                    <span>{formatDistanceAu(row.data.deltaAu)}</span>
                    <span className={styles.kmSubtext}>{kmText}</span>
                  </td>
                  <td className={styles.numeric}>{formatLightTime(row.data.lightTimeSeconds)}</td>
                  <td className={`${styles.numeric} ${styles.trend}`}>
                    {formatTrendText(row.data.trend, row.data.deldotKmPerSec)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
