import { SourceStamp } from "@/components/console/source-stamp";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { cmeTypes, type Cme } from "@/lib/sources/donki/cme";
import { retryCmes } from "./actions";
import { getCoronalMassEjections } from "./data";
import styles from "./sun-cme.module.css";

const frame = { id: "sun-cme", title: "Coronal Mass Ejections", expandedHref: "/panels/sun-cme?from=sun" };
const compactCount = 3;
const clock = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC", timeZoneName: "short", hourCycle: "h23",
});

function CmeRow({ event }: { event: Cme }) {
  const { startedAt, analysis, id, note, link, location } = event;
  return (
    <li className={styles.event}>
      <div className={styles.eventHeading}>
        <time dateTime={new Date(startedAt).toISOString()}>{clock.format(startedAt)}</time>
        {link && <a href={link}>DONKI<span className="sr-only"> analysis for {clock.format(startedAt)}</span></a>}
      </div>
      <dl className={styles.metrics}>
        <div><dt>Speed</dt><dd>{analysis?.speed == null ? "—" : `${analysis.speed} km/s`}</dd></div>
        <div>
          <dt>Type</dt>
          <dd>
            {analysis?.type ? (
              <span className={styles.type} tabIndex={0} aria-describedby={`cme-type-${id}`}>
                {analysis.type}
                <span role="tooltip" id={`cme-type-${id}`} className={styles.tooltip}>{cmeTypes[analysis.type]}</span>
              </span>
            ) : "—"}
          </dd>
        </div>
        <div><dt>Half angle</dt><dd>{analysis?.halfAngle == null ? "—" : `${analysis.halfAngle}°`}</dd></div>
        <div><dt>Source location</dt><dd>{location ?? "—"}</dd></div>
      </dl>
      {note && <p className={styles.note}>{note.length === 240 ? `${note}…` : note}</p>}
    </li>
  );
}

export function CmeLoading({ view }: { view?: PanelView }) {
  return (
    <PanelFrame {...frame} state="loading" view={view}>
      <div className={styles.loading}>
        <p role="status">Loading coronal mass ejections…</p>
        <div aria-hidden="true" />
      </div>
    </PanelFrame>
  );
}

export async function CmePanel({ now, view = "dashboard" }: { now: Date; view?: PanelView }) {
  const result = await getCoronalMassEjections(now);
  const expanded = view === "expanded";
  return (
    <PanelFrame {...frame} view={view} state={result.status}>
      {result.status === "error" ? (
        <PanelState state="error" title="CME data unavailable" headingLevel={expanded ? 2 : 3} error={result}>
          <form action={retryCmes}><RetryButton nextAttemptAt={result.retryAt} /></form>
        </PanelState>
      ) : result.status === "empty" ? (
        <PanelState state="empty" title="No CMEs catalogued in the last 30 days." detail="NASA DONKI" headingLevel={expanded ? 2 : 3} />
      ) : (
        <div className={styles.content}>
          <p className={styles.count}>
            <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <circle cx="4.75" cy="8" r="2.75" />
              <path d="M8.5 3c3 .5 5 2.5 5 5s-2 4.5-5 5" />
            </svg>
            {result.data.length} {result.data.length === 1 ? "event" : "events"} · last 30 days
          </p>
          <ul className={styles.events} aria-label="Coronal mass ejection events">
            {(expanded ? result.data : result.data.slice(0, compactCount)).map((event) => <CmeRow key={event.id} event={event} />)}
          </ul>
          <SourceStamp source="NASA DONKI" retrievedAt={result.retrievedAt} />
        </div>
      )}
    </PanelFrame>
  );
}
