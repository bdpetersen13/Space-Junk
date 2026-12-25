import Image from "next/image";
import { NetText } from "@/components/console/countdown.client";
import { SourceStamp } from "@/components/console/source-stamp";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { LaunchStatusChip, WebcastLiveChip } from "@/components/launches/launch-chip";
import { LaunchMedia } from "@/components/launches/launch-media.client";
import { Ll2ErrorState } from "@/components/launches/ll2-error-state";
import { getUpcoming10 } from "@/lib/server/sources/ll2";
import { classifyPrecision, formatScheduleDate } from "@/lib/sources/ll2/enums";
import type { LaunchRecord } from "@/lib/sources/ll2/launches";
import { retryUpcomingLaunches } from "./actions";
import styles from "./schedule.module.css";

const frame = {
  id: "launches-upcoming",
  title: "Launch Schedule",
  expandedHref: "/panels/launches-upcoming?from=launches-crew",
};

const windowFmt = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
  hourCycle: "h23",
});

function formatWindow(launch: LaunchRecord): string | null {
  if (!launch.windowStart || !launch.windowEnd) return null;
  const kind = classifyPrecision(launch.netPrecision).kind;
  if (kind !== "exact" && kind !== "hour") return null;
  const start = Date.parse(launch.windowStart);
  const end = Date.parse(launch.windowEnd);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  return start === end
    ? `Instantaneous · ${windowFmt.format(start)} UTC`
    : `${windowFmt.format(start)}–${windowFmt.format(end)} UTC`;
}

export function LaunchesUpcomingLoading({ view }: { view?: PanelView } = {}) {
  return (
    <PanelFrame {...frame} state="loading" view={view}>
      <div className={styles.body}>
        <p role="status">Loading launch schedule…</p>
        <div className={styles.skeleton} aria-hidden="true" />
      </div>
    </PanelFrame>
  );
}

export async function LaunchesUpcomingPanel({
  now = new Date(),
  view = "dashboard",
}: {
  now?: Date;
  view?: PanelView;
} = {}) {
  const result = await getUpcoming10();
  const headingLevel = view === "expanded" ? 2 : 3;

  if (result.status === "error") {
    return (
      <PanelFrame {...frame} state="error" view={view}>
        <Ll2ErrorState
          error={result}
          title="Launch schedule unavailable"
          pausedTitle="Launch data paused"
          headingLevel={headingLevel}
          retryAction={retryUpcomingLaunches}
        />
      </PanelFrame>
    );
  }

  if (result.status === "empty") {
    return (
      <PanelFrame {...frame} state="empty" view={view}>
        <PanelState
          state="empty"
          title="No upcoming launches listed."
          detail="Launch Library 2 returned zero upcoming launches."
          headingLevel={headingLevel}
          icon={<Image src="/assets/launches-icons/no-launches.png" alt="" width={64} height={64} unoptimized />}
        />
      </PanelFrame>
    );
  }

  const nowMs = now.getTime();

  return (
    <PanelFrame {...frame} state="ready" view={view}>
      <div className={styles.body}>
        <ul className={styles.list} aria-label="Upcoming launches">
          {result.data.map((launch) => {
            const schedule = formatScheduleDate(launch.net, launch.netPrecision, nowMs);
            const vehicle = [launch.rocket, launch.provider].filter(Boolean).join(" · ");
            const padText = launch.pad
              ? [launch.pad.name, launch.pad.location].filter(Boolean).join(" · ")
              : null;
            const windowText = formatWindow(launch);
            const orbit = launch.mission?.orbitName
              ? launch.mission.orbitAbbrev
                ? `${launch.mission.orbitName} (${launch.mission.orbitAbbrev})`
                : launch.mission.orbitName
              : null;

            return (
              <li key={launch.id} className={styles.item}>
                <details className={styles.disclosure} open={view === "expanded" ? true : undefined}>
                  <summary className={styles.summaryRow}>
                    <div className={styles.rowMain}>
                      <span className={styles.date}>
                        <NetText text={schedule.text} usesNetPrefix={schedule.usesNetPrefix} />
                      </span>
                      <span className={styles.name}>{launch.title}</span>
                      <span className={styles.meta}>
                        {[vehicle, launch.pad?.shortLocation].filter(Boolean).join(" · ")}
                      </span>
                    </div>
                    <div className={styles.rowChips}>
                      {launch.webcastLive && <WebcastLiveChip />}
                      <LaunchStatusChip label={launch.status.label} tone={launch.status.tone} />
                    </div>
                  </summary>
                  <div className={styles.expandedContent}>
                    <div className={styles.expandedText}>
                      {launch.mission?.description ? (
                        <p className={styles.description}>{launch.mission.description}</p>
                      ) : (
                        <p className={styles.muted}>No mission description listed.</p>
                      )}
                      <dl className={styles.detailFacts}>
                        {padText && (
                          <div>
                            <dt>Pad</dt>
                            <dd>{padText}</dd>
                          </div>
                        )}
                        {windowText && (
                          <div>
                            <dt>Window</dt>
                            <dd>{windowText}</dd>
                          </div>
                        )}
                        {(launch.mission?.type || orbit) && (
                          <div>
                            <dt>Mission</dt>
                            <dd>{[launch.mission?.type, orbit].filter(Boolean).join(" · ")}</dd>
                          </div>
                        )}
                      </dl>
                    </div>
                    {launch.image && (
                      <LaunchMedia image={launch.image} alt={`${launch.name} mission`} compact />
                    )}
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
        <SourceStamp source="Launch Library 2" retrievedAt={result.retrievedAt} />
      </div>
    </PanelFrame>
  );
}
