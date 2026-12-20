"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { PanelViewLink } from "@/components/dashboard/panel-view-link.client";
import styles from "./neows.module.css";

export function ApproachPreview({ columns, rows, expandedHref }: {
  columns: ReactNode;
  rows: ReactNode[];
  expandedHref: string;
}) {
  const preview = useRef<HTMLDivElement>(null);
  const table = useRef<HTMLTableElement>(null);
  const footer = useRef<HTMLDivElement>(null);
  const [visibleCount, setVisibleCount] = useState(3);

  useLayoutEffect(() => {
    const area = preview.current;
    const list = table.current;
    const heading = list?.tHead;
    const more = footer.current;
    if (!area || !list || !heading || !more) return;

    const observer = new ResizeObserver(() => {
      const rowHeight = list.tBodies[0]?.rows[0]?.getBoundingClientRect().height;
      if (!rowHeight) return;
      const available = area.getBoundingClientRect().bottom - heading.getBoundingClientRect().bottom;
      if (Math.floor(available / rowHeight) >= rows.length) {
        setVisibleCount(rows.length);
        return;
      }
      const withFooter = available - more.getBoundingClientRect().height;
      setVisibleCount(Math.max(1, Math.floor(withFooter / rowHeight)));
    });
    observer.observe(area);
    observer.observe(list);
    observer.observe(more);
    return () => observer.disconnect();
  }, [rows.length]);

  const remaining = rows.length - visibleCount;
  return (
    <div className={styles.preview} ref={preview}>
      <table className={styles.compactTable} aria-label="Upcoming close approaches" ref={table}>
        <thead>{columns}</thead>
        <tbody>{rows.slice(0, visibleCount)}</tbody>
      </table>
      <div className={styles.previewFooter} ref={footer}>
        {remaining > 0 && (
          <PanelViewLink className={styles.moreLink} href={expandedHref}>
            +{remaining} more in expanded view
          </PanelViewLink>
        )}
      </div>
    </div>
  );
}
