import { MoonPhaseGlyph } from "@/components/sky/sky-glyph";
import { computeSkyCalendar } from "@/lib/sources/sky/calendar";
import { getMoonPhaseSummary } from "@/lib/sources/sky/tonight";
import styles from "../wall.module.css";
import { WallSceneFrame } from "./scene-frame";

const utcDay = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

export async function SkyScene({ now }: { now: Date }) {
  // Strictly location-free for unattended displays (overview/CONTENT.md "Wall mode").
  const moon = getMoonPhaseSummary(now);
  const calendar = computeSkyCalendar(now, null, 60);
  const nextMoons = calendar.events.filter((e) => e.kind === "moon").slice(0, 3);
  const nextShower = calendar.events.find((e) => e.kind === "meteor") ?? null;

  return (
    <WallSceneFrame
      title="Sky"
      kicker="Location-free lunar phase & sky calendar"
      patch="/assets/mission-patches/sky.webp"
      source="astronomy-engine · IMO"
      retrievedAt={now.getTime()}
      state="ready"
    >
      <div className={styles.moonHero}>
        <MoonPhaseGlyph phaseAngleDeg={moon.angleDeg} size={64} />
        <p className={styles.headline}>
          {moon.name} · ~{moon.illuminatedPercent}% lit
        </p>
      </div>

      <div className={styles.gridTwo}>
        <div className={styles.statBox}>
          <p className={styles.statLabel}>Upcoming Moon quarters</p>
          {nextMoons.length > 0 ? (
            <ul className={styles.list}>
              {nextMoons.map((item) => (
                <li key={item.id} className={styles.listRow}>
                  <span>{item.title}</span>
                  <span>{utcDay.format(item.timeMs)} UTC</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.statDetail}>No lunar quarters in window</p>
          )}
        </div>

        <div className={styles.statBox}>
          <p className={styles.statLabel}>Upcoming meteor shower</p>
          {nextShower ? (
            <>
              <p className={styles.statValue}>{nextShower.title}</p>
              <p className={styles.statDetail}>
                {utcDay.format(nextShower.timeMs)} · {nextShower.note}
              </p>
            </>
          ) : (
            <p className={styles.statDetail}>
              No major IMO meteor shower peak in the next 60 days
            </p>
          )}
        </div>
      </div>
    </WallSceneFrame>
  );
}
