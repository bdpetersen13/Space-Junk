import { getDsnNow } from "@/lib/server/sources/dsn";
import { getVoyager1Distance } from "@/lib/server/sources/horizons";
import { classifyDishTargets, formatDishLabel } from "@/lib/sources/dsn/format";
import { formatLightTime } from "@/lib/sources/horizons/observer";
import styles from "../wall.module.css";
import { WallSceneError, WallSceneFrame } from "./scene-frame";

export async function DeepSpaceScene({ now }: { now: Date }) {
  const todayUtc = now.toISOString().slice(0, 10);
  const [dsn, voyager1] = await Promise.all([
    getDsnNow(),
    getVoyager1Distance(todayUtc),
  ]);

  if (dsn.status === "error") {
    return (
      <WallSceneFrame
        title="Deep Space"
        kicker="Who's out there, how far, and what they see"
        patch="/assets/mission-patches/deep-space.webp"
        state="error"
      >
        <WallSceneError title="Deep Space unavailable" error={dsn} />
      </WallSceneFrame>
    );
  }

  const headline =
    dsn.status === "ready"
      ? `Tracking ${dsn.data.activeSpacecraft} spacecraft across the Deep Space Network`
      : "No spacecraft tracked at this moment";

  return (
    <WallSceneFrame
      title="Deep Space"
      kicker="Who's out there, how far, and what they see"
      patch="/assets/mission-patches/deep-space.webp"
      source="NASA DSN Now · JPL Horizons"
      retrievedAt={dsn.retrievedAt}
      state={dsn.status}
    >
      <p className={styles.headline}>{headline}</p>

      {dsn.status === "ready" && (
        <div className={styles.gridThree}>
          {dsn.data.feed.stations.map((station) => {
            const activeLines = station.dishes.flatMap((dish) => {
              const classified = classifyDishTargets(dish, dsn.data.config);
              if (classified.kind !== "spacecraft") return [];
              const label = formatDishLabel(dish.name, dsn.data.config).name;
              const targets = classified.targets.map((t) => t.label).join(", ");
              return [`${label}: ${targets}`];
            });

            return (
              <div key={station.name} className={styles.statBox}>
                <p className={styles.statLabel}>{station.friendlyName}</p>
                <p className={styles.statValue}>
                  {activeLines.length} active {activeLines.length === 1 ? "dish" : "dishes"}
                </p>
                {activeLines.length > 0 ? (
                  activeLines.slice(0, 4).map((line) => (
                    <p key={line} className={styles.statDetail}>
                      {line}
                    </p>
                  ))
                ) : (
                  <p className={styles.statDetail}>All antennas currently idle</p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {voyager1.status === "ready" && (
        <div className={styles.statBox}>
          <p className={styles.statLabel}>Voyager 1 · Interstellar space</p>
          <p className={styles.statValue}>
            {voyager1.data.deltaAu.toFixed(2)} au from Earth
          </p>
          <p className={styles.statDetail}>
            One-way radio light-time: {formatLightTime(voyager1.data.lightTimeSeconds)}
          </p>
        </div>
      )}
    </WallSceneFrame>
  );
}
