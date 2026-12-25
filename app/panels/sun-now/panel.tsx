import Image from "next/image";
import { SourceStamp } from "@/components/console/source-stamp";
import { StatTile } from "@/components/console/stat-tile";
import { StatusChip } from "@/components/console/status-chip";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { SpaceWeatherGlyph } from "@/components/space-weather/glyph";
import { KpForecastStrip, kpWindow } from "@/components/space-weather/kp-forecast-strip";
import { KpGauge } from "@/components/space-weather/kp-gauge";
import type { PanelError } from "@/lib/panel-result";
import { kpStaleAfterMs } from "@/lib/sources/swpc/kp";
import { bandLabel, gLevel, kpBand, scaleWords } from "@/lib/sources/swpc/kp-bands";
import { scaleKeys } from "@/lib/sources/swpc/scales";
import { retrySunNow } from "./actions";
import { getSunNow } from "./data";
import styles from "./sun-now.module.css";

const frame = { id: "sun-now", title: "Space Weather Now", label: "NOAA SWPC", expandedHref: "/panels/sun-now?from=sun" };
const scaleNames = { R: "Radio blackouts", S: "Solar radiation storms", G: "Geomagnetic storms" };
const scaleGlyphs = { R: "scale-r", S: "scale-s", G: "scale-g" } as const;
const utc = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC", timeZoneName: "short", hourCycle: "h23",
});
const forecastDay = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

function FeedError({ error, feed }: { error: PanelError & { retryAt?: number }; feed: Parameters<typeof retrySunNow>[0] }) {
  return (
    <div className={styles.error} data-error-kind={error.kind}>
      <p role="alert">{error.detail}</p>
      <form action={retrySunNow.bind(null, feed)}><RetryButton nextAttemptAt={error.retryAt} /></form>
    </div>
  );
}

export function SunNowLoading({ view }: { view?: PanelView } = {}) {
  return <PanelFrame {...frame} state="loading" view={view}><p className={styles.loading} role="status">Loading space weather…</p></PanelFrame>;
}

export async function SunNowPanel({ now, view = "dashboard" }: { now: Date; view?: PanelView }) {
  const { scales, estimate, official, forecast, speed, magnetic } = await getSunNow();
  const state = scales.status === "error" && estimate.status === "error" ? "error" : "ready";
  const stale = estimate.status === "ready" && now.getTime() - estimate.data.at > kpStaleAfterMs;
  const officialG = scales.status === "ready" ? scales.data.current.levels.G : null;
  const higherEstimate = estimate.status === "ready" && officialG !== null && gLevel(estimate.data.kp) > officialG;
  const officialReading = official.status === "ready" ? (
    <p className={styles.metadata}>
      Official 3-hour Kp {official.data.kp} · {forecastDay.format(official.data.at)} {kpWindow(official.data.at)} UTC
    </p>
  ) : <FeedError error={official} feed="official" />;
  const Heading = view === "expanded" ? "h2" : "h3";

  return (
    <PanelFrame {...frame} state={state} view={view}>
      <div className={styles.content}>
        {scales.status === "ready" ? (
          <div className={styles.scales}>
            <div className={styles.chips}>
              {scaleKeys.map((key) => {
                const level = scales.data.current.levels[key];
                return (
                  <StatTile key={key} label={scaleNames[key]} icon={<SpaceWeatherGlyph name={scaleGlyphs[key]} />}
                    value={level === null ? "—" : <StatusChip label={`${key}${level}`} level={level} word={scaleWords[level]} />} />
                );
              })}
            </div>
            <div className={styles.days} aria-label="Three-day NOAA scale outlook" role="group">
              {scales.data.forecast.map(({ at, levels, probabilities }, index) => (
                <div key={index} className={styles.day}>
                  <time dateTime={new Date(at).toISOString()}>{forecastDay.format(at)}</time>
                  <p>{scaleKeys.map((key) => {
                    const level = levels[key];
                    return level === null ? `${key}—` : `${key}${level}${key === "G" ? ` ${scaleWords[level]}` : ""}`;
                  }).join(" · ")}</p>
                  {(probabilities.radioMinor !== null || probabilities.radioMajor !== null || probabilities.radiation !== null) && (
                    <p className={styles.metadata}>
                      {probabilities.radioMinor !== null && `R1–R2 ${probabilities.radioMinor}% `}
                      {probabilities.radioMajor !== null && `R3+ ${probabilities.radioMajor}% `}
                      {probabilities.radiation !== null && `S1+ ${probabilities.radiation}%`}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : <FeedError error={scales} feed="scales" />}

        {estimate.status === "ready" ? (
          <div className={styles.current} data-band={kpBand(estimate.data.kp)} data-freshness={stale ? "stale" : "fresh"}>
            <KpGauge value={estimate.data.kp} band={kpBand(estimate.data.kp)} stale={stale} />
            <div className={styles.reading}>
              {stale && <Image src="/assets/donki-icons/stale-data.png" alt="" width={44} height={44} />}
              <Heading>{bandLabel(estimate.data.kp)}{higherEstimate ? " (estimated)" : ""}</Heading>
              <p className={styles.metadata}>
                {stale ? "Last estimate " : "1-minute estimate "}
                <time dateTime={new Date(estimate.data.at).toISOString()}>{utc.format(estimate.data.at)}</time>
              </p>
              {officialReading}
              <SourceStamp source="NOAA SWPC" retrievedAt={estimate.retrievedAt} />
            </div>
          </div>
        ) : (
          <>
            <FeedError error={estimate} feed="estimate" />
            {officialReading}
          </>
        )}

        {forecast.status === "ready"
          ? <KpForecastStrip forecast={forecast.data} now={now.getTime()} />
          : <FeedError error={forecast} feed="forecast" />}

        <div className={styles.wind}>
          {speed.status === "ready" || magnetic.status === "ready" ? (
            <div className={styles.windReading}>
              <span className={styles.windLabel}><SpaceWeatherGlyph name="solar-wind" /> Solar wind</span>
              <p>
                {speed.status === "ready" && `${speed.data.speed} km/s`}
                {magnetic.status === "ready" && `${speed.status === "ready" ? " · " : ""}Bt ${magnetic.data.bt} nT · Bz ${magnetic.data.bz < 0 ? `−${Math.abs(magnetic.data.bz)}` : `+${magnetic.data.bz}`} nT${magnetic.data.bz < 0 ? " (southward)" : ""}`}
              </p>
              <p className={styles.metadata}>
                {speed.status === "ready" && `Speed observed ${utc.format(speed.data.at)}`}
                {magnetic.status === "ready" && `${speed.status === "ready" ? " · " : ""}Field observed ${utc.format(magnetic.data.at)}`}
              </p>
            </div>
          ) : null}
          {speed.status === "error" && <FeedError error={speed} feed="speed" />}
          {magnetic.status === "error" && <FeedError error={magnetic} feed="magnetic" />}
        </div>
      </div>
    </PanelFrame>
  );
}
