import { getEarthNow } from "@/app/panels/earth-now/data";
import { getEonetFeed } from "@/app/panels/eonet/data";
import { getGdacs } from "@/lib/server/sources/gdacs";
import { getCo2 } from "@/lib/server/sources/gml";
import { getNhcStorms } from "@/lib/server/sources/nhc";
import { getQuakes } from "@/lib/server/sources/usgs";
import styles from "../wall.module.css";
import { WallEarthGlobe } from "./earth-globe.client";
import { WallSceneError, WallSceneFrame } from "./scene-frame";

const utcShort = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});

export async function EarthScene({ now }: { now: Date }) {
  const [earth, eonet, quakes, disasters, storms, co2] = await Promise.all([
    getEarthNow(now.getTime()),
    getEonetFeed(),
    getQuakes("4.5_day"),
    getGdacs(),
    getNhcStorms(),
    getCo2(),
  ]);

  if (eonet.status === "error") {
    return (
      <WallSceneFrame
        title="Earth"
        kicker="The planet today"
        patch="/assets/mission-patches/earth-events.webp"
        state="error"
      >
        <WallSceneError title="Earth events unavailable" error={eonet} />
      </WallSceneFrame>
    );
  }

  const count = eonet.status === "ready" ? eonet.data.count : 0;
  const headline =
    eonet.status === "ready"
      ? `${count} active natural ${count === 1 ? "event" : "events"}`
      : "No active natural events";

  return (
    <WallSceneFrame
      title="Earth"
      kicker="The planet today"
      patch="/assets/mission-patches/earth-events.webp"
      source="NASA EONET · USGS · GDACS"
      retrievedAt={eonet.status === "ready" ? eonet.retrievedAt : undefined}
      state={eonet.status}
    >
      <p className={styles.headline}>{headline}</p>

      <div className={styles.globeLayout}>
        {/* The wall hides the aurora layer, so its grid isn't sent to the browser. */}
        <WallEarthGlobe data={{ ...earth, cells: [] }} now={now.getTime()} />
        <div className={styles.globeFacts}>
          <div className={styles.statBox}>
            <p className={styles.statLabel}>Earthquakes (M4.5+ past 24 h)</p>
            {quakes.status === "ready" ? (
              <ul className={styles.list}>
                {quakes.data.quakes.slice(0, 4).map((quake) => (
                  <li key={quake.id} className={styles.listRow}>
                    <span>
                      <strong>M {quake.magnitude.toFixed(1)}</strong> · {quake.place}
                    </span>
                    <span>{utcShort.format(quake.time)} UTC</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.statDetail}>
                {quakes.status === "empty"
                  ? "No magnitude 4.5+ earthquakes in the past 24 hours."
                  : quakes.detail}
              </p>
            )}
          </div>

          <div className={styles.statBox}>
            <p className={styles.statLabel}>Disasters, cyclones &amp; CO₂</p>
            <p className={styles.statValue}>
              {disasters.status === "ready"
                ? `${disasters.data.length} active GDACS ${
                    disasters.data.length === 1 ? "alert" : "alerts"
                  }`
                : disasters.status === "empty"
                  ? "No current GDACS Orange or Red alerts"
                  : "GDACS alerts unavailable"}
            </p>
            <p className={styles.statDetail}>
              {storms.status === "ready"
                ? `NOAA NHC: ${storms.data.storms.length} active tropical ${
                    storms.data.storms.length === 1 ? "cyclone" : "cyclones"
                  }`
                : storms.status === "empty"
                  ? "NOAA NHC: no active tropical cyclones"
                  : "NOAA NHC unavailable"}
            </p>
            {co2.status === "ready" && (
              <p className={styles.statDetail}>
                Mauna Loa CO₂: {co2.data.latest.ppm.toFixed(2)} ppm
              </p>
            )}
          </div>
        </div>
      </div>
    </WallSceneFrame>
  );
}
