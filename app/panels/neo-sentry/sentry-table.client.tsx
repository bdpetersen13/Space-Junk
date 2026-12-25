"use client";

import { useState } from "react";
import type { PanelView } from "@/components/dashboard/panel-frame";
import { useNearEarthFocus } from "@/components/near-earth/near-earth-focus.client";
import { SbdbDrawer } from "@/components/near-earth/sbdb-drawer.client";
import { formatSignedDecimal } from "@/lib/sources/jpl/format";
import { formatImpactOdds, isSentryObservationStale, type SentryRow } from "@/lib/sources/jpl/sentry";
import styles from "./neo-sentry.module.css";

function formatRange(range: string): string {
  const parts = range.split("-");
  if (parts.length === 2 && parts[0] === parts[1]) return parts[0]!;
  if (parts.length === 2) return `${parts[0]}–${parts[1]}`;
  return range;
}

function formatDiameter(meters: number | null): string {
  if (meters === null) return "—";
  if (meters >= 1_000) return `${(meters / 1_000).toFixed(2)} km`;
  return `${Math.round(meters).toLocaleString("en-US")} m`;
}

export function SentryTable({
  rows,
  nowMs,
  view,
}: {
  rows: readonly SentryRow[];
  nowMs: number;
  view: PanelView;
}) {
  const expanded = view === "expanded";
  const focus = useNearEarthFocus();
  const [localDes, setLocalDes] = useState<string | null>(null);

  function openObject(des: string) {
    if (focus) focus.openObject(des);
    else setLocalDes(des);
  }

  return (
    <div className={styles.tableWrap}>
      <table className={styles.table} aria-label="Top 10 Sentry objects by cumulative Palermo scale">
        <thead>
          <tr>
            <th scope="col">Object</th>
            <th scope="col">Years</th>
            <th scope="col" className={styles.number}>
              Probability
            </th>
            <th scope="col" className={styles.number}>
              Palermo
            </th>
            {expanded && (
              <th scope="col" className={styles.number}>
                Max PS
              </th>
            )}
            <th scope="col" className={styles.number}>
              Torino
            </th>
            {expanded && (
              <th scope="col" className={styles.number}>
                Diameter
              </th>
            )}
            {expanded && (
              <th scope="col" className={styles.number}>
                Impacts
              </th>
            )}
            {expanded && <th scope="col">Last observed</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const staleObs = isSentryObservationStale(row.lastObs, nowMs);
            return (
              <tr key={row.des}>
                <th scope="row">
                  <button
                    type="button"
                    className={styles.objectButton}
                    onClick={() => openObject(row.des)}
                    title={`Inspect ${row.fullname} in JPL Small-Body Database`}
                  >
                    {expanded ? row.fullname : row.des}
                  </button>
                  {staleObs && <span className={styles.staleNote}>few recent observations</span>}
                </th>
                <td>{formatRange(row.range)}</td>
                <td
                  className={styles.number}
                  title={`Raw cumulative impact probability: ${row.ip}`}
                >
                  {formatImpactOdds(row.ip)}
                </td>
                <td className={styles.number}>{formatSignedDecimal(row.psCum, 2)}</td>
                {expanded && (
                  <td className={styles.number}>{formatSignedDecimal(row.psMax, 2)}</td>
                )}
                <td className={styles.number} data-torino={row.des}>
                  {row.tsMax !== null ? String(row.tsMax) : "—"}
                </td>
                {expanded && <td className={styles.number}>{formatDiameter(row.diameterMeters)}</td>}
                {expanded && (
                  <td className={styles.number}>{row.nImp.toLocaleString("en-US")}</td>
                )}
                {expanded && <td>{row.lastObs}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>

      {!focus && localDes !== null && (
        <SbdbDrawer designation={localDes} onClose={() => setLocalDes(null)} />
      )}
    </div>
  );
}
