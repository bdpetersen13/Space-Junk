import Image from "next/image";
import { getOverviewAlerts } from "@/app/panels/overview-alerts/data";
import {
  getOverviewInSpace,
  getOverviewIss,
  getOverviewNextLaunch,
  getOverviewWeather,
} from "@/app/panels/overview-now/data";
import { Countdown } from "@/components/console/countdown.client";
import { StatusChip } from "@/components/console/status-chip";
import { tiles } from "@/components/overview/tiles";
import { consoles } from "@/lib/consoles";
import styles from "../wall.module.css";
import { WallSceneFrame } from "./scene-frame";

export async function OverviewScene({ now }: { now: Date }) {
  const shippedTiles = consoles.flatMap(({ slug, name, shipped }) => {
    if (!shipped) return [];
    const entry = tiles.find((t) => t.slug === slug);
    return entry ? [{ entry, name }] : [];
  });

  const [alerts, nextLaunch, weather, crew, iss, tileResults] = await Promise.all([
    getOverviewAlerts(now),
    getOverviewNextLaunch(now),
    getOverviewWeather(now),
    getOverviewInSpace(),
    getOverviewIss(),
    Promise.all(
      shippedTiles.map(async ({ entry, name }) => ({
        slug: entry.slug,
        name,
        entry,
        result: await entry.getSummary(),
      })),
    ),
  ]);

  const dominantTone = alerts.some((a) => a.tone === "error") ? "error" : "warning";

  return (
    <WallSceneFrame
      title="Mission Control Overview"
      kicker="Overview summary"
      patch="/assets/mission-patches/overview.webp"
      state="ready"
    >
      {alerts.length > 0 ? (
        <div className={styles.alertBanner} data-tone={dominantTone}>
          {alerts.slice(0, 3).map((alert) => (
            <div key={alert.id}>
              <strong>{alert.source}</strong> · {alert.typeLabel} · {alert.headline}
            </div>
          ))}
        </div>
      ) : (
        <div className={styles.quietBanner} data-wall-alerts="quiet">
          <Image
            src="/assets/overview-icons/all-quiet.png"
            alt=""
            width={48}
            height={48}
            unoptimized
          />
          <span>No active alerts</span>
        </div>
      )}

      <div className={styles.gridThree}>
        <div className={styles.statBox}>
          <p className={styles.statLabel}>Next launch</p>
          {nextLaunch.status === "ready" ? (
            <>
              <p className={styles.statValue}>
                <Countdown
                  net={nextLaunch.data.net}
                  precisionId={nextLaunch.data.precision?.id}
                  precisionName={nextLaunch.data.precision?.name}
                  precisionAbbrev={nextLaunch.data.precision?.abbrev}
                  statusAbbrev={nextLaunch.data.statusAbbrev}
                  initialNowMs={now.getTime()}
                  compact
                />
              </p>
              <p className={styles.statDetail}>{nextLaunch.data.title}</p>
            </>
          ) : (
            <p className={styles.statDetail}>
              {nextLaunch.status === "error"
                ? "Launch data unavailable"
                : "No upcoming launches"}
            </p>
          )}
        </div>

        <div className={styles.statBox}>
          <p className={styles.statLabel}>Space weather</p>
          {weather.status === "ready" ? (
            <>
              <p className={styles.statValue}>{weather.data.headline}</p>
              <p className={styles.statDetail}>
                {weather.data.stale ? "Stale reading" : "NOAA SWPC 1-minute Kp"}
              </p>
            </>
          ) : (
            <p className={styles.statDetail}>Space weather unavailable</p>
          )}
        </div>

        <div className={styles.statBox}>
          <p className={styles.statLabel}>In space</p>
          {crew.status === "ready" ? (
            <>
              <p className={styles.statValue}>{crew.data.headline}</p>
              <p className={styles.statDetail}>
                {crew.data.detail}
                {iss.status === "ready" ? ` · ISS ${iss.data}` : ""}
              </p>
            </>
          ) : (
            <p className={styles.statDetail}>
              {crew.status === "error" ? "Crew data unavailable" : "No active stations"}
            </p>
          )}
        </div>
      </div>

      <div className={styles.gridFour}>
        {tileResults.map(({ slug, name, entry, result }) => {
          const summary = result.status === "ready" ? result.data : null;
          const headline =
            summary?.headline ??
            (result.status === "error"
              ? entry.errorHeadline ?? `${name} unavailable`
              : entry.emptyHeadline ?? "No data to display");
          return (
            <div key={slug} className={styles.statBox} data-wall-tile={slug} data-state={result.status}>
              <p className={styles.statLabel}>{name}</p>
              <p className={styles.statValue}>{headline}</p>
              {summary?.lines[0] && <p className={styles.statDetail}>{summary.lines[0]}</p>}
              {summary?.chips && summary.chips.length > 0 && (
                <div className={styles.chipRow}>
                  {summary.chips.map((chip) => (
                    <StatusChip key={chip.label} {...chip} />
                  ))}
                </div>
              )}
              {result.status === "error" && (
                <p className={styles.statDetail}>{result.detail}</p>
              )}
            </div>
          );
        })}
      </div>
    </WallSceneFrame>
  );
}
