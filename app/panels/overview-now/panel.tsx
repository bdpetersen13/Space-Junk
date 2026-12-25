import { Countdown } from "@/components/console/countdown.client";
import { PanelFrame } from "@/components/dashboard/panel-frame";
import { PanelViewLink } from "@/components/dashboard/panel-view-link.client";
import { issPanelFrame } from "@/app/panels/iss/telemetry";
import {
  getOverviewInSpace,
  getOverviewIss,
  getOverviewNextLaunch,
  getOverviewWeather,
} from "./data";
import styles from "./now.module.css";

const id = "overview-now";

export function OverviewNowLoading() {
  return (
    <PanelFrame id={id} title="Now" state="loading">
      <p className={styles.message} role="status">Loading current conditions…</p>
    </PanelFrame>
  );
}

export async function OverviewNowPanel({ now }: { now: Date }) {
  const [nextLaunch, weather, crew, iss] = await Promise.all([
    getOverviewNextLaunch(now),
    getOverviewWeather(now),
    getOverviewInSpace(),
    getOverviewIss(),
  ]);
  const statuses = [nextLaunch.status, weather.status, crew.status, iss.status];
  const state = statuses.includes("ready")
    ? "ready"
    : statuses.includes("error")
      ? "error"
      : "empty";

  return (
    <PanelFrame id={id} title="Now" state={state}>
      <ul className={styles.rows}>
        <li data-now-row="next-launch" data-state={nextLaunch.status}>
          {nextLaunch.status === "ready" ? (
            <PanelViewLink className={styles.row} href="/consoles/launches-crew">
              <span className={styles.label}>Next launch</span>
              <span className={styles.coordinates}>
                <Countdown
                  net={nextLaunch.data.net}
                  precisionId={nextLaunch.data.precision?.id}
                  precisionName={nextLaunch.data.precision?.name}
                  precisionAbbrev={nextLaunch.data.precision?.abbrev}
                  statusAbbrev={nextLaunch.data.statusAbbrev}
                  initialNowMs={now.getTime()}
                  compact
                />
              </span>
              <span className={styles.subtext}>{nextLaunch.data.title}</span>
            </PanelViewLink>
          ) : (
            <PanelViewLink
              className={styles.unavailable}
              href="/consoles/launches-crew"
              data-error-kind={nextLaunch.status === "error" ? nextLaunch.kind : undefined}
              title={nextLaunch.status === "error" ? nextLaunch.detail : undefined}
            >
              {nextLaunch.status === "error" ? "Launch data unavailable" : "No upcoming launches"}
            </PanelViewLink>
          )}
        </li>

        <li data-now-row="space-weather" data-state={weather.status}>
          {weather.status === "ready" ? (
            <PanelViewLink className={styles.row} href="/consoles/sun">
              <span className={styles.label}>Space weather</span>
              <span className={styles.coordinates}>{weather.data.headline}</span>
              <span className={weather.data.stale ? styles.stale : styles.live}>
                {weather.data.stale ? "Stale" : "Live"}
              </span>
            </PanelViewLink>
          ) : (
            <PanelViewLink
              className={styles.unavailable}
              href="/consoles/sun"
              data-error-kind={weather.kind}
              title={weather.detail}
            >
              Space weather unavailable
            </PanelViewLink>
          )}
        </li>

        <li data-now-row="in-space" data-state={crew.status}>
          {crew.status === "ready" ? (
            <PanelViewLink className={styles.crewRow} href="/consoles/launches-crew">
              <span className={styles.label}>In space</span>
              <span className={styles.coordinates}>{crew.data.headline}</span>
              <span className={styles.subtext}>{crew.data.detail}</span>
            </PanelViewLink>
          ) : (
            <PanelViewLink
              className={styles.unavailable}
              href="/consoles/launches-crew"
              data-error-kind={crew.status === "error" ? crew.kind : undefined}
              title={crew.status === "error" ? crew.detail : undefined}
            >
              {crew.status === "error" ? "Crew data unavailable" : "No active stations"}
            </PanelViewLink>
          )}
          <div className={styles.issDetail} data-now-row="iss" data-state={iss.status}>
            {iss.status === "ready" ? (
              <PanelViewLink className={styles.issRow} href={issPanelFrame.expandedHref}>
                <span className={styles.issCoordinates}>ISS · {iss.data}</span>
                <span className={styles.live}>Live</span>
              </PanelViewLink>
            ) : (
              <PanelViewLink
                className={styles.issUnavailable}
                href={issPanelFrame.expandedHref}
                data-error-kind={iss.status === "error" ? iss.kind : undefined}
                title={iss.status === "error" ? iss.detail : undefined}
              >
                {iss.status === "error" ? "ISS position unavailable" : "No ISS position"}
              </PanelViewLink>
            )}
          </div>
        </li>
      </ul>
    </PanelFrame>
  );
}
