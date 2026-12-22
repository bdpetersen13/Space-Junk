import { PanelFrame } from "@/components/dashboard/panel-frame";
import { PanelViewLink } from "@/components/dashboard/panel-view-link.client";
import { issPanelFrame } from "@/app/panels/iss/telemetry";
import { getOverviewIss, getOverviewWeather } from "./data";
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
  const [iss, weather] = await Promise.all([getOverviewIss(), getOverviewWeather(now)]);
  const state = iss.status === "ready" || weather.status === "ready" ? "ready"
    : iss.status === "error" || weather.status === "error" ? "error" : "empty";
  return (
    <PanelFrame id={id} title="Now" state={state}>
      <ul className={styles.rows}>
        <li data-now-row="iss" data-state={iss.status}>
          {iss.status === "ready" ? (
            <PanelViewLink className={styles.row} href={issPanelFrame.expandedHref}>
              <span className={styles.label}>ISS</span>
              <span className={styles.coordinates}>{iss.data}</span>
              <span className={styles.live}>Live</span>
            </PanelViewLink>
          ) : (
            <PanelViewLink className={styles.unavailable} href={issPanelFrame.expandedHref}
              data-error-kind={iss.status === "error" ? iss.kind : undefined}
              title={iss.status === "error" ? iss.detail : undefined}>
              {iss.status === "error" ? "ISS position unavailable" : "No ISS position"}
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
            <PanelViewLink className={styles.unavailable} href="/consoles/sun"
              data-error-kind={weather.kind} title={weather.detail}>
              Space weather unavailable
            </PanelViewLink>
          )}
        </li>
      </ul>
    </PanelFrame>
  );
}
