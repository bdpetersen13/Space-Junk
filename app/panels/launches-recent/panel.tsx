import Image from "next/image";
import { SourceStamp } from "@/components/console/source-stamp";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { LaunchStatusChip } from "@/components/launches/launch-chip";
import { LaunchesGlyph } from "@/components/launches/launches-glyph";
import { Ll2ErrorState } from "@/components/launches/ll2-error-state";
import { getPrevious10 } from "@/lib/server/sources/ll2";
import { readYearToDateAttempts } from "@/lib/sources/ll2/launches";
import styles from "../launches-upcoming/schedule.module.css";
import { retryRecentLaunches } from "./actions";

const frame = {
  id: "launches-recent",
  title: "Recent Launches",
  expandedHref: "/panels/launches-recent?from=launches-crew",
};

const recentDateFmt = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
  hourCycle: "h23",
});

export function LaunchesRecentLoading({ view }: { view?: PanelView } = {}) {
  return (
    <PanelFrame {...frame} state="loading" view={view}>
      <div className={styles.body}>
        <p role="status">Loading recent launches…</p>
        <div className={styles.skeleton} aria-hidden="true" />
      </div>
    </PanelFrame>
  );
}

export async function LaunchesRecentPanel({ view = "dashboard" }: { view?: PanelView } = {}) {
  const result = await getPrevious10();
  const headingLevel = view === "expanded" ? 2 : 3;

  if (result.status === "error") {
    return (
      <PanelFrame {...frame} state="error" view={view}>
        <Ll2ErrorState
          error={result}
          title="Recent launches unavailable"
          pausedTitle="Launch data paused"
          headingLevel={headingLevel}
          retryAction={retryRecentLaunches}
        />
      </PanelFrame>
    );
  }

  if (result.status === "empty") {
    return (
      <PanelFrame {...frame} state="empty" view={view}>
        <PanelState
          state="empty"
          title="No recent launches listed."
          detail="Launch Library 2 returned zero completed launches."
          headingLevel={headingLevel}
          icon={<Image src="/assets/launches-icons/no-launches.png" alt="" width={64} height={64} unoptimized />}
        />
      </PanelFrame>
    );
  }

  const ytd = readYearToDateAttempts(result.data);

  return (
    <PanelFrame {...frame} state="ready" view={view}>
      <div className={styles.body}>
        <div>
          {ytd && (
            <p className={styles.metric}>
              <LaunchesGlyph name="rocket" />
              <span>
                Orbital launch attempts in {ytd.year}: <strong>{ytd.count}</strong>
              </span>
            </p>
          )}
          <ul className={styles.list} aria-label="Recent launches">
            {result.data.map((launch) => {
              const vehicle = [launch.rocket, launch.provider].filter(Boolean).join(" · ");
              return (
                <li key={launch.id} className={styles.item}>
                  <div className={styles.staticRow}>
                    <div className={styles.rowMain}>
                      <time className={styles.date} dateTime={launch.net}>
                        {recentDateFmt.format(launch.netMs)} UTC
                      </time>
                      <span className={styles.name}>{launch.title}</span>
                      {vehicle && <span className={styles.meta}>{vehicle}</span>}
                    </div>
                    <div className={styles.rowChips}>
                      <LaunchStatusChip label={launch.status.label} tone={launch.status.tone} />
                    </div>
                  </div>
                  {launch.failReason && (
                    <details className={styles.failureDetails} open={view === "expanded" ? true : undefined}>
                      <summary className={styles.failureToggle}>Failure reason</summary>
                      <p className={styles.failureReason}>{launch.failReason}</p>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
        <SourceStamp source="Launch Library 2" retrievedAt={result.retrievedAt} />
      </div>
    </PanelFrame>
  );
}
