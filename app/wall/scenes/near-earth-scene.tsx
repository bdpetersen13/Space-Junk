import { DistanceRuler, type RulerPoint } from "@/app/panels/neo-ruler/distance-ruler.client";
import { NearEarthFocusProvider } from "@/components/near-earth/near-earth-focus.client";
import { getApophis, getCloseApproaches } from "@/lib/server/sources/jpl-ssd";
import { formatApproxUtcDate, formatDistanceLd } from "@/lib/sources/jpl/format";
import styles from "../wall.module.css";
import { WallSceneError, WallSceneFrame } from "./scene-frame";

export async function NearEarthScene({ now }: { now: Date }) {
  const [cad, apophis] = await Promise.all([getCloseApproaches(), getApophis()]);

  if (cad.status === "error") {
    return (
      <WallSceneFrame
        title="Near-Earth"
        kicker="What passes close, and what's being watched"
        patch="/assets/mission-patches/near-earth-objects.webp"
        state="error"
      >
        <WallSceneError title="Near-Earth unavailable" error={cad} />
      </WallSceneFrame>
    );
  }

  const approaches = cad.status === "ready" ? cad.data.approaches : [];
  const closest =
    approaches.length > 0
      ? [...approaches].sort((a, b) => a.distAu - b.distAu || a.tdbMs - b.tdbMs)[0]!
      : null;

  const headline = closest
    ? `Closest: ${closest.des} · ${formatDistanceLd(closest.distLd)} · ${formatApproxUtcDate(
        closest.approxUtcMinuteMs,
      )}`
    : "No close approaches within 10 LD in the next 60 days";

  const rulerPoints: RulerPoint[] = approaches.map((row) => ({
    des: row.des,
    fullname: row.fullname,
    distKm: row.distKm,
    distLd: row.distLd,
    approxUtcMinuteMs: row.approxUtcMinuteMs,
  }));

  const apophisKm = apophis.status === "ready" ? apophis.data.distKm : null;
  const apophisDays =
    apophis.status === "ready"
      ? Math.max(0, Math.floor((apophis.data.approxUtcMs - now.getTime()) / 86_400_000))
      : null;

  return (
    <WallSceneFrame
      title="Near-Earth"
      kicker="What passes close, and what's being watched"
      patch="/assets/mission-patches/near-earth-objects.webp"
      source="JPL CNEOS"
      retrievedAt={cad.status === "ready" ? cad.data.retrievedAt : undefined}
      state={cad.status}
    >
      <p className={styles.headline}>{headline}</p>

      <NearEarthFocusProvider>
        <DistanceRuler approaches={rulerPoints} apophisKm={apophisKm} />
      </NearEarthFocusProvider>

      <div className={styles.gridTwo}>
        <div className={styles.statBox}>
          <p className={styles.statLabel}>Next 60 days within 10 LD</p>
          <p className={styles.statValue}>
            {approaches.length} {approaches.length === 1 ? "object" : "objects"}
          </p>
          {approaches.slice(0, 3).map((row) => (
            <p key={`${row.des}-${row.tdbMs}`} className={styles.statDetail}>
              {row.des} · {formatDistanceLd(row.distLd)} ·{" "}
              {formatApproxUtcDate(row.approxUtcMinuteMs)}
            </p>
          ))}
        </div>

        <div className={styles.statBox}>
          <p className={styles.statLabel}>99942 Apophis · 13 April 2029</p>
          {apophis.status === "ready" && apophisDays !== null ? (
            <>
              <p className={styles.statValue}>
                {apophisDays.toLocaleString("en-US")} {apophisDays === 1 ? "day" : "days"}
              </p>
              <p className={styles.statDetail}>
                Flyby at ≈ {Math.round(apophis.data.distKm).toLocaleString("en-US")} km (safe
                passage; no Earth impact risk)
              </p>
            </>
          ) : (
            <p className={styles.statDetail}>Apophis ephemeris unavailable</p>
          )}
        </div>
      </div>
    </WallSceneFrame>
  );
}
