"use client";

import { Suspense, use, useEffect, useState } from "react";
import { OrbitGlyph } from "@/components/orbit/orbit-glyph";
import { ObjectDrawer } from "@/components/console/object-drawer.client";
import { classify } from "@/lib/sources/celestrak/classify";
import type { SatcatResponse } from "@/lib/sources/celestrak/satcat-csv";
import { elements, epochAge } from "@/lib/sources/orbit/elements";
import { classNames, rounded, utc, type OrbitObject } from "./orbit-field-data";
import styles from "./orbit-field.module.css";

function coordinate(value: number, positive: string, negative: string) {
  return `${Math.abs(value).toFixed(2)}° ${value < 0 ? negative : positive}`;
}

function useSatcat(id: number) {
  const [record, setRecord] = useState<SatcatResponse>();
  useEffect(() => {
    const controller = new AbortController();
    async function getRecord() {
      try {
        const response = await fetch(`/api/orbit/satcat/${id}`, { signal: controller.signal });
        const result: SatcatResponse = response.ok ? await response.json() : {
          status: "error", kind: "http", detail: `Catalog details returned HTTP ${response.status}.`,
          nextAttemptAt: new Date().toISOString(),
        };
        setRecord(result);
      } catch {
        if (!controller.signal.aborted) setRecord({
          status: "error", kind: "request", detail: "Could not load satellite catalog details.",
          nextAttemptAt: new Date().toISOString(),
        });
      }
    }
    void getRecord();
    return () => controller.abort();
  }, [id]);
  return record;
}

export type ListedConjunction = { ids: number[]; tca: number };

function ConjunctionLink({ source, id, now, onClose }: {
  source: Promise<ListedConjunction[] | null>; id: number; now: number; onClose: () => void;
}) {
  const pairs = use(source);
  const count = pairs?.filter(({ ids, tca }) => ids.includes(id) && tca >= now).length;
  return <a href="/consoles/orbit#orbit-conjunctions-heading" onClick={onClose}>
    {count === undefined ? "Conjunction Watch" : `Listed upcoming conjunctions: ${count}`}
  </a>;
}

export function ObjectDetails({ object, now, conjunctions, onClose }: {
  object: OrbitObject; now: number; conjunctions: Promise<ListedConjunction[] | null>; onClose: () => void;
}) {
  const { id, name, position, row } = object;
  const { periodMinutes, perigeeKm, apogeeKm } = elements(row);
  const catalog = useSatcat(id);
  const details = catalog?.status === "ready" ? catalog.data : undefined;
  const objectClass = details?.objectType ? classify(name, object.class, details.objectType) : object.class;
  const values = [
    ["Altitude", position && `${rounded.format(position.altitude)} km`],
    ["Speed", position && `${rounded.format(position.speed)} km/h`],
    ["Latitude", position && coordinate(position.lat, "N", "S")],
    ["Longitude", position && coordinate(position.lng, "E", "W")],
    ["Period", `${rounded.format(periodMinutes)} min`],
    ["Inclination", `${rounded.format(row[7])}°`],
    ["Perigee (computed)", `${rounded.format(perigeeKm)} km`],
    ["Apogee (computed)", `${rounded.format(apogeeKm)} km`],
  ];
  return (
    <ObjectDrawer title={name} onClose={onClose}>
      <p>NORAD {id}{row[2] && ` · ${row[2]}`} · {classNames[objectClass]}</p>
      <dl className={styles.detailGrid}>
        {values.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value ?? "—"}</dd></div>)}
      </dl>
      <p><OrbitGlyph name="epoch" /> Elements epoch <time dateTime={row[4]}>{utc.format(new Date(row[4]))} UTC</time> ({epochAge(now, row[4])})</p>
      {details && (
        <dl className={styles.detailGrid} aria-label="CelesTrak satellite catalog">
          {[
            ["Owner", details.owner], ["Launch date", details.launchDate],
            ["Launch site", details.launchSite], ["Status", details.opsStatus],
          ].filter(([, value]) => value).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
      )}
      {catalog?.status === "error" && <p role="status" className={styles.meta}>Catalog details unavailable. {catalog.detail}</p>}
      <p className={styles.meta}>Orbit prediction shows the next 90 minutes. The dashed line marks the ground track.</p>
      <p className={styles.meta}>Positions are computed from public GP data. Fresh elements are typically accurate within a few kilometers.</p>
      <Suspense fallback={<a href="/consoles/orbit#orbit-conjunctions-heading" onClick={onClose}>Conjunction Watch</a>}>
        <ConjunctionLink source={conjunctions} id={id} now={now} onClose={onClose} />
      </Suspense>
    </ObjectDrawer>
  );
}
