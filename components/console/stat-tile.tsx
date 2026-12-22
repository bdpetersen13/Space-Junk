import type { ReactNode } from "react";
import styles from "./stat-tile.module.css";

export function StatTile({ label, value, summary, icon }: {
  label: string;
  value: ReactNode;
  summary?: string;
  icon?: ReactNode;
}) {
  return (
    <dl className={styles.tile}>
      <dt>{icon}{label}</dt>
      <dd>{value}{summary && <span className="sr-only"> · {summary}</span>}</dd>
    </dl>
  );
}
