"use client";

import { useMemo, useState } from "react";
import type { PanelView } from "@/components/dashboard/panel-frame";
import { NearEarthChip } from "@/components/near-earth/near-earth-chip";
import { NearEarthGlyph } from "@/components/near-earth/near-earth-glyph";
import { useNearEarthFocus } from "@/components/near-earth/near-earth-focus.client";
import { SbdbDrawer } from "@/components/near-earth/sbdb-drawer.client";
import type { ScoutObject } from "@/lib/sources/jpl/scout";
import styles from "./neo-scout.module.css";

export function ScoutTable({
  count,
  lastRun,
  objects,
  view,
}: {
  count: number;
  lastRun: string | null;
  objects: readonly ScoutObject[];
  view: PanelView;
}) {
  const expanded = view === "expanded";
  const [showAll, setShowAll] = useState(false);
  const [localDes, setLocalDes] = useState<string | null>(null);
  const focus = useNearEarthFocus();

  const visible = useMemo(() => {
    const filtered = showAll ? objects : objects.filter((item) => item.neoScore >= 50);
    return expanded ? filtered : filtered.slice(0, 10);
  }, [expanded, objects, showAll]);

  function openObject(name: string) {
    if (focus) focus.openObject(name);
    else setLocalDes(name);
  }

  return (
    <div className={styles.body}>
      <div className={styles.headerMeta}>
        <p className={styles.metric}>
          <NearEarthGlyph name="discovery" className={styles.glyph} />
          <span>
            {count.toLocaleString("en-US")}{" "}
            {count === 1 ? "object" : "objects"} awaiting confirmation on the Minor Planet Center&apos;s NEO
            Confirmation Page
          </span>
        </p>
        {lastRun && <span className={styles.runStamp}>Scout run {lastRun}</span>}
      </div>

      <div className={styles.banner}>
        <NearEarthChip kind="unconfirmed" />
        <span>Unconfirmed: these orbits are preliminary and often change or disappear.</span>
      </div>

      <div className={styles.controls}>
        <span className={styles.filterNote}>
          {showAll ? "Showing all candidates" : "Showing NEO score ≥ 50"}
        </span>
        {objects.length > 0 && (
          <button
            type="button"
            className={styles.toggleButton}
            aria-pressed={showAll}
            onClick={() => setShowAll((prev) => !prev)}
          >
            {showAll ? "Filter ≥ 50" : "Show all"}
          </button>
        )}
      </div>

      {visible.length === 0 ? (
        <p className={styles.emptyFilter} role="status">
          No high-likelihood NEO candidates right now.
        </p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table} aria-label="Unconfirmed Scout NEO Confirmation Page candidates">
            <thead>
              <tr>
                <th scope="col">Candidate</th>
                <th scope="col" className={styles.number}>
                  NEO
                </th>
                <th scope="col" className={styles.number}>
                  PHA
                </th>
                <th scope="col" className={styles.number}>
                  H
                </th>
                <th scope="col" className={styles.number}>
                  Obs
                </th>
                <th scope="col" className={styles.number}>
                  Arc
                </th>
                {expanded && (
                  <th scope="col" className={styles.number}>
                    Rating
                  </th>
                )}
                <th
                  scope="col"
                  className={styles.number}
                  title="Approximate close-approach distance in lunar distances (LD)"
                >
                  CA (LD)
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((obj) => (
                <tr key={obj.objectName}>
                  <th scope="row">
                    <button
                      type="button"
                      className={styles.objectButton}
                      onClick={() => openObject(obj.objectName)}
                    >
                      {obj.objectName}
                    </button>
                  </th>
                  <td className={styles.number}>{Math.round(obj.neoScore)}</td>
                  <td className={styles.number}>
                    {obj.phaScore !== null ? Math.round(obj.phaScore) : "—"}
                  </td>
                  <td className={styles.number}>{obj.h !== null ? obj.h.toFixed(1) : "—"}</td>
                  <td className={styles.number}>{obj.nObs}</td>
                  <td className={styles.number}>
                    {obj.arcDays !== null ? `${obj.arcDays} d` : "—"}
                  </td>
                  {expanded && (
                    <td className={styles.number}>
                      {obj.rating !== null ? obj.rating : "—"}
                    </td>
                  )}
                  <td className={styles.number}>
                    {obj.caDistLd !== null ? `${obj.caDistLd.toFixed(1)} LD` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className={styles.unitCaption}>
            CA (LD): approximate close approach in lunar distances (LD).
          </p>
        </div>
      )}

      {!focus && localDes !== null && (
        <SbdbDrawer designation={localDes} onClose={() => setLocalDes(null)} />
      )}
    </div>
  );
}
