import Image from "next/image";
import { SourceStamp } from "@/components/console/source-stamp";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { PanelViewLink } from "@/components/dashboard/panel-view-link.client";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { EarthFocusButton } from "@/components/earth/earth-focus.client";
import { retrySource } from "@/lib/server/retry-source";
import { getQuakes, usgsTags } from "@/lib/server/sources/usgs";
import { quakeProducts, type Quake, type QuakeProduct } from "@/lib/sources/usgs/feed";
import styles from "./hazards.module.css";

const frame = { id: "earth-quakes", title: "Earthquakes", expandedHref: "/panels/earth-quakes?from=earth" };
const ranges = {
  "4.5_day": { tab: "Past day M4.5+", label: "M4.5+ past 24 h", empty: "No magnitude 4.5+ earthquakes in the past 24 hours." },
  "4.5_week": { tab: "Past 7 days M4.5+", label: "M4.5+ past 7 days", empty: "No magnitude 4.5+ earthquakes in the past 7 days." },
  "significant_month": { tab: "Significant past 30 days", label: "Significant past 30 days", empty: "No significant earthquakes in the past 30 days." },
} satisfies Record<QuakeProduct, { tab: string; label: string; empty: string }>;
const utcTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "UTC", hourCycle: "h23",
});
const relative = new Intl.RelativeTimeFormat("en", { numeric: "always" });
const decimals = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });

function elapsedTime(time: number, now: number) {
  const minutes = Math.floor(Math.abs(now - time) / 60_000);
  const direction = time > now ? 1 : -1;
  if (minutes >= 1_440) return relative.format(direction * Math.floor(minutes / 1_440), "day");
  if (minutes >= 60) return relative.format(direction * Math.floor(minutes / 60), "hour");
  if (minutes >= 1) return relative.format(direction * minutes, "minute");
  return "Just now";
}

function EarthquakeRow({ quake, now }: { quake: Quake; now: number }) {
  const magnitude = decimals.format(quake.magnitude);
  const depth = `${decimals.format(quake.depthKm)} km deep`;
  return (
    <li className={styles.row}>
      <div className={styles.rowTop}>
        <span className={styles.magnitude} title={quake.magnitudeType ? `Magnitude type: ${quake.magnitudeType}` : undefined}>M {magnitude}</span>
        <EarthFocusButton className={styles.focus} fallbackHref={quake.href} target={{
          layer: "quakes", id: quake.id, longitude: quake.longitude, latitude: quake.latitude,
          title: quake.place, detail: `M ${magnitude} · ${depth}`, href: quake.href, observedAt: quake.time,
        }}>{quake.place}</EarthFocusButton>
      </div>
      <div className={styles.meta}>
        <span>{depth}</span>
        <time dateTime={new Date(quake.time).toISOString()} title={`${utcTime.format(quake.time)} UTC`}>{elapsedTime(quake.time, now)}</time>
        {quake.felt !== null && <span>{quake.felt.toLocaleString("en-US")} felt {quake.felt === 1 ? "report" : "reports"}</span>}
      </div>
      <div className={styles.meta}>
        {quake.alert && <span className={styles.chip} data-level={quake.alert}>PAGER {quake.alert}</span>}
        <a className={styles.sourceLink} href={quake.href}>USGS event</a>
      </div>
      {quake.tsunami && <a className={styles.tsunami} href="https://www.tsunami.gov/">
        <Image src="/assets/earth-icons/tsunami.png" alt="" width={20} height={20} unoptimized />
        Tsunami flag: see official warnings
      </a>}
    </li>
  );
}

export function EarthQuakesLoading({ view }: { view?: PanelView } = {}) {
  return <PanelFrame {...frame} view={view} state="loading">
    <div className={styles.body}>
      <p role="status">Loading earthquakes…</p>
      <div className={styles.skeleton} aria-hidden="true" />
    </div>
  </PanelFrame>;
}

export async function EarthQuakesPanel({ now = new Date(), view = "dashboard", product = "4.5_day" }: {
  now?: Date; view?: PanelView; product?: QuakeProduct;
} = {}) {
  const expanded = view === "expanded";
  const headingLevel = expanded ? 2 : 3;
  const [result, significant] = await Promise.all([
    getQuakes(product),
    expanded ? undefined : getQuakes("significant_month"),
  ]);
  const count = result.status === "ready" ? result.data.quakes.length : 0;
  const label = `USGS · ${ranges[product].label}${count > 0 ? ` · ${count} ${count === 1 ? "event" : "events"}` : ""}`;

  async function retry() {
    "use server";
    await retrySource(usgsTags[product], () => getQuakes(product, false));
  }

  return <PanelFrame {...frame} view={view} state={result.status} label={label}>
    <div className={styles.body}>
      {expanded && <nav aria-label="Earthquake time range" className={styles.ranges}>
        {quakeProducts.map((range) => <PanelViewLink key={range} href={`/panels/earth-quakes?range=${range}`}
          aria-current={range === product ? "page" : undefined}>{ranges[range].tab}</PanelViewLink>)}
      </nav>}
      {result.status === "ready" && <ul className={styles.list}>
        {(expanded ? result.data.quakes : result.data.quakes.slice(0, 5)).map((quake) => <EarthquakeRow key={quake.id} quake={quake} now={now.getTime()} />)}
      </ul>}
      {result.status === "empty" && <PanelState state="empty" title={ranges[product].empty}
        detail={expanded ? "Choose another time range to browse other USGS feeds." : "Open Earthquakes for more time ranges."}
        headingLevel={headingLevel} icon={<Image src="/assets/earth-icons/quiet-quakes.png" alt="" width={52} height={52} unoptimized />} />}
      {result.status === "error" && <PanelState state="error" title="Earthquakes unavailable" headingLevel={headingLevel} error={result}>
        <form action={retry}><RetryButton nextAttemptAt={result.nextAttemptAt ?? result.retryAt} /></form>
      </PanelState>}
      {significant && <PanelViewLink className={styles.sourceLink} href={`${frame.expandedHref}&range=significant_month`}>
        Significant past 30 days{significant.status === "error" ? "" : ` (${significant.status === "ready" ? significant.data.quakes.length : 0})`}
      </PanelViewLink>}
      {result.status !== "error" && <SourceStamp source="USGS feed" retrievedAt={result.retrievedAt}
        observedAt={result.status === "ready" ? result.data.generatedAt : result.generatedAt} />}
    </div>
  </PanelFrame>;
}
