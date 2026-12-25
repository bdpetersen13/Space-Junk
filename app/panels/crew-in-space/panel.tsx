import { SourceStamp } from "@/components/console/source-stamp";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { LaunchesGlyph } from "@/components/launches/launches-glyph";
import { Ll2ErrorState } from "@/components/launches/ll2-error-state";
import { getAstronautsInSpace, getStations } from "@/lib/server/sources/ll2";
import {
  formatAstronautNamesHeading,
  groupAstronautsByAgency,
} from "@/lib/sources/ll2/astronauts";
import {
  formatCrewHeadline,
  totalOnboardCrew,
} from "@/lib/sources/ll2/stations";
import { retryAstronauts, retryCrewAll, retryStations } from "./actions";
import styles from "./crew.module.css";

const frame = {
  id: "crew-in-space",
  title: "People in Space",
  expandedHref: "/panels/crew-in-space?from=launches-crew",
};

export function CrewInSpaceLoading({ view }: { view?: PanelView } = {}) {
  return (
    <PanelFrame {...frame} state="loading" view={view}>
      <div className={styles.body}>
        <p role="status">Loading crew in space…</p>
        <div className={styles.skeleton} aria-hidden="true" />
      </div>
    </PanelFrame>
  );
}

export async function CrewInSpacePanel({ view = "dashboard" }: { view?: PanelView } = {}) {
  const [stations, astronauts] = await Promise.all([
    getStations(),
    getAstronautsInSpace(),
  ]);
  const headingLevel = view === "expanded" ? 2 : 3;
  const SectionHeading = view === "expanded" ? "h2" : "h3";

  const hasReady = stations.status === "ready" || astronauts.status === "ready";
  const hasError = stations.status === "error" || astronauts.status === "error";
  const state = hasReady ? "ready" : hasError ? "error" : "empty";

  if (state === "error") {
    const primaryError = stations.status === "error" ? stations : astronauts.status === "error" ? astronauts : null;
    if (primaryError) {
      return (
        <PanelFrame {...frame} state="error" view={view}>
          <Ll2ErrorState
            error={primaryError}
            title="Crew data unavailable"
            pausedTitle="Launch data paused"
            headingLevel={headingLevel}
            retryAction={retryCrewAll}
          />
        </PanelFrame>
      );
    }
  }

  if (state === "empty") {
    return (
      <PanelFrame {...frame} state="empty" view={view}>
        <PanelState
          state="empty"
          title="No active space stations listed."
          detail="Launch Library 2 reported zero active crewed stations."
          headingLevel={headingLevel}
        />
      </PanelFrame>
    );
  }

  const stationTotal = stations.status === "ready" ? totalOnboardCrew(stations.data) : null;
  const agencyGroups = astronauts.status === "ready" ? groupAstronautsByAgency(astronauts.data) : [];
  const retrievedAt = stations.status !== "error"
    ? stations.retrievedAt
    : astronauts.status !== "error"
      ? astronauts.retrievedAt
      : null;

  return (
    <PanelFrame {...frame} state="ready" view={view}>
      <div className={styles.body}>
        <div className={styles.sections}>
          <section aria-label="Space stations">
            {stations.status === "ready" ? (
              <div className={styles.stationsBlock}>
                <div className={styles.headlineBlock}>
                  <p className={styles.headline}>
                    <LaunchesGlyph name="astronaut" />
                    <span>{formatCrewHeadline(stations.data)}</span>
                  </p>
                  <p className={styles.attributionNote}>per Launch Library 2</p>
                </div>
                <ul className={styles.stationList}>
                  {stations.data.map((station) => {
                    const expeditions = station.expeditions.length > 0 ? station.expeditions.join(", ") : null;
                    const docked = `${station.dockedVehicles} ${station.dockedVehicles === 1 ? "vehicle" : "vehicles"} docked`;
                    return (
                      <li key={station.name} className={styles.stationRow}>
                        <span className={styles.stationName}>{station.name}</span>
                        <span className={styles.stationStats}>
                          {[`${station.onboardCrew} aboard`, expeditions, docked].filter(Boolean).join(" · ")}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : stations.status === "error" ? (
              <div className={styles.inlineError}>
                <Ll2ErrorState
                  error={stations}
                  title="Station counts unavailable"
                  pausedTitle="Launch data paused"
                  headingLevel={headingLevel}
                  retryAction={retryStations}
                />
              </div>
            ) : (
              <p className={styles.note}>No active space stations listed.</p>
            )}
          </section>

          <section className={styles.namesSection} aria-label="Astronaut roster">
            {astronauts.status === "ready" ? (
              <div className={styles.namesBlock}>
                <SectionHeading className={styles.namesHeading}>
                  {formatAstronautNamesHeading(astronauts.data.length, stationTotal)}
                </SectionHeading>
                <div className={styles.agencyGroups}>
                  {agencyGroups.map(({ agency, members }) => (
                    <div key={agency} className={styles.agencyRow}>
                      <span className={styles.agencyLabel}>{agency}</span>
                      <p className={styles.memberList}>
                        {members.map((member, index) => (
                          <span key={member.id}>
                            {index > 0 && <span aria-hidden="true"> · </span>}
                            <span>{member.name} ({member.agency})</span>
                          </span>
                        ))}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : astronauts.status === "error" ? (
              <div className={styles.inlineError}>
                <Ll2ErrorState
                  error={astronauts}
                  title="Crew names unavailable"
                  pausedTitle="Launch data paused"
                  headingLevel={headingLevel}
                  retryAction={retryAstronauts}
                />
              </div>
            ) : (
              <p className={styles.note}>No crew names listed by Launch Library 2.</p>
            )}
          </section>
        </div>

        {retrievedAt !== null && (
          <SourceStamp source="Launch Library 2" retrievedAt={retrievedAt} />
        )}
      </div>
    </PanelFrame>
  );
}
