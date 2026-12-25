import Image from "next/image";
import { Countdown } from "@/components/console/countdown.client";
import { SourceStamp } from "@/components/console/source-stamp";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { LaunchStatusChip, WebcastLiveChip } from "@/components/launches/launch-chip";
import { LaunchMedia } from "@/components/launches/launch-media.client";
import { LaunchesGlyph } from "@/components/launches/launches-glyph";
import { Ll2ErrorState } from "@/components/launches/ll2-error-state";
import { getHeroLaunch } from "@/lib/server/sources/ll2";
import { classifyPrecision } from "@/lib/sources/ll2/enums";
import type { LaunchRecord } from "@/lib/sources/ll2/launches";
import { retryNextLaunch } from "./actions";
import styles from "./launches-next.module.css";

const frame = {
  id: "launches-next",
  title: "Next Launch",
  expandedHref: "/panels/launches-next?from=launches-crew",
};

const windowTime = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
  hourCycle: "h23",
});

function formatLaunchWindow(launch: LaunchRecord): string | null {
  if (!launch.windowStart || !launch.windowEnd) return null;
  const precisionKind = classifyPrecision(launch.netPrecision).kind;
  if (precisionKind !== "exact" && precisionKind !== "hour") return null;
  const start = Date.parse(launch.windowStart);
  const end = Date.parse(launch.windowEnd);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  if (start === end) return `Instantaneous · ${windowTime.format(start)} UTC`;
  return `${windowTime.format(start)}–${windowTime.format(end)} UTC`;
}

function formatMissionSummary(launch: LaunchRecord): string | null {
  if (!launch.mission) return null;
  const orbit = launch.mission.orbitName
    ? launch.mission.orbitAbbrev
      ? `${launch.mission.orbitName} (${launch.mission.orbitAbbrev})`
      : launch.mission.orbitName
    : null;
  const parts = [launch.mission.type, orbit].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : launch.mission.name;
}

export function LaunchesNextLoading({ view }: { view?: PanelView } = {}) {
  return (
    <PanelFrame {...frame} state="loading" view={view}>
      <div className={styles.loading}>
        <p role="status">Loading next launch…</p>
        <div className={styles.skeleton} aria-hidden="true" />
      </div>
    </PanelFrame>
  );
}

export async function LaunchesNextPanel({
  now = new Date(),
  view = "dashboard",
}: {
  now?: Date;
  view?: PanelView;
} = {}) {
  const result = await getHeroLaunch(now.getTime());
  const headingLevel = view === "expanded" ? 2 : 3;

  if (result.status === "error") {
    return (
      <PanelFrame {...frame} state="error" view={view}>
        <Ll2ErrorState
          error={result}
          title="Next launch unavailable"
          pausedTitle="Launch data paused"
          headingLevel={headingLevel}
          retryAction={retryNextLaunch}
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
          detail="Launch Library 2 has no scheduled upcoming launches in this window."
          headingLevel={headingLevel}
          icon={<Image src="/assets/launches-icons/no-launches.png" alt="" width={64} height={64} unoptimized />}
        />
      </PanelFrame>
    );
  }

  const launch = result.data;
  const TitleHeading = view === "expanded" ? "h2" : "h3";
  const vehicleLine = [launch.rocket, launch.provider].filter(Boolean).join(" · ");
  const padLine = launch.pad
    ? [launch.pad.name, launch.pad.location].filter(Boolean).join(" · ")
    : null;
  const windowLine = formatLaunchWindow(launch);
  const missionLine = formatMissionSummary(launch);
  const primaryWebcast = launch.vidUrls[0] ?? null;

  return (
    <PanelFrame {...frame} state="ready" view={view}>
      <div className={styles.body}>
        <div className={styles.grid}>
          <LaunchMedia image={launch.image} alt={`${launch.name} launch`} />
          <div className={styles.details}>
            <div className={styles.titleRow}>
              <TitleHeading className={styles.launchTitle}>{launch.title}</TitleHeading>
              <div className={styles.badges}>
                {launch.webcastLive && <WebcastLiveChip />}
                <LaunchStatusChip label={launch.status.label} tone={launch.status.tone} />
              </div>
            </div>

            {vehicleLine && (
              <p className={styles.vehicle}>
                <LaunchesGlyph name="rocket" />
                <span>{vehicleLine}</span>
              </p>
            )}

            <Countdown
              net={launch.net}
              precisionId={launch.netPrecision?.id}
              precisionName={launch.netPrecision?.name}
              precisionAbbrev={launch.netPrecision?.abbrev}
              statusAbbrev={launch.status.abbrev}
              initialNowMs={now.getTime()}
            />

            <dl className={styles.facts}>
              {windowLine && (
                <div>
                  <dt>Window</dt>
                  <dd>{windowLine}</dd>
                </div>
              )}
              {padLine && (
                <div>
                  <dt>Pad</dt>
                  <dd>{padLine}</dd>
                </div>
              )}
              {missionLine && (
                <div>
                  <dt>Mission</dt>
                  <dd>{missionLine}</dd>
                </div>
              )}
              {(launch.probability !== null || launch.weatherConcerns !== null) && (
                <div>
                  <dt>Weather</dt>
                  <dd className={styles.weatherLine}>
                    <LaunchesGlyph name="weather" />
                    <span>
                      {[
                        launch.probability !== null ? `${launch.probability}% favorable` : null,
                        launch.weatherConcerns,
                      ].filter(Boolean).join(" · ")}
                    </span>
                  </dd>
                </div>
              )}
            </dl>

            {launch.mission?.description && (
              <p className={view === "expanded" ? styles.descriptionExpanded : styles.description}>
                {launch.mission.description}
              </p>
            )}

            {(primaryWebcast || result.webcastsUnavailable) && (
              <div className={styles.actions}>
                {primaryWebcast && (
                  <a className={styles.webcastLink} href={primaryWebcast.url}>
                    <LaunchesGlyph name="webcast" />
                    <span>Watch webcast</span>
                    <span aria-hidden="true">↗</span>
                  </a>
                )}
                {result.webcastsUnavailable && (
                  <p className={styles.note} role="status">Webcast links unavailable</p>
                )}
              </div>
            )}
          </div>
        </div>
        <SourceStamp
          source="Launch Library 2"
          observedAt={launch.lastUpdated ?? undefined}
          retrievedAt={result.retrievedAt}
        />
      </div>
    </PanelFrame>
  );
}
