import Image from "next/image";
import { SourceStamp } from "@/components/console/source-stamp";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { EarthFocusButton } from "@/components/earth/earth-focus.client";
import { retrySource } from "@/lib/server/retry-source";
import { getGdacs } from "@/lib/server/sources/gdacs";
import { getNhcStorms, nhcTag } from "@/lib/server/sources/nhc";
import { stormClassification, type Storm } from "@/lib/sources/nhc/storms";
import { DisasterCard, retryGdacs } from "../earth-disasters/panel";
import styles from "../earth-quakes/hazards.module.css";

const frame = { id: "earth-storms", title: "Tropical Cyclones", expandedHref: "/panels/earth-storms?from=earth" };
const nhc = "https://www.nhc.noaa.gov/";
const advisoryTime = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC", timeZoneName: "short", hourCycle: "h23",
});
const position = new Intl.NumberFormat("en", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const noNhcStorms = "No active tropical cyclones in NHC basins.";

function StormCard({ storm }: { storm: Storm }) {
  const classification = stormClassification(storm.classification);
  const intensity = `${storm.intensityKt} kt (${Math.round(storm.intensityKt * 1.852)} km/h)`;
  const latitude = `${position.format(Math.abs(storm.latitude))}°${storm.latitude < 0 ? "S" : "N"}`;
  const longitude = `${position.format(Math.abs(storm.longitude))}°${storm.longitude < 0 ? "W" : "E"}`;
  const links = [
    { label: "Public advisory", href: storm.advisoryUrl },
    { label: "Forecast graphics", href: storm.forecastUrl },
  ];
  return <li className={styles.card}>
    <div className={styles.rowTop}>
      <Image src="/assets/earth-icons/tropical-cyclone.png" alt="" width={27} height={27} unoptimized />
      <EarthFocusButton className={styles.focus} fallbackHref={storm.advisoryUrl ?? nhc} target={{
        layer: "cyclones", id: storm.id, longitude: storm.longitude, latitude: storm.latitude,
        title: storm.name, detail: `${classification} · ${intensity}`, href: storm.advisoryUrl ?? nhc, observedAt: storm.updatedAt,
      }}>{storm.name}</EarthFocusButton>
      <span className={styles.chip}>{classification}</span>
    </div>
    <dl className={styles.details}>
      <div><dt>Intensity</dt><dd>{intensity}</dd></div>
      <div><dt>Pressure</dt><dd>{storm.pressureMb} mb</dd></div>
      <div><dt>Position</dt><dd>{latitude}, {longitude}</dd></div>
      {(storm.movementDegrees !== null || storm.movementMph !== null) && <div><dt>Movement</dt><dd>
        {storm.movementDegrees !== null && `${storm.movementDegrees}° from north`}
        {storm.movementDegrees !== null && storm.movementMph !== null && " · "}
        {storm.movementMph !== null && `${storm.movementMph} mph`}
      </dd></div>}
      <div><dt>Last update</dt><dd><time dateTime={new Date(storm.updatedAt).toISOString()}>{advisoryTime.format(storm.updatedAt)}</time></dd></div>
    </dl>
    <div className={styles.meta}>
      {links.map(({ label, href }) => href && <a className={styles.sourceLink} key={label} href={href}>{label}</a>)}
      {!storm.advisoryUrl && !storm.forecastUrl && <a className={styles.sourceLink} href={nhc}>NOAA NHC</a>}
    </div>
  </li>;
}

export function EarthStormsLoading({ view }: { view?: PanelView } = {}) {
  return <PanelFrame {...frame} view={view} state="loading">
    <div className={styles.body}>
      <p role="status">Loading tropical cyclones…</p>
      <div className={styles.skeleton} aria-hidden="true" />
    </div>
  </PanelFrame>;
}

export async function EarthStormsPanel({ now = new Date(), view = "dashboard" }: { now?: Date; view?: PanelView } = {}) {
  const [local, alerts] = await Promise.all([getNhcStorms(), getGdacs()]);
  const global = alerts.status === "ready" ? alerts.data.filter((event) => event.type === "TC") : [];
  const state = local.status === "ready" || global.length > 0 ? "ready"
    : local.status === "error" || alerts.status === "error" ? "error" : "empty";
  const month = now.getUTCMonth() + 1;
  const seasonNote = month < 6 || month === 12 ? " (Atlantic hurricane season runs Jun 1 – Nov 30)" : "";
  const Heading = view === "expanded" ? "h2" : "h3";
  const headingLevel = view === "expanded" ? 2 : 3;

  async function retryNhc() {
    "use server";
    await retrySource(nhcTag, () => getNhcStorms(false));
  }

  return <PanelFrame {...frame} view={view} state={state} label="NOAA NHC and GDACS">
    <div className={styles.body}>
      {state === "empty" ? <PanelState state="empty" title={noNhcStorms} headingLevel={headingLevel}
        detail={`GDACS has no current Orange or Red tropical cyclone alerts.${seasonNote}`}
        icon={<Image src="/assets/earth-icons/no-storms.png" alt="" width={52} height={52} unoptimized />} /> : <>
        <section className={styles.feed} aria-label="NOAA NHC basins">
          {local.status === "ready" && <>
            <Heading>NOAA NHC basins</Heading>
            <ul className={styles.list}>{local.data.storms.map((storm) => <StormCard key={storm.id} storm={storm} />)}</ul>
            {local.data.dropped > 0 && <p className={styles.note} role="status" data-error-kind="schema">
              NOAA NHC skipped {local.data.dropped} malformed storm {local.data.dropped === 1 ? "record" : "records"}.
            </p>}
          </>}
          {local.status === "empty" && <p className={styles.note}>{noNhcStorms}{seasonNote}</p>}
          {local.status === "error" && <PanelState state="error" title="NOAA NHC storms unavailable" error={local} headingLevel={headingLevel}>
            <form action={retryNhc}><RetryButton nextAttemptAt={local.nextAttemptAt ?? local.retryAt} /></form>
          </PanelState>}
        </section>
        <section className={styles.feed} aria-label="Global tropical cyclone alerts">
          {global.length > 0 && <>
            <Heading>Global alerts</Heading>
            <ul className={styles.list}>{global.map((event) => <DisasterCard key={event.id} event={event} layer="cyclones" />)}</ul>
          </>}
          {alerts.status === "error" && <PanelState state="error" title="GDACS cyclone alerts unavailable" error={alerts} headingLevel={headingLevel}>
            <form action={retryGdacs}><RetryButton nextAttemptAt={alerts.nextAttemptAt ?? alerts.retryAt} /></form>
          </PanelState>}
        </section>
      </>}
      {local.status !== "error" && <SourceStamp source="NOAA NHC" retrievedAt={local.retrievedAt} />}
      {alerts.status !== "error" && <SourceStamp source="GDACS (European Commission, UN)" retrievedAt={alerts.retrievedAt} />}
    </div>
  </PanelFrame>;
}
