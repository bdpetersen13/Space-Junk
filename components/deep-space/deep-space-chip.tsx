import { DeepSpaceGlyph } from "./deep-space-glyph";
import styles from "./deep-space-ui.module.css";

export function FirstLightChip() {
  return (
    <span className={`${styles.chip} ${styles.firstLight}`}>
      <DeepSpaceGlyph name="telescope" />
      First light
    </span>
  );
}

export function LightDayMilestoneChip() {
  return (
    <span className={`${styles.chip} ${styles.milestone}`}>
      <DeepSpaceGlyph name="milestone" />
      Beyond one light-day
    </span>
  );
}

export function BandChip({ band }: { band: string }) {
  return <span className={`${styles.chip} ${styles.band}`}>{band}-band</span>;
}
