import { getIssPosition } from "@/app/panels/iss/data";
import { formatIssCoordinate } from "@/app/panels/iss/telemetry";
import { getElementsSet, getSocrates } from "@/lib/server/sources/celestrak";
import styles from "../wall.module.css";
import { WallOrbitGlobe } from "./orbit-globe.client";
import { WallSceneError, WallSceneFrame } from "./scene-frame";

const numberFmt = new Intl.NumberFormat("en-US");

export async function OrbitScene() {
  const [screening, launched30d, decaying, iss] = await Promise.all([
    getSocrates(),
    getElementsSet("last-30-days"),
    getElementsSet("decaying"),
    getIssPosition(),
  ]);

  if (screening.status === "error") {
    return (
      <WallSceneFrame
        title="Orbit"
        kicker="Orbital debris & tracking"
        patch="/assets/mission-patches/orbit.webp"
        state="error"
      >
        <WallSceneError title="Orbit unavailable" error={screening} />
      </WallSceneFrame>
    );
  }

  const { metadata, pairs } = screening.data;
  const closest = pairs[0];
  const closestRange = closest
    ? closest.rangeKm < 1
      ? `${Math.round(closest.rangeKm * 1_000)} m`
      : `${closest.rangeKm.toFixed(2)} km`
    : null;

  return (
    <WallSceneFrame
      title="Orbit"
      kicker="Everything we track around Earth"
      patch="/assets/mission-patches/orbit.webp"
      source="CelesTrak"
      observedAt={metadata.dataAt}
      retrievedAt={screening.retrievedAt}
      state="ready"
    >
      <p className={styles.headline}>
        {numberFmt.format(metadata.primaries)} active satellites
      </p>

      <div className={styles.globeLayout}>
        <WallOrbitGlobe />
        <div className={styles.globeFacts}>
          <div className={styles.statBox}>
            <p className={styles.statLabel}>Catalog objects screened</p>
            <p className={styles.statValue}>{numberFmt.format(metadata.secondaries)}</p>
            <p className={styles.statDetail}>
              {numberFmt.format(metadata.conjunctions)} conjunctions within {metadata.thresholdKm} km
            </p>
          </div>

          <div className={styles.statBox}>
            <p className={styles.statLabel}>Closest conjunction</p>
            {closest && closestRange ? (
              <>
                <p className={styles.statValue}>
                  {closestRange} at {closest.relativeSpeedKmS.toFixed(1)} km/s
                </p>
                <p className={styles.statDetail}>
                  {closest.primary.name} &amp; {closest.secondary.name}
                </p>
              </>
            ) : (
              <p className={styles.statDetail}>No pairs above 0.5 km/s in this run</p>
            )}
          </div>

          <div className={styles.statBox}>
            <p className={styles.statLabel}>Launched in last 30 days</p>
            <p className={styles.statValue}>
              {launched30d.status === "ready"
                ? numberFmt.format(launched30d.data.rows.length)
                : launched30d.status === "empty"
                  ? "0"
                  : "Unavailable"}
            </p>
            <p className={styles.statDetail}>CelesTrak GP last-30-days set</p>
          </div>

          <div className={styles.statBox}>
            <p className={styles.statLabel}>Reentry watch &amp; ISS</p>
            <p className={styles.statValue}>
              {decaying.status === "ready"
                ? `${numberFmt.format(decaying.data.rows.length)} decaying`
                : decaying.status === "empty"
                  ? "0 decaying"
                  : "Decay set unavailable"}
            </p>
            <p className={styles.statDetail}>
              {iss.status === "ready"
                ? `ISS: ${formatIssCoordinate(iss.data.latitude, "N", "S")} · ${formatIssCoordinate(iss.data.longitude, "E", "W")}`
                : "ISS live telemetry unavailable"}
            </p>
          </div>
        </div>
      </div>
    </WallSceneFrame>
  );
}
