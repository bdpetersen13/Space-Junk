import styles from "./observatory-background.module.css";

export function ObservatoryBackground() {
  return (
    <div aria-hidden="true" className={styles.backdrop}>
      <div className={styles.sky}>
        <div className={styles.distantStars} />
        <div className={styles.nearStars} />
        <span className={styles.meteor} />
        <span className={styles.meteor} />
        <span className={styles.meteor} />
      </div>
    </div>
  );
}
