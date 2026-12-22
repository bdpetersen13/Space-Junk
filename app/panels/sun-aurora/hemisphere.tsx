import styles from "./aurora.module.css";

const choices = ["North", "South"] as const;
export type Hemisphere = typeof choices[number];

export function HemisphereControl({ value, onSelect }: { value: Hemisphere; onSelect: (value: Hemisphere) => void }) {
  return (
    <div className={styles.hemispheres} role="group" aria-label="Hemisphere">
      {choices.map((choice) => (
        <button key={choice} type="button" aria-pressed={choice === value} onClick={() => onSelect(choice)}>
          {choice}
        </button>
      ))}
    </div>
  );
}
