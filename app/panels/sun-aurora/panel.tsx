import Image from "next/image";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { retryOvation } from "./actions";
import { AuroraFallback } from "./aurora-fallback.client";
import { AuroraMap } from "./aurora-map.client";
import { getAuroraForecast } from "./data";
import styles from "./aurora.module.css";

const frame = { id: "sun-aurora", title: "Aurora Forecast", expandedHref: "/panels/sun-aurora?from=sun" };
const timeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

export function AuroraLoading({ view }: { view?: PanelView; now?: Date }) {
  return (
    <PanelFrame {...frame} state="loading" view={view}>
      <p className={styles.loading} role="status">Loading aurora forecast…</p>
    </PanelFrame>
  );
}

export async function AuroraPanel({ now, view = "dashboard" }: { now: Date; view?: PanelView }) {
  const result = await getAuroraForecast();
  if (result.status === "error") {
    const retryAt = result.nextAttemptAt ?? result.retryAt;
    return (
      <AuroraFallback
        key={result.retrievedAt}
        frame={frame}
        view={view}
        images={result.images}
        feedback={(
          <PanelState
            state="error"
            headingLevel={view === "expanded" ? 2 : 3}
            title="Aurora grid unavailable"
            error={result}
          >
            <form action={retryOvation}>
              <RetryButton nextAttemptAt={retryAt && retryAt > now.getTime() ? retryAt : undefined} />
            </form>
          </PanelState>
        )}
      />
    );
  }

  const { data } = result;
  return (
    <PanelFrame {...frame} state={result.status} view={view}>
      <div className={styles.content}>
        <AuroraMap grid={data} />
        <p className={styles.stamp}>
          <span>Forecast for <time dateTime={data.forecastAt}>{timeFormat.format(new Date(data.forecastAt))} UTC</time></span>
          {" · "}
          <span>Observed <time dateTime={data.observedAt}>{timeFormat.format(new Date(data.observedAt))} UTC</time></span>
          {" · "}
          <span>NOAA SWPC OVATION</span>
        </p>
        {result.status === "empty" && (
          <div className={styles.quiet} role="status">
            <Image src="/assets/sun-icons/aurora-quiet.png" width={200} height={200} alt="" unoptimized />
            <p>Aurora activity is low right now.</p>
          </div>
        )}
        {view === "expanded" && (
          <p className={styles.explainer}>
            Under dark, clear skies, auroras can be visible several hundred kilometers equatorward of the oval.
          </p>
        )}
      </div>
    </PanelFrame>
  );
}
