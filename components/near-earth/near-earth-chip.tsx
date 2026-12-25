import styles from "./near-earth-chip.module.css";

export type NearEarthChipKind = "pha" | "unconfirmed" | "est";

const LABELS: Record<NearEarthChipKind, { text: string; title?: string }> = {
  pha: {
    text: "PHA",
    title: "Potentially hazardous asteroid (JPL: Earth MOID ≤ 0.05 au and H ≤ 22)",
  },
  unconfirmed: {
    text: "Unconfirmed",
    title: "Preliminary orbit awaiting confirmation",
  },
  est: {
    text: "est.",
    title: "Estimated from absolute magnitude H assuming albedo 0.05–0.25",
  },
};

export function NearEarthChip({ kind, title }: { kind: NearEarthChipKind; title?: string }) {
  const config = LABELS[kind];
  return (
    <span className={`${styles.chip} ${styles[kind]}`} title={title ?? config.title}>
      {config.text}
    </span>
  );
}
