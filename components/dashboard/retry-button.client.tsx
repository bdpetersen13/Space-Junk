"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";

const pendingLabel = "Retrying…";
const retryTime = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
  timeZone: "UTC", timeZoneName: "short", hourCycle: "h23",
});

export function RetryButton({ nextAttemptAt }: { nextAttemptAt?: number } = {}) {
  const { pending } = useFormStatus();
  const [elapsed, setElapsed] = useState<number>();
  const paused = nextAttemptAt !== undefined && elapsed !== nextAttemptAt;

  useEffect(() => {
    if (nextAttemptAt === undefined) return;
    const deadline = nextAttemptAt;
    let timer: ReturnType<typeof setTimeout>;
    function check() {
      const remaining = deadline - Date.now();
      if (remaining <= 0) setElapsed(deadline);
      else timer = setTimeout(check, Math.min(remaining, 2_147_483_647));
    }
    timer = setTimeout(check, 0);
    return () => clearTimeout(timer);
  }, [nextAttemptAt]);

  return (
    <button className="retry-button" type="submit" disabled={pending || paused} data-paused={paused || undefined}>
      <span>{paused ? `Next attempt after ${retryTime.format(nextAttemptAt)}` : pending ? pendingLabel : "Retry"}</span>
      <span aria-hidden="true">{pendingLabel}</span>
    </button>
  );
}
