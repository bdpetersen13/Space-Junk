import { statusToneByAbbrev, type StatusTone } from "@/lib/sources/ll2/enums";
import { eventTypeGlyphName, LaunchesGlyph } from "./launches-glyph";
import styles from "./launches-ui.module.css";

export function LaunchStatusChip({ label, tone }: { label: string; tone?: StatusTone }) {
  const resolvedTone = tone ?? statusToneByAbbrev(label);
  return (
    <span className={`${styles.chip} ${styles[`tone-${resolvedTone}`]}`}>
      {label}
    </span>
  );
}

export function WebcastLiveChip() {
  return (
    <span className={`${styles.chip} ${styles["tone-accent"]} ${styles.liveChip}`}>
      <span className={styles.liveDot} aria-hidden="true" />
      Webcast live
    </span>
  );
}

export function EventTypeChip({ type }: { type: string }) {
  return (
    <span className={`${styles.chip} ${styles.typeChip}`}>
      <LaunchesGlyph name={eventTypeGlyphName(type)} />
      {type}
    </span>
  );
}
