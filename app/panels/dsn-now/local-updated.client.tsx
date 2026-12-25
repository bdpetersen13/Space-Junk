"use client";

import { useSyncExternalStore } from "react";

const utcFmt = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  timeZone: "UTC",
  timeZoneName: "short",
  hourCycle: "h23",
});

function subscribe() {
  return () => {};
}

export function DsnUpdatedTime({ timeUtcMs }: { timeUtcMs: number }) {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const iso = new Date(timeUtcMs).toISOString();

  if (!mounted) {
    return <time dateTime={iso}>{utcFmt.format(timeUtcMs)}</time>;
  }

  const localFmt = new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZoneName: "short",
  });
  return <time dateTime={iso}>{localFmt.format(timeUtcMs)} local</time>;
}
