import { Countdown } from "@/components/console/countdown.client";
import { getEvents10, getStations, getUpcoming10 } from "@/lib/server/sources/ll2";
import { selectHeroLaunch } from "@/lib/sources/ll2/launches";
import { formatStationBreakdown, totalOnboardCrew } from "@/lib/sources/ll2/stations";
import styles from "../wall.module.css";
import { WallSceneError, WallSceneFrame } from "./scene-frame";

const utcDateFmt = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});

export async function LaunchesCrewScene({ now }: { now: Date }) {
  const [upcoming, stations, events] = await Promise.all([
    getUpcoming10(),
    getStations(),
    getEvents10(),
  ]);

  if (upcoming.status === "error") {
    return (
      <WallSceneFrame
        title="Launches & Crew"
        kicker="Who's going up, and who's up there"
        patch="/assets/mission-patches/launches-crew.webp"
        state="error"
      >
        <WallSceneError title="Launches & Crew unavailable" error={upcoming} />
      </WallSceneFrame>
    );
  }

  const hero =
    upcoming.status === "ready" ? selectHeroLaunch(upcoming.data, now.getTime()) : null;

  return (
    <WallSceneFrame
      title="Launches & Crew"
      kicker="Who's going up, and who's up there"
      patch="/assets/mission-patches/launches-crew.webp"
      source="Launch Library 2"
      retrievedAt={upcoming.retrievedAt}
      state={hero ? "ready" : "empty"}
    >
      <p className={styles.headline}>
        {hero ? `Next: ${hero.title}` : "No upcoming launches listed"}
      </p>

      <div className={styles.gridThree}>
        <div className={styles.statBox}>
          <p className={styles.statLabel}>Launch countdown</p>
          {hero ? (
            <>
              <p className={styles.statValue}>
                <Countdown
                  net={hero.net}
                  precisionId={hero.netPrecision?.id}
                  precisionName={hero.netPrecision?.name}
                  precisionAbbrev={hero.netPrecision?.abbrev}
                  statusAbbrev={hero.status.abbrev}
                  initialNowMs={now.getTime()}
                  compact
                />
              </p>
              <p className={styles.statDetail}>
                {[hero.rocket, hero.pad?.shortLocation ?? hero.provider]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </>
          ) : (
            <p className={styles.statDetail}>Awaiting next scheduled launch</p>
          )}
        </div>

        <div className={styles.statBox}>
          <p className={styles.statLabel}>People in space</p>
          {stations.status === "ready" ? (
            <>
              <p className={styles.statValue}>
                {totalOnboardCrew(stations.data)}{" "}
                {totalOnboardCrew(stations.data) === 1 ? "person" : "people"}
              </p>
              <p className={styles.statDetail}>
                {formatStationBreakdown(stations.data)}
              </p>
            </>
          ) : (
            <p className={styles.statDetail}>
              {stations.status === "error"
                ? "Station crew data unavailable"
                : "No active stations reported"}
            </p>
          )}
        </div>

        <div className={styles.statBox}>
          <p className={styles.statLabel}>Next spaceflight event</p>
          {events.status === "ready" && events.data[0] ? (
            <>
              <p className={styles.statValue}>{events.data[0].name}</p>
              <p className={styles.statDetail}>
                {events.data[0].type} · {utcDateFmt.format(events.data[0].dateMs)} UTC
              </p>
            </>
          ) : (
            <p className={styles.statDetail}>
              {events.status === "error"
                ? "Upcoming events unavailable"
                : "No upcoming events listed"}
            </p>
          )}
        </div>
      </div>
    </WallSceneFrame>
  );
}
