import { SourceStamp } from "@/components/console/source-stamp";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { getAlerts } from "@/lib/server/sources/swpc-conditions";
import type { SwpcAlert } from "@/lib/sources/swpc/alerts";
import { retryAlerts } from "./actions";
import styles from "./alerts.module.css";

const frame = { id: "sun-alerts", title: "Alerts and Forecast", expandedHref: "/panels/sun-alerts?from=sun" };
const issueTime = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  timeZone: "UTC", timeZoneName: "short",
});

function AlertList({ alerts, expanded }: { alerts: SwpcAlert[]; expanded: boolean }) {
  const list = (
    <ul className={styles.alerts}>
      {alerts.map(({ productId, code, type, issuedAt, headline, message }) => {
        const issued = issueTime.format(issuedAt);
        return (
          <li key={`${productId}:${issuedAt}`}>
            <p className={styles.meta}>
              <span className={styles.type}>{type} · {code}</span>
              <time dateTime={new Date(issuedAt).toISOString()}>{issued}</time>
            </p>
            {headline && <p>{headline}</p>}
            {expanded && (
              <details>
                <summary>Full message<span className="sr-only"> for {code}, {issued}</span></summary>
                <pre>{message}</pre>
              </details>
            )}
          </li>
        );
      })}
    </ul>
  );
  return expanded ? list : (
    <div className={styles.scroll} role="region" aria-label="Alerts from the last seven days" tabIndex={0}>{list}</div>
  );
}

export function SunAlertsLoading({ view }: { view?: PanelView }) {
  return (
    <PanelFrame {...frame} state="loading" view={view}>
      <div className={styles.body}>
        <p role="status">Loading space weather alerts…</p>
        <div className={styles.skeleton} aria-hidden="true"><span /><span /></div>
      </div>
    </PanelFrame>
  );
}

export async function SunAlertsPanel({ now, view = "dashboard" }: { now: Date; view?: PanelView }) {
  const result = await getAlerts(now);
  const expanded = view === "expanded";
  const headingLevel = expanded ? 2 : 3;

  return (
    <PanelFrame {...frame} state={result.status} view={view}>
      <div className={styles.body}>
        {result.status === "ready" && <AlertList alerts={result.data} expanded={expanded} />}
        {result.status === "empty" && (
          <PanelState state="empty" title="No recent alerts" detail="No SWPC messages in the last 7 days."
            headingLevel={headingLevel} />
        )}
        {result.status === "error" && (
          <PanelState state="error" title="Space weather alerts unavailable" headingLevel={headingLevel} error={result}>
            <form action={retryAlerts}><RetryButton nextAttemptAt={result.retryAt} /></form>
          </PanelState>
        )}
        {expanded && <a className={styles.forecast} href="https://www.spaceweather.gov/products/3-day-forecast"
          target="_blank" rel="noreferrer">3-Day Forecast</a>}
        {result.status !== "error" && <SourceStamp source="NOAA SWPC" retrievedAt={result.retrievedAt} />}
      </div>
    </PanelFrame>
  );
}
