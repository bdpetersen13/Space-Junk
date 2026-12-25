import type { ReactNode } from "react";
import Image from "next/image";
import { SourceStamp } from "@/components/console/source-stamp";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { FluxChart, type FlareMarker } from "@/components/space-weather/flux-chart";
import type { PanelError } from "@/lib/panel-result";
import type { DonkiFlare } from "@/lib/sources/donki/flr";
import type { SwpcFlare } from "@/lib/sources/swpc/flares";
import { fluxClass, isStrongFlare, type XraySeries } from "@/lib/sources/swpc/xray";
import { retryDonkiFlares, retryLatestFlare, retrySwpcFlares, retryXray } from "./actions";
import { getSolarFlares } from "./data";
import styles from "./sun-xray.module.css";

const frame = { id: "sun-xray", title: "Solar Flares", label: "GOES X-ray flux", expandedHref: "/panels/sun-xray?from=sun" };
const utcDay = 86_400_000;
const staleAfterMs = 5 * 60_000;
const clock = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit", minute: "2-digit", timeZone: "UTC", timeZoneName: "short", hourCycle: "h23",
});
const dateClock = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC", timeZoneName: "short", hourCycle: "h23",
});

function FlareTime({ at, date = false }: { at: number | null; date?: boolean }) {
  if (at === null) return "Unknown";
  return <time dateTime={new Date(at).toISOString()}>{(date ? dateClock : clock).format(at)}</time>;
}

function FlareChip({ value }: { value: string }) {
  return <span className={styles.chip} data-class={value.charAt(0)}>{value}</span>;
}

function flareTarget(id: string) {
  return `swpc-flare-${id}`;
}

function ErrorState({ title, error, action, expanded }: {
  title: string;
  error: PanelError & { retryAt?: number };
  action: () => Promise<void>;
  expanded: boolean;
}) {
  return (
    <PanelState state="error" title={title} headingLevel={expanded ? 2 : 3} error={error}>
      <form action={action}><RetryButton nextAttemptAt={error.retryAt} /></form>
    </PanelState>
  );
}

function LatestFlare({ flare, heading: Heading }: { flare: SwpcFlare; heading: "h2" | "h3" }) {
  return (
    <section className={styles.subsection} aria-labelledby="sun-latest-flare-heading">
      <Heading id="sun-latest-flare-heading" className={styles.subheading}>
        <svg aria-hidden="true" className={styles.glyph} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <circle cx="6.25" cy="9.75" r="3.75" />
          <path d="M10.25 5.75 12 4m-4.25.5.25-2m3.75 5.75 2-.25" />
        </svg>
        Latest flare <FlareChip value={flare.maxClass} />
      </Heading>
      <dl className={styles.times}>
        <div><dt>Begin</dt><dd><FlareTime at={flare.beginAt} date /></dd></div>
        <div><dt>Peak</dt><dd><FlareTime at={flare.maxAt} date /></dd></div>
        <div><dt>End</dt><dd><FlareTime at={flare.endAt} date /></dd></div>
        {flare.ratioAt !== null && <div><dt>Peak ratio</dt><dd><FlareTime at={flare.ratioAt} date /></dd></div>}
      </dl>
    </section>
  );
}

function FlareList({ children, heading: Heading, id, title }: {
  children: ReactNode;
  heading: "h2" | "h3";
  id: string;
  title: string;
}) {
  return (
    <section className={styles.subsection} aria-labelledby={id}>
      <Heading id={id} className={styles.subheading}>{title}</Heading>
      {children}
    </section>
  );
}

function History({ flares, heading }: { flares: SwpcFlare[]; heading: "h2" | "h3" }) {
  return (
    <FlareList heading={heading} id="sun-flare-history-heading" title="Last 7 days · NOAA SWPC">
      {flares.length > 0 ? (
        <ul className={styles.eventList} aria-labelledby="sun-flare-history-heading">
          {flares.map((flare) => (
            <li className={styles.flareRow} key={flare.id} id={flareTarget(flare.id)} tabIndex={-1}>
              <FlareChip value={flare.maxClass} />
              <span>Peak <FlareTime at={flare.maxAt} date /></span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.quiet}>
          <Image src="/assets/sun-icons/quiet-sun.png" width={200} height={200} className={styles.quietIcon} alt="" unoptimized />
          No C-class or stronger flares in the last 7 days.
        </p>
      )}
    </FlareList>
  );
}

function DonkiHistory({ flares, heading }: { flares: DonkiFlare[]; heading: "h2" | "h3" }) {
  return (
    <FlareList heading={heading} id="sun-donki-flare-history-heading" title="Last 30 days · NASA DONKI">
      {flares.length > 0 ? (
        <ul className={styles.eventList} aria-labelledby="sun-donki-flare-history-heading">
          {flares.map((flare) => (
            <li className={styles.flareRow} key={flare.id}>
              <FlareChip value={flare.maxClass} />
              <span>Peak <FlareTime at={flare.maxAt} date /></span>
              {flare.location && <span>Source region {flare.location}</span>}
              {flare.link && <a href={flare.link}>DONKI analysis</a>}
            </li>
          ))}
        </ul>
      ) : <p className={styles.quiet}>No C-class or stronger flares catalogued by DONKI in the last 30 days.</p>}
    </FlareList>
  );
}

function chartMarkers(series: XraySeries, flares: SwpcFlare[], expanded: boolean): FlareMarker[] {
  const markers: FlareMarker[] = [];
  for (const flare of flares) {
    const { maxAt } = flare;
    if (maxAt === null || maxAt < series.startsAt || maxAt > series.endsAt) continue;
    const tolerance = expanded ? 10 * 60_000 : 60_000;
    const value = flare.maxFlux ?? series.long.find(([offset]) => (
      Math.abs(series.startsAt + offset * 1_000 - maxAt) <= tolerance
    ))?.[1];
    if (value === undefined) continue;
    markers.push({
      id: flare.id, at: maxAt, value, flareClass: flare.maxClass,
      target: isStrongFlare(flare.maxClass) ? flareTarget(flare.id) : undefined,
    });
  }
  return markers;
}

export function XrayLoading({ view }: { view?: PanelView }) {
  return (
    <PanelFrame {...frame} state="loading" view={view}>
      <div className={styles.loading}>
        <p role="status">Loading solar flare data…</p>
        <div aria-hidden="true" />
      </div>
    </PanelFrame>
  );
}

export async function XrayPanel({ now, view = "dashboard" }: { now: Date; view?: PanelView }) {
  const expanded = view === "expanded";
  const range = expanded ? "7d" : "1d";
  const Heading = expanded ? "h2" : "h3";
  const [flux, latest, swpc, donki] = await getSolarFlares(now, range);
  if (flux.status === "error") {
    return (
      <PanelFrame {...frame} view={view} state="error">
        <ErrorState title="Solar X-ray flux unavailable" error={flux} action={retryXray.bind(null, range)} expanded={expanded} />
      </PanelFrame>
    );
  }

  const series = flux.data;
  const [, current] = series.long.at(-1)!;
  const [peakOffset, peak] = series.dayPeak;
  const observedToday = Math.floor(series.endsAt / utcDay) === Math.floor(now.getTime() / utcDay);
  const stale = now.getTime() - series.endsAt > staleAfterMs;
  return (
    <PanelFrame {...frame} view={view} state="ready">
      <div className={styles.content}>
        <p className={styles.headline} data-freshness={stale ? "stale" : "fresh"}>
          {stale ? "Last measured" : "Now"} <FlareChip value={fluxClass(current)} />
          {observedToday && <> · Today’s peak {fluxClass(peak)} at <FlareTime at={series.startsAt + peakOffset * 1_000} /></>}
        </p>
        <FluxChart series={series} expanded={expanded} markers={chartMarkers(series, swpc.status === "ready" ? swpc.data : [], expanded)} />
        <SourceStamp source="NOAA SWPC · GOES" observedAt={series.endsAt} retrievedAt={flux.retrievedAt} stale={stale} />
        {latest.status === "error"
          ? <ErrorState title="Latest flare unavailable" error={latest} action={retryLatestFlare} expanded={expanded} />
          : <LatestFlare flare={latest.data} heading={Heading} />}
        {swpc.status === "error"
          ? <ErrorState title="SWPC flare history unavailable" error={swpc} action={retrySwpcFlares} expanded={expanded} />
          : <History flares={swpc.data.filter(({ maxClass }) => isStrongFlare(maxClass))} heading={Heading} />}
        {donki.status === "error"
          ? <ErrorState title="DONKI flare history unavailable" error={donki} action={retryDonkiFlares} expanded={expanded} />
          : <DonkiHistory flares={donki.status === "ready" ? donki.data.filter(({ maxClass }) => isStrongFlare(maxClass)) : []} heading={Heading} />}
      </div>
    </PanelFrame>
  );
}
