import styles from "./console.module.css";

export function StatusChip({ label, level, word }: {
  label: string;
  level: 0 | 1 | 2 | 3 | 4 | 5;
  word?: string;
}) {
  const scale = level === 0 ? "scale-0" : level <= 2 ? "scale-minor" : "scale-strong";
  return <span className={`${styles.statusChip} ${styles[scale]}`}>{label}{word ? ` · ${word}` : ""}</span>;
}
