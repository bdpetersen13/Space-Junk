import Image from "next/image";
import { PanelFrame, type PanelView } from "@/components/dashboard/panel-frame";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import type { PanelError } from "@/lib/panel-result";
import { retryNeo } from "./actions";
import { ApproachTable } from "./approach-table.client";
import { getNeoCloseApproaches } from "./data";
import styles from "./neows.module.css";

const frame = {
  id: "neows",
  title: "Close approaches",
  label: "JPL CNEOS",
  expandedHref: "/panels/neows?from=near-earth",
};

const resetTime = new Intl.DateTimeFormat("en-GB", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  timeZone: "UTC",
  timeZoneName: "short",
  hourCycle: "h23",
});

function NeoRetry() {
  return (
    <form action={retryNeo}>
      <RetryButton />
    </form>
  );
}

function NeoNotice({
  view,
  rateLimit,
}: {
  view: PanelView;
  rateLimit?: Extract<PanelError, { kind: "rate_limit" }>;
}) {
  const Heading = view === "expanded" ? "h2" : "h3";
  const retryAt = rateLimit?.retryAt !== undefined ? new Date(rateLimit.retryAt) : undefined;
  return (
    <div
      className={view === "expanded" ? `${styles.notice} ${styles.expandedNotice}` : styles.notice}
      data-error-kind={rateLimit?.kind}
    >
      <div className={styles.noticeMessage} role={rateLimit ? "alert" : "status"}>
        <Image
          className={styles.noticeIcon}
          src={rateLimit ? "/assets/neows-icons/rate-limit.png" : "/assets/neows-icons/all-clear.png"}
          width={200}
          height={200}
          alt=""
          unoptimized
        />
        {rateLimit ? (
          <div>
            <Heading>JPL rate limit reached</Heading>
            <p className={styles.warning}>{rateLimit.detail}</p>
            {retryAt ? (
              <p>
                Resets at <time dateTime={retryAt.toISOString()}>{resetTime.format(retryAt)}</time>
              </p>
            ) : (
              <p>Reset time unavailable</p>
            )}
          </div>
        ) : (
          <div>
            <Heading>Clear approach window</Heading>
            <p>No asteroids predicted within 10 lunar distances in the next 60 days.</p>
            <p className={styles.emptyMetadata}>
              <span className={styles.live}>Live</span>
              <span className={styles.dateBand}>Next 60 days · within 10 LD</span>
            </p>
          </div>
        )}
      </div>
      {rateLimit && <NeoRetry />}
    </div>
  );
}

export function NeoLoading({ view }: { view?: PanelView }) {
  return (
    <PanelFrame {...frame} state="loading" view={view}>
      <div className={styles.loading} role="status">
        <span className="sr-only">Loading close approaches</span>
        <span aria-hidden="true" />
        <span aria-hidden="true" />
      </div>
    </PanelFrame>
  );
}

export async function NeoPanel({ view = "dashboard" }: { view?: PanelView }) {
  const result = await getNeoCloseApproaches();
  return (
    <PanelFrame {...frame} state={result.status} view={view}>
      {result.status === "ready" ? (
        <div className={styles.ready}>
          <p className={styles.summary}>
            <span>
              {result.data.approaches.length}{" "}
              {result.data.approaches.length === 1 ? "object" : "objects"}
            </span>
            <span className={styles.dateBand}>Next 60 days · within 10 LD</span>
          </p>
          <ApproachTable
            approaches={result.data.approaches}
            phaAvailable={result.data.phaAvailable}
            view={view}
            expandedHref={frame.expandedHref}
          />
        </div>
      ) : result.status === "empty" || result.kind === "rate_limit" ? (
        <NeoNotice view={view} rateLimit={result.status === "error" ? result : undefined} />
      ) : (
        <div className={styles.failure}>
          <PanelState
            state="error"
            headingLevel={view === "expanded" ? 2 : 3}
            title="Close approaches unavailable"
            error={result}
          >
            <NeoRetry />
          </PanelState>
        </div>
      )}
    </PanelFrame>
  );
}
