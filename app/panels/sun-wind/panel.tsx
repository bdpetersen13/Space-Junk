import { SourceStamp } from "@/components/console/source-stamp";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { WindSparklines } from "@/components/space-weather/wind-sparklines";
import { getRtsw24h } from "@/lib/server/sources/swpc-conditions";
import { firstRtswBucket, rtswStaleAfterMs } from "@/lib/sources/swpc/rtsw";
import { retryActiveSource, retryMagneticField, retryWind } from "./actions";
import styles from "./wind.module.css";

const frame = { id: "sun-wind", title: "Solar Wind at L1", expandedHref: "/panels/sun-wind?from=sun" };

export function SolarWindLoading({ view }: { view?: PanelView }) {
  return (
    <PanelFrame {...frame} state="loading" view={view}>
      <div className={styles.body}>
        <p role="status">Loading solar wind…</p>
        <div className={styles.skeleton} aria-hidden="true"><span /><span /><span /></div>
      </div>
    </PanelFrame>
  );
}

export async function SolarWindPanel({ now, view = "dashboard" }: { now: Date; view?: PanelView }) {
  const result = await getRtsw24h();
  const headingLevel = view === "expanded" ? 2 : 3;
  if (result.status === "error") {
    return (
      <PanelFrame {...frame} state="error" view={view}>
        <div>
          {result.noActive && (
            <PanelState state="error" title="Solar wind unavailable" error={result.noActive} headingLevel={headingLevel}>
              <form action={retryActiveSource}><RetryButton /></form>
            </PanelState>
          )}
          {result.wind && (
            <PanelState state="error" title="Solar wind plasma unavailable" error={result.wind} headingLevel={headingLevel}>
              <form action={retryWind}><RetryButton nextAttemptAt={result.wind.retryAt} /></form>
            </PanelState>
          )}
          {result.field && (
            <PanelState state="error" title="Magnetic field unavailable" error={result.field} headingLevel={headingLevel}>
              <form action={retryMagneticField}><RetryButton nextAttemptAt={result.field.retryAt} /></form>
            </PanelState>
          )}
        </div>
      </PanelFrame>
    );
  }

  const { wind, field, latest, latestTime, retrievedAt } = result;
  const stale = now.getTime() - latest.observedAt > rtswStaleAfterMs;
  const windSource = wind.lastActive && wind.lastActive.observedAt >= firstRtswBucket(latestTime) ? wind.lastActive.source : null;
  const fieldSource = field.lastActive && field.lastActive.observedAt >= firstRtswBucket(latestTime) ? field.lastActive.source : null;
  return (
    <PanelFrame {...frame} state="ready" view={view}>
      <div className={styles.body}>
        <div>
          <div className={styles.badges}>
            {windSource && fieldSource && windSource !== fieldSource ? (
              <>
                <span>Plasma measured by {windSource} · active source</span>
                <span>Magnetic field measured by {fieldSource} · active source</span>
              </>
            ) : <span>Measured by {latest.source} · active source</span>}
            {stale && <span className={styles.stale}>Stale data</span>}
          </div>
          <SourceStamp source="NOAA SWPC" observedAt={latest.observedAt} retrievedAt={retrievedAt} stale={stale} />
        </div>
        <WindSparklines wind={wind} field={field} latestTime={latestTime} stale={stale} />
        <p className={styles.context}>Fast wind (&gt; 500 km/s) with southward Bz favors auroras.</p>
      </div>
    </PanelFrame>
  );
}
