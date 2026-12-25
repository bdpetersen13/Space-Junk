"use client";

import { useMemo, useState } from "react";
import type { PanelView } from "@/components/dashboard/panel-frame";
import { PanelViewLink } from "@/components/dashboard/panel-view-link.client";
import { NearEarthChip } from "@/components/near-earth/near-earth-chip";
import { useNearEarthFocus } from "@/components/near-earth/near-earth-focus.client";
import { SbdbDrawer } from "@/components/near-earth/sbdb-drawer.client";
import type { CadApproach } from "@/lib/sources/jpl/cad";
import { formatApproxUtc, formatCadSize, formatDistanceKm, formatDistanceLd } from "@/lib/sources/jpl/format";
import styles from "./neows.module.css";

type SortKey = "date" | "distance";

const speedFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const ldRangeFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function ApproachTable({
  approaches,
  phaAvailable,
  view,
  expandedHref,
}: {
  approaches: CadApproach[];
  phaAvailable: boolean;
  view: PanelView;
  expandedHref: string;
}) {
  const expanded = view === "expanded";
  const [sortBy, setSortBy] = useState<SortKey>("date");
  const [localSelectedDes, setLocalSelectedDes] = useState<string | null>(null);
  const focus = useNearEarthFocus();

  const nearestInTimeDes = useMemo(() => {
    let earliest: CadApproach | undefined;
    for (const item of approaches) {
      if (!earliest || item.tdbMs < earliest.tdbMs) {
        earliest = item;
      }
    }
    return earliest?.des ?? null;
  }, [approaches]);

  const sorted = useMemo(() => {
    const copy = [...approaches];
    if (sortBy === "distance") {
      copy.sort((a, b) => a.distAu - b.distAu || a.tdbMs - b.tdbMs);
    } else {
      copy.sort((a, b) => a.tdbMs - b.tdbMs || a.distAu - b.distAu);
    }
    return copy;
  }, [approaches, sortBy]);

  const visibleRows = expanded ? sorted : sorted.slice(0, 5);
  const remaining = sorted.length - visibleRows.length;

  function openObject(des: string) {
    if (focus) {
      focus.openObject(des);
    } else {
      setLocalSelectedDes(des);
    }
  }

  return (
    <div className={styles.tableWrap}>
      <table
        className={expanded ? styles.expandedTable : styles.compactTable}
        aria-label="Upcoming close approaches within 10 lunar distances"
      >
        <thead>
          <tr>
            <th scope="col">Object</th>
            <th scope="col" aria-sort={sortBy === "date" ? "ascending" : "none"}>
              <button
                type="button"
                className={styles.sortButton}
                data-active={sortBy === "date" || undefined}
                onClick={() => setSortBy("date")}
              >
                Date (≈UTC)
              </button>
            </th>
            <th
              scope="col"
              className={styles.number}
              aria-sort={sortBy === "distance" ? "ascending" : "none"}
            >
              <button
                type="button"
                className={`${styles.sortButton} ${styles.sortRight}`}
                data-active={sortBy === "distance" || undefined}
                onClick={() => setSortBy("distance")}
              >
                Distance
              </button>
            </th>
            {expanded && (
              <th scope="col" className={styles.number}>
                Min–max (3σ)
              </th>
            )}
            <th scope="col" className={styles.number}>
              Speed
            </th>
            {expanded && (
              <th scope="col" className={styles.number}>
                v<sub>∞</sub>
              </th>
            )}
            {expanded && (
              <th scope="col" className={styles.number}>
                Time ±
              </th>
            )}
            <th scope="col" className={styles.number}>
              Size
            </th>
          </tr>
        </thead>
        <tbody>
          {visibleRows.map((row) => {
            const isNearest = row.des === nearestInTimeDes;
            const isHovered = focus?.hoveredDes === row.des;
            const ldText = formatDistanceLd(row.distLd);
            const kmText = formatDistanceKm(row.distKm);
            const rangeText = `${ldRangeFormatter.format(row.distMinLd)}–${ldRangeFormatter.format(row.distMaxLd)} LD`;
            const distanceTooltip = `${ldText}, range ${rangeText} (${formatDistanceKm(row.distMinKm)}–${formatDistanceKm(row.distMaxKm)})`;
            const tdbTooltip = `JPL reports TDB (${row.cdTdb} TDB), about 69 seconds ahead of UTC.`;
            const sizeText = formatCadSize(row.size);
            const sizeTooltip =
              row.size.kind === "measured"
                ? `Measured diameter from JPL Small-Body Database (H ${row.h}).`
                : `Estimated from absolute magnitude H ${row.h}, assuming albedo 0.05–0.25.`;

            return (
              <tr
                key={`${row.des}-${row.cdTdb}`}
                className={isHovered ? styles.hoveredRow : undefined}
                data-neo-des={row.des}
                onMouseEnter={() => focus?.setHoveredDes(row.des)}
                onMouseLeave={() => focus?.setHoveredDes(null)}
              >
                <th scope="row">
                  <div className={styles.objectCell}>
                    <button
                      type="button"
                      className={styles.objectButton}
                      onClick={() => openObject(row.des)}
                      onFocus={() => focus?.setHoveredDes(row.des)}
                      onBlur={() => focus?.setHoveredDes(null)}
                      title={`Inspect ${row.fullname} in JPL Small-Body Database`}
                    >
                      {isNearest && <span className={styles.nearestDot} aria-hidden="true" />}
                      <span className={expanded ? undefined : styles.compactName}>
                        {expanded ? row.fullname : row.des}
                      </span>
                    </button>
                    {phaAvailable && row.pha === true && <NearEarthChip kind="pha" />}
                  </div>
                </th>
                <td>
                  {expanded && <span className={styles.mobileLabel} aria-hidden="true">Date (≈UTC)</span>}
                  <time
                    dateTime={new Date(row.approxUtcMinuteMs).toISOString()}
                    title={tdbTooltip}
                    className={styles.approxUtc}
                  >
                    {formatApproxUtc(row.approxUtcMinuteMs)}
                  </time>
                </td>
                <td className={styles.number} title={distanceTooltip}>
                  {expanded && <span className={styles.mobileLabel} aria-hidden="true">Distance</span>}
                  <span>
                    {row.wideUncertainty ? `${ldText} ±` : ldText}
                  </span>
                  <span className={styles.subValue}>{kmText}</span>
                </td>
                {expanded && (
                  <td className={styles.number}>
                    <span className={styles.mobileLabel} aria-hidden="true">Min–max (3σ)</span>
                    {rangeText}
                  </td>
                )}
                <td className={styles.number}>
                  {expanded && <span className={styles.mobileLabel} aria-hidden="true">Speed</span>}
                  {speedFormatter.format(row.vRelKmS)} km/s
                </td>
                {expanded && (
                  <td className={styles.number}>
                    <span className={styles.mobileLabel} aria-hidden="true">v∞</span>
                    {speedFormatter.format(row.vInfKmS)} km/s
                  </td>
                )}
                {expanded && (
                  <td className={styles.number}>
                    <span className={styles.mobileLabel} aria-hidden="true">Time uncertainty</span>
                    {row.tSigmaF}
                  </td>
                )}
                <td className={styles.number} title={sizeTooltip}>
                  {expanded && <span className={styles.mobileLabel} aria-hidden="true">Size</span>}
                  <span className={styles.sizeCell}>
                    <span>{sizeText}</span>
                    {row.size.kind === "estimated" ? (
                      <NearEarthChip kind="est" title={sizeTooltip} />
                    ) : (
                      <span className={styles.measuredTag}>measured</span>
                    )}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <footer className={styles.tableFooter}>
        <span className={styles.unitCaption}>1 lunar distance (LD) = 384,400 km</span>
        {!phaAvailable && <span className={styles.phaUnavailable}>PHA flags unavailable</span>}
        {!expanded && remaining > 0 && (
          <PanelViewLink className={styles.moreLink} href={expandedHref}>
            +{remaining} more in expanded view
          </PanelViewLink>
        )}
      </footer>

      {!focus && localSelectedDes !== null && (
        <SbdbDrawer designation={localSelectedDes} onClose={() => setLocalSelectedDes(null)} />
      )}
    </div>
  );
}
