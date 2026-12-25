import { NetText } from "@/components/console/countdown.client";
import { SourceStamp } from "@/components/console/source-stamp";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { EventTypeChip, WebcastLiveChip } from "@/components/launches/launch-chip";
import { LaunchesGlyph } from "@/components/launches/launches-glyph";
import { Ll2ErrorState } from "@/components/launches/ll2-error-state";
import { getEvents10 } from "@/lib/server/sources/ll2";
import { formatScheduleDate } from "@/lib/sources/ll2/enums";
import { retryCrewEvents } from "./actions";
import styles from "./events.module.css";

const frame = {
  id: "crew-events",
  title: "Upcoming Events",
  expandedHref: "/panels/crew-events?from=launches-crew",
};

export function CrewEventsLoading({ view }: { view?: PanelView } = {}) {
  return (
    <PanelFrame {...frame} state="loading" view={view}>
      <div className={styles.body}>
        <p role="status">Loading upcoming spaceflight events…</p>
        <div className={styles.skeleton} aria-hidden="true" />
      </div>
    </PanelFrame>
  );
}

export async function CrewEventsPanel({
  now = new Date(),
  view = "dashboard",
}: {
  now?: Date;
  view?: PanelView;
} = {}) {
  const result = await getEvents10();
  const headingLevel = view === "expanded" ? 2 : 3;

  if (result.status === "error") {
    return (
      <PanelFrame {...frame} state="error" view={view}>
        <Ll2ErrorState
          error={result}
          title="Upcoming events unavailable"
          pausedTitle="Launch data paused"
          headingLevel={headingLevel}
          retryAction={retryCrewEvents}
        />
      </PanelFrame>
    );
  }

  if (result.status === "empty") {
    return (
      <PanelFrame {...frame} state="empty" view={view}>
        <PanelState
          state="empty"
          title="No upcoming events listed."
          detail="Launch Library 2 returned zero scheduled spaceflight events."
          headingLevel={headingLevel}
        />
      </PanelFrame>
    );
  }

  const nowMs = now.getTime();
  const listClass = view === "expanded" ? styles.expandedList : styles.timeline;

  return (
    <PanelFrame {...frame} state="ready" view={view}>
      <div className={styles.body}>
        <ol className={listClass} aria-label="Upcoming spaceflight events">
          {result.data.map((event) => {
            const schedule = formatScheduleDate(event.date, event.datePrecision, nowMs);
            const webcast = event.vidUrls[0] ?? null;
            const info = event.infoUrls[0] ?? null;

            return (
              <li key={event.id} className={styles.card}>
                <div className={styles.cardTop}>
                  <span className={styles.date}>
                    <NetText text={schedule.text} usesNetPrefix={schedule.usesNetPrefix} />
                  </span>
                  <div className={styles.chips}>
                    {event.webcastLive && <WebcastLiveChip />}
                    <EventTypeChip type={event.type} />
                  </div>
                </div>
                <p className={styles.name}>{event.name}</p>
                {event.location && <p className={styles.location}>{event.location}</p>}
                {event.description && (
                  <p className={view === "expanded" ? styles.descriptionExpanded : styles.description}>
                    {event.description}
                  </p>
                )}
                {(webcast || info) && (
                  <div className={styles.links}>
                    {webcast && (
                      <a className={styles.link} href={webcast.url}>
                        <LaunchesGlyph name="webcast" />
                        <span>{webcast.title ?? "Watch webcast"}</span>
                        <span aria-hidden="true">↗</span>
                      </a>
                    )}
                    {info && (
                      <a className={styles.link} href={info.url}>
                        <span>{info.title ?? "Event details"}</span>
                        <span aria-hidden="true">↗</span>
                      </a>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        <SourceStamp source="Launch Library 2" retrievedAt={result.retrievedAt} />
      </div>
    </PanelFrame>
  );
}
