import Image from "next/image";
import { SourceStamp } from "@/components/console/source-stamp";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import { DeepSpaceGlyph } from "@/components/deep-space/deep-space-glyph";
import { getMarsRoverImages, type MarsRoverResult } from "@/lib/server/sources/mars";
import { retryCuriosity, retryPerseverance } from "./actions";
import { MarsRoverGallery } from "./mars-gallery.client";
import styles from "./mars.module.css";

const frame = {
  id: "deep-space-mars",
  title: "Mars Today",
  expandedHref: "/panels/deep-space-mars?from=deep-space",
};

function RoverColumn({
  roverName,
  result,
  retryAction,
  headingLevel,
  unoptimized,
}: {
  roverName: "Perseverance" | "Curiosity";
  result: MarsRoverResult;
  retryAction: () => Promise<void>;
  headingLevel: 2 | 3;
  unoptimized: boolean;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const latestSol = result.status === "ready" ? result.data.latestSol : null;

  return (
    <section className={styles.roverColumn} aria-label={`${roverName} raw images`}>
      <header className={styles.roverHeader}>
        <Heading className={styles.roverTitle}>
          <DeepSpaceGlyph name="rover" />
          <span>{roverName}</span>
        </Heading>
        {latestSol !== null && (
          <span className={styles.solBadge}>Sol {latestSol.toLocaleString("en-US")} · latest received</span>
        )}
      </header>

      {result.status === "ready" ? (
        <MarsRoverGallery
          roverName={roverName}
          images={result.data.images}
          unoptimized={unoptimized}
        />
      ) : result.status === "empty" ? (
        <div className={styles.roverEmpty}>
          <Image
            src="/assets/deep-space-icons/no-raw-images.png"
            alt=""
            width={56}
            height={56}
            unoptimized
          />
          <p>No raw images received recently for {roverName}.</p>
        </div>
      ) : (
        <div className={styles.roverError}>
          <PanelState
            state="error"
            title={`${roverName} raw images unavailable`}
            headingLevel={headingLevel}
            error={result}
          >
            <form action={retryAction}>
              <RetryButton nextAttemptAt={result.nextAttemptAt ?? result.retryAt} />
            </form>
          </PanelState>
        </div>
      )}
    </section>
  );
}

export function DeepSpaceMarsLoading({ view }: { view?: PanelView } = {}) {
  return (
    <PanelFrame {...frame} state="loading" view={view}>
      <div className={styles.body}>
        <p role="status">Loading Mars rover raw images…</p>
        <div className={styles.skeleton} aria-hidden="true" />
      </div>
    </PanelFrame>
  );
}

export async function DeepSpaceMarsPanel({ view = "dashboard" }: { view?: PanelView } = {}) {
  const [perseverance, curiosity] = await Promise.all([
    getMarsRoverImages("mars2020"),
    getMarsRoverImages("msl"),
  ]);

  const statuses = [perseverance.status, curiosity.status];
  const state = statuses.includes("ready")
    ? "ready"
    : statuses.includes("error")
      ? "error"
      : "empty";
  const headingLevel = view === "expanded" ? 2 : 3;
  const unoptimized = process.env.UPSTREAM_ALLOWLIST !== undefined;
  const retrievedAt = perseverance.status !== "error"
    ? perseverance.retrievedAt
    : curiosity.status !== "error"
      ? curiosity.retrievedAt
      : null;

  return (
    <PanelFrame {...frame} state={state} view={view}>
      <div className={styles.body}>
        <p className={styles.rawLabel}>
          Raw images: unprocessed and uncalibrated, as received from Mars.
        </p>

        <div className={styles.columns}>
          <RoverColumn
            roverName="Perseverance"
            result={perseverance}
            retryAction={retryPerseverance}
            headingLevel={headingLevel}
            unoptimized={unoptimized}
          />
          <RoverColumn
            roverName="Curiosity"
            result={curiosity}
            retryAction={retryCuriosity}
            headingLevel={headingLevel}
            unoptimized={unoptimized}
          />
        </div>

        {retrievedAt !== null && (
          <SourceStamp source="NASA/JPL-Caltech Mars Raw Images" retrievedAt={retrievedAt} />
        )}
      </div>
    </PanelFrame>
  );
}
