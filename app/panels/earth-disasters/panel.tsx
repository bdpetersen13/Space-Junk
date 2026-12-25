import Image from "next/image";
import { SourceStamp } from "@/components/console/source-stamp";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { PanelViewLink } from "@/components/dashboard/panel-view-link.client";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { EarthFocusButton } from "@/components/earth/earth-focus.client";
import { retrySource } from "@/lib/server/retry-source";
import { gdacsTag, getGdacs } from "@/lib/server/sources/gdacs";
import { disasterTypes, type Disaster, type DisasterType } from "@/lib/sources/gdacs/events";
import styles from "../earth-quakes/hazards.module.css";

const frame = { id: "earth-disasters", title: "Disaster Alerts", expandedHref: "/panels/earth-disasters?from=earth" };
const date = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
const icons = {
  EQ: "earth-icons/earthquake.png", TC: "earth-icons/tropical-cyclone.png",
  FL: "earth-icons/flood.png", VO: "eonet-icons/volcano.png", DR: "earth-icons/drought.png", WF: "eonet-icons/wildfire.png",
} satisfies Record<DisasterType, string>;

function EventDate({ value }: { value: number }) {
  return <time dateTime={new Date(value).toISOString().slice(0, 10)}>{date.format(value)}</time>;
}

export function DisasterCard({ event, layer = "gdacs" }: { event: Disaster; layer?: "gdacs" | "cyclones" }) {
  return <li className={styles.card}>
    <div className={styles.rowTop}>
      <Image src={`/assets/${icons[event.type]}`} alt={disasterTypes[event.type]} width={27} height={27} unoptimized />
      <EarthFocusButton className={styles.focus} fallbackHref={event.href} target={{
        layer, id: event.id, longitude: event.longitude, latitude: event.latitude,
        title: event.name, detail: `${event.alert} GDACS alert`, href: event.href,
        observedAt: event.updatedAt ?? event.startedAt,
      }}>{event.name}</EarthFocusButton>
      <span className={styles.chip} data-level={event.alert.toLowerCase()}>{event.alert}</span>
    </div>
    {event.severity && <p>{event.severity}</p>}
    <div className={styles.meta}>
      {event.type === "DR" || event.endedAt === null
        ? <span>Ongoing since <EventDate value={event.startedAt} /></span>
        : <span><EventDate value={event.startedAt} /> – <EventDate value={event.endedAt} /></span>}
      <a className={styles.sourceLink} href={event.href}>GDACS report</a>
    </div>
  </li>;
}

export async function retryGdacs() {
  "use server";
  await retrySource(gdacsTag, () => getGdacs(false));
}

export function EarthDisastersLoading({ view }: { view?: PanelView } = {}) {
  return <PanelFrame {...frame} view={view} state="loading">
    <div className={styles.body}>
      <p role="status">Loading disaster alerts…</p>
      <div className={styles.skeleton} aria-hidden="true" />
    </div>
  </PanelFrame>;
}

export async function EarthDisastersPanel({ view = "dashboard" }: { view?: PanelView } = {}) {
  const result = await getGdacs();
  const expanded = view === "expanded";
  const headingLevel = expanded ? 2 : 3;
  return <PanelFrame {...frame} view={view} state={result.status} label="GDACS · Current Orange and Red alerts">
    <div className={styles.body}>
      {result.status === "ready" && <>
        <ul className={styles.list}>
          {(expanded ? result.data : result.data.slice(0, 5)).map((event) => <DisasterCard key={event.id} event={event} />)}
        </ul>
        {!expanded && result.data.length > 5 && <PanelViewLink className={styles.sourceLink} href={frame.expandedHref}>
          View all {result.data.length} alerts
        </PanelViewLink>}
      </>}
      {result.status === "empty" && <PanelState state="empty" title="No current Orange or Red alerts."
        detail="This view includes earthquakes, cyclones, floods, volcanic activity, droughts, and wildfires." headingLevel={headingLevel} />}
      {result.status === "error" && <PanelState state="error" title="Disaster alerts unavailable" error={result} headingLevel={headingLevel}>
        <form action={retryGdacs}><RetryButton nextAttemptAt={result.nextAttemptAt ?? result.retryAt} /></form>
      </PanelState>}
      <p className={styles.note}>GDACS estimates humanitarian impact using Green, Orange, and Red alert levels. Hazard magnitudes measure the strength of the event.</p>
      {result.status !== "error" && <SourceStamp source="GDACS (European Commission, UN)" retrievedAt={result.retrievedAt} />}
    </div>
  </PanelFrame>;
}
