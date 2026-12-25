"use client";

import { useEffect, useState } from "react";
import { ObjectDrawer } from "@/components/console/object-drawer.client";
import type { SbdbRecord, SbdbResponse } from "@/lib/sources/jpl/sbdb";
import styles from "./sbdb-drawer.module.css";

function formatDiameter(param: SbdbRecord["diameterKm"]): string | null {
  if (!param) return null;
  const meters = param.value * 1_000;
  const base = meters >= 1_000 ? `${param.value.toFixed(2)} km` : `${Math.round(meters).toLocaleString("en-US")} m`;
  if (param.sigma === null) return base;
  const sigmaText = meters >= 1_000 ? `±${param.sigma.toFixed(2)} km` : `±${Math.round(param.sigma * 1_000)} m`;
  return `${base} (${sigmaText})`;
}

function formatH(param: SbdbRecord["h"]): string {
  if (!param) return "—";
  return param.sigma !== null ? `${param.value} (±${param.sigma})` : String(param.value);
}

function formatObservations(record: SbdbRecord): string {
  const parts: string[] = [];
  if (record.nObsUsed !== null && record.dataArcDays !== null) {
    const days = Math.round(record.dataArcDays);
    parts.push(`${record.nObsUsed.toLocaleString("en-US")} over ${days} ${days === 1 ? "day" : "days"}`);
  } else if (record.nObsUsed !== null) {
    parts.push(`${record.nObsUsed.toLocaleString("en-US")} observations`);
  }
  if (record.lastObs) {
    parts.push(`last ${record.lastObs}`);
  }
  return parts.length > 0 ? parts.join(" · ") : "—";
}

export function SbdbDrawer({ designation, onClose }: { designation: string; onClose: () => void }) {
  const [loaded, setLoaded] = useState<{ designation: string; response: SbdbResponse } | null>(null);
  const response = loaded?.designation === designation ? loaded.response : null;

  useEffect(() => {
    const controller = new AbortController();
    const setResponse = (next: SbdbResponse) => setLoaded({ designation, response: next });
    async function load() {
      try {
        const res = await fetch(`/api/neo/sbdb/${encodeURIComponent(designation)}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          setResponse({
            status: "error",
            kind: "http",
            detail: `Small-Body Database details returned HTTP ${res.status}.`,
            retrievedAt: new Date().toISOString(),
          });
          return;
        }
        const payload: SbdbResponse = await res.json();
        setResponse(payload);
      } catch {
        if (!controller.signal.aborted) {
          setResponse({
            status: "error",
            kind: "request",
            detail: "Could not load Small-Body Database details.",
            retrievedAt: new Date().toISOString(),
          });
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [designation]);

  const title = response?.status === "ready" ? response.data.fullname : designation;
  const record = response?.status === "ready" ? response.data : null;
  const diameterText = record ? formatDiameter(record.diameterKm) : null;

  return (
    <ObjectDrawer title={title} onClose={onClose}>
      {response === null && (
        <p role="status" className={styles.status}>
          Loading Small-Body Database record…
        </p>
      )}
      {response?.status === "empty" && (
        <>
          <p role="status" className={styles.status}>
            {response.detail}
          </p>
          <a
            className={styles.link}
            href={`https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=${encodeURIComponent(designation)}`}
            target="_blank"
            rel="noreferrer"
          >
            Search in JPL Small-Body Database <span aria-hidden="true">↗</span>
          </a>
        </>
      )}
      {response?.status === "error" && (
        <p role="alert" className={styles.status}>
          Small-Body Database unavailable. {response.detail}
        </p>
      )}
      {record && (
        <>
          <p className={styles.lead}>
            {record.orbitClassName ? `${record.orbitClassName}-class` : "Small-body"}{" "}
            {record.neo ? "near-Earth asteroid" : "object"} ·{" "}
            {record.pha ? "Potentially hazardous asteroid (PHA)" : "Not a PHA"}
          </p>
          <dl className={styles.grid}>
            <div>
              <dt>Absolute magnitude H</dt>
              <dd>{formatH(record.h)}</dd>
            </div>
            {diameterText && (
              <div>
                <dt>Measured diameter</dt>
                <dd>{diameterText}</dd>
              </div>
            )}
            <div>
              <dt>Earth MOID</dt>
              <dd>{record.moidAu !== null ? `${record.moidAu} au` : "—"}</dd>
            </div>
            <div>
              <dt>Observations</dt>
              <dd>{formatObservations(record)}</dd>
            </div>
            <div>
              <dt>Orbit solution</dt>
              <dd>{record.orbitId ? `JPL #${record.orbitId}` : "—"}</dd>
            </div>
            {record.orbitClassCode && (
              <div>
                <dt>Orbit class code</dt>
                <dd>{record.orbitClassCode}</dd>
              </div>
            )}
          </dl>
          <a className={styles.link} href={record.jplUrl} target="_blank" rel="noreferrer">
            View in JPL Small-Body Database <span aria-hidden="true">↗</span>
          </a>
        </>
      )}
    </ObjectDrawer>
  );
}
