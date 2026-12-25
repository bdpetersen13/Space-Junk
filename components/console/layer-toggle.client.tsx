"use client";

import { useId, type ReactNode } from "react";
import styles from "./layer-toggle.module.css";

export function LayerToggle({ name, source, freshness, checked, onChange, feedback }: {
  name: string;
  source: string;
  freshness?: ReactNode;
  checked: boolean;
  onChange(checked: boolean): void;
  feedback?: ReactNode;
}) {
  const statusId = useId();
  return (
    <li className={styles.item}>
      <label className={styles.toggle}>
        <input type="checkbox" checked={checked} aria-label={name} aria-describedby={statusId}
          onChange={(event) => onChange(event.target.checked)} />
        <span>
          <span className={styles.name}>{name}</span>
          <span className={styles.source}>{source}</span>
        </span>
      </label>
      <div className={styles.status} id={statusId}>
        {freshness}
        {feedback}
      </div>
    </li>
  );
}
