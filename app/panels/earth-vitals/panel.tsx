import type { ReactNode } from "react";
import { Sparkline } from "@/components/console/sparkline";
import { StatTile } from "@/components/console/stat-tile";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { EarthGlyph } from "@/components/earth/earth-glyph";
import type { SourceError } from "@/lib/server/fetch-source";
import { getCo2 } from "@/lib/server/sources/gml";
import { getGistemp } from "@/lib/server/sources/gistemp";
import { getSeaIceClimatology, getSeaIceDaily } from "@/lib/server/sources/nsidc";
import { seaIceDayOfYear } from "@/lib/sources/nsidc/seaice";
import { retryCo2, retrySeaIce, retryTemperature } from "./actions";
import styles from "./vitals.module.css";

const frame = { id: "earth-vitals", title: "Vital Signs", expandedHref: "/panels/earth-vitals?from=earth" };
const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
const monthFormat = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const number = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signed = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: "exceptZero" });
const dayMs = 86_400_000;
const nsidcHref = "https://nsidc.org/data/g02135/versions/4";
const gmlHref = "https://gml.noaa.gov/ccgg/trends/";
const gissHref = "https://data.giss.nasa.gov/gistemp/";

type VitalId = "co2" | "temperature" | "arctic" | "antarctic";
type Vital = { id: VitalId; label: string; glyph: "co2" | "thermometer" | "sea-ice"; source: string; href: string };

const co2: Vital = {
  id: "co2", label: "Carbon dioxide", glyph: "co2",
  source: "NOAA Global Monitoring Laboratory (Mauna Loa Observatory)", href: gmlHref,
};
const temperature: Vital = {
  id: "temperature", label: "Global temperature", glyph: "thermometer",
  source: "NASA GISS GISTEMP v4", href: gissHref,
};
const arctic: Vital = { id: "arctic", label: "Arctic sea ice", glyph: "sea-ice", source: "NSIDC Sea Ice Index v4", href: nsidcHref };
const antarctic: Vital = { ...arctic, id: "antarctic", label: "Antarctic sea ice" };

function Citation({ vital }: { vital: Vital }) {
  return <a className={styles.citation} href={vital.href}>{vital.source}</a>;
}

function FeedFailure({ error, retry }: { error: SourceError; retry: () => Promise<void> }) {
  return (
    <div className={styles.error} data-error-kind={error.kind}>
      <p role="alert">{error.detail}</p>
      <form action={retry}><RetryButton nextAttemptAt={error.nextAttemptAt ?? error.retryAt} /></form>
    </div>
  );
}

function TileUnavailable({ vital, error, retry }: { vital: Vital; error?: SourceError; retry: () => Promise<void> }) {
  return (
    <article className={styles.row} aria-label={vital.label} data-vital={vital.id} data-state={error ? "error" : "empty"}>
      <StatTile label={vital.label} icon={<EarthGlyph name={vital.glyph} />}
        value={error ? "Unavailable" : "No published observations"} />
      {error && <FeedFailure error={error} retry={retry} />}
      <Citation vital={vital} />
    </article>
  );
}

function Chart({ values, baseline, label }: {
  values: (number | null)[];
  baseline?: (number | null)[];
  label: string;
}) {
  const all = [...values, ...(baseline ?? [])].filter((value): value is number => value !== null);
  const low = Math.min(...all);
  const span = Math.max(Math.max(...all) - low, 0.01);
  const scale = (trace: (number | null)[]) => trace.map((value) => value === null ? null : 46 - (value - low) * 40 / span);
  const traces = [{ heights: scale(values), className: styles.trace }];
  if (baseline?.some((value) => value !== null)) traces.push({ heights: scale(baseline), className: styles.baseline });
  return <div className={styles.chart}>
    <Sparkline traces={traces} width={180} height={52} summary={label} />
    {traces.length > 1 && <p className={styles.chartLegend}><span aria-hidden="true" />1981–2010 median</p>}
  </div>;
}

function lastYear(points: { date: string; value: number }[]) {
  const through = Date.parse(points.at(-1)!.date);
  const start = Math.max(Date.parse(points[0].date), through - 364 * dayMs);
  const observations = new Map(points.map(({ date, value }) => [date, value]));
  const dates = Array.from({ length: (through - start) / dayMs + 1 }, (_, index) =>
    new Date(start + index * dayMs).toISOString().slice(0, 10));
  return { dates, values: dates.map((date) => observations.get(date) ?? null) };
}

function VitalTile({ vital, value, date, now, staleAfterDays, description, comparison, chart, children }: {
  vital: Vital;
  value: string;
  date: string;
  now: Date;
  staleAfterDays: number;
  description: string;
  comparison?: string;
  chart: ReactNode;
  children?: ReactNode;
}) {
  const stale = now.getTime() - Date.parse(date) > staleAfterDays * dayMs;
  const display = vital.id === "temperature" ? monthFormat.format(new Date(date)) : dateFormat.format(new Date(date));
  return (
    <article className={styles.row} aria-label={vital.label} data-vital={vital.id} data-state="ready"
      data-freshness={stale ? "stale" : "fresh"}>
      <div className={styles.reading}>
        <StatTile label={vital.label} value={value} icon={<EarthGlyph name={vital.glyph} />} />
        <p className={styles.metadata}>
          {stale && <span className={styles.stale}>Stale · </span>}
          <time dateTime={date}>{display}</time>
          {comparison && <> · {comparison}</>}
        </p>
        <p className={styles.metadata}>{description}</p>
        <Citation vital={vital} />
        {children}
      </div>
      {chart}
    </article>
  );
}

function CarbonDioxide({ result, now }: { result: Awaited<ReturnType<typeof getCo2>>; now: Date }) {
  if (result.status !== "ready") {
    return <TileUnavailable vital={co2} error={result.status === "error" ? result : undefined} retry={retryCo2} />;
  }
  const { latest, series, yearlyChange } = result.data;
  const { values } = lastYear(series.map(({ date, ppm }) => ({ date, value: ppm })));
  const value = `${number.format(latest.ppm)} ppm`;
  return <VitalTile vital={co2} value={value} date={latest.date} now={now} staleAfterDays={45}
    description="Daily measurements · Recent months are preliminary"
    comparison={yearlyChange === null ? undefined : `${signed.format(yearlyChange)} ppm vs a year ago`}
    chart={<Chart values={values} label={`Mauna Loa carbon dioxide over the past year. Latest observation ${value}.`} />} />;
}

function GlobalTemperature({ result, now }: { result: Awaited<ReturnType<typeof getGistemp>>; now: Date }) {
  if (result.status !== "ready") {
    return <TileUnavailable vital={temperature} error={result.status === "error" ? result : undefined} retry={retryTemperature} />;
  }
  const { latest, series } = result.data;
  const value = `${signed.format(latest.anomalyC)} °C`;
  return <VitalTile vital={temperature} value={value} date={latest.date} now={now} staleAfterDays={75}
    description="Monthly global land–ocean anomaly" comparison="vs 1951–1980 average"
    chart={<Chart values={series.map(({ anomalyC }) => anomalyC)}
      label={`Monthly global temperature anomaly, up to 36 months. Latest ${value} vs the 1951–1980 average.`} />} />;
}

function SeaIce({ hemisphere, daily, climatology, now }: {
  hemisphere: "north" | "south";
  daily: Awaited<ReturnType<typeof getSeaIceDaily>>;
  climatology: Awaited<ReturnType<typeof getSeaIceClimatology>>;
  now: Date;
}) {
  const vital = hemisphere === "north" ? arctic : antarctic;
  if (daily.status !== "ready") {
    return <TileUnavailable vital={vital} error={daily.status === "error" ? daily : undefined}
      retry={retrySeaIce.bind(null, hemisphere, "daily")} />;
  }
  const { latest, series } = daily.data;
  const { dates, values } = lastYear(series.map(({ date, extentMillionKm2 }) => ({ date, value: extentMillionKm2 })));
  const baseline = climatology.status === "ready"
    ? dates.map((date) => climatology.data[seaIceDayOfYear(date)] ?? null)
    : undefined;
  const median = baseline?.at(-1);
  const delta = median == null ? null : Number((latest.extentMillionKm2 - median).toFixed(2));
  const comparison = delta == null ? "1981–2010 median unavailable for this date" : delta === 0
    ? "Matches the 1981–2010 median"
    : `${number.format(Math.abs(delta))} M km² ${delta < 0 ? "below" : "above"} 1981–2010 median`;
  const value = `${number.format(latest.extentMillionKm2)} M km²`;
  return <VitalTile vital={vital} value={value} date={latest.date} now={now} staleAfterDays={45}
    description="Daily sea ice extent" comparison={comparison}
    chart={<Chart values={values} baseline={baseline} label={`${vital.label} extent over the past year. Latest ${value}. ${comparison}.`} />}>
    {climatology.status === "error" && <FeedFailure error={climatology} retry={retrySeaIce.bind(null, hemisphere, "climatology")} />}
  </VitalTile>;
}

export function EarthVitalsLoading({ view }: { view?: PanelView } = {}) {
  return <PanelFrame {...frame} state="loading" view={view}><p className={styles.loading} role="status">Loading vital signs…</p></PanelFrame>;
}

export async function EarthVitalsPanel({ now = new Date(), view }: { now?: Date; view?: PanelView } = {}) {
  const [carbon, surface, north, northClimatology, south, southClimatology] = await Promise.all([
    getCo2(), getGistemp(), getSeaIceDaily("north"), getSeaIceClimatology("north"),
    getSeaIceDaily("south"), getSeaIceClimatology("south"),
  ]);
  const sources = [carbon, surface, north, south];
  const state = sources.some(({ status }) => status === "ready") ? "ready"
    : sources.some(({ status }) => status === "error") ? "error" : "empty";
  return <PanelFrame {...frame} state={state} view={view}>
    <div className={styles.content}>
      <CarbonDioxide result={carbon} now={now} />
      <GlobalTemperature result={surface} now={now} />
      <SeaIce hemisphere="north" daily={north} climatology={northClimatology} now={now} />
      <SeaIce hemisphere="south" daily={south} climatology={southClimatology} now={now} />
    </div>
  </PanelFrame>;
}
