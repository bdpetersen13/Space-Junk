import Image from "next/image";
import { PanelState } from "@/components/dashboard/panel-state";
import { RetryButton } from "@/components/dashboard/retry-button.client";
import type { PanelError } from "@/lib/panel-result";
import type { SourceError } from "@/lib/server/fetch-source";
import styles from "./launches-ui.module.css";

const resetTimeFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  timeZone: "UTC",
  timeZoneName: "short",
  hourCycle: "h23",
});

export function Ll2ErrorState({
  error,
  title,
  pausedTitle = "Launch data paused",
  headingLevel = 3,
  retryAction,
}: {
  error: PanelError & Partial<Pick<SourceError, "nextAttemptAt" | "retryAt">>;
  title: string;
  pausedTitle?: string;
  headingLevel?: 2 | 3;
  retryAction: () => Promise<void>;
}) {
  const nextAttemptAt = error.nextAttemptAt ?? error.retryAt;

  if (error.kind === "rate_limit") {
    const Heading = headingLevel === 2 ? "h2" : "h3";
    const retryDate = error.retryAt !== undefined ? new Date(error.retryAt) : null;
    return (
      <div className={styles.rateLimit} data-error-kind="rate_limit">
        <div className={styles.rateLimitBody} role="alert">
          <Image
            src="/assets/neows-icons/rate-limit.png"
            alt=""
            width={64}
            height={64}
            unoptimized
          />
          <div>
            <Heading className={styles.rateLimitHeading}>{pausedTitle}</Heading>
            <p className={styles.rateLimitWarning}>Rate limit reached</p>
            {retryDate ? (
              <p className={styles.rateLimitDetail}>
                Resets at <time dateTime={retryDate.toISOString()}>{resetTimeFormat.format(retryDate)}</time>
              </p>
            ) : (
              <p className={styles.rateLimitDetail}>Reset time unavailable</p>
            )}
          </div>
        </div>
        <form action={retryAction}>
          <RetryButton nextAttemptAt={nextAttemptAt} />
        </form>
      </div>
    );
  }

  return (
    <PanelState state="error" title={title} headingLevel={headingLevel} error={error}>
      <form action={retryAction}>
        <RetryButton nextAttemptAt={nextAttemptAt} />
      </form>
    </PanelState>
  );
}
