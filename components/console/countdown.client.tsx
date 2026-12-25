"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { buildCountdownModel } from "@/lib/sources/ll2/countdown";
import styles from "./countdown.module.css";

function subscribeMounted() {
  return () => {};
}

export function NetText({ text, usesNetPrefix }: { text: string; usesNetPrefix: boolean }) {
  if (!usesNetPrefix || !text.startsWith("NET ")) return <>{text}</>;
  return (
    <>
      <abbr className={styles.netAbbr} title="No earlier than">NET</abbr>
      {text.slice(3)}
    </>
  );
}

export type CountdownProps = {
  net: string;
  precisionId: number | null | undefined;
  precisionName?: string | null;
  precisionAbbrev?: string | null;
  statusAbbrev: string;
  initialNowMs?: number;
  compact?: boolean;
};

export function Countdown({
  net,
  precisionId,
  precisionName,
  precisionAbbrev,
  statusAbbrev,
  initialNowMs,
  compact = false,
}: CountdownProps) {
  const mounted = useSyncExternalStore(subscribeMounted, () => true, () => false);
  const [nowMs, setNowMs] = useState(() => initialNowMs ?? Date.now());

  const model = buildCountdownModel({
    net,
    precisionId,
    precisionName,
    precisionAbbrev,
    statusAbbrev,
    nowMs,
    includeLocalTime: mounted && !compact,
  });

  useEffect(() => {
    function syncNow() {
      if (!document.hidden) setNowMs(Date.now());
    }
    syncNow();

    if (model.ticksEveryMs === null) return;
    let intervalId: number | null = null;

    function start() {
      if (intervalId !== null || document.hidden || model.ticksEveryMs === null) return;
      intervalId = window.setInterval(() => {
        if (!document.hidden) setNowMs(Date.now());
      }, model.ticksEveryMs);
    }

    function stop() {
      if (intervalId !== null) {
        window.clearInterval(intervalId);
        intervalId = null;
      }
    }

    function onVisibilityChange() {
      if (document.hidden) {
        stop();
      } else {
        setNowMs(Date.now());
        start();
      }
    }

    start();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [model.ticksEveryMs, net, precisionId, statusAbbrev]);

  if (compact) {
    return (
      <span className={styles.compact}>
        <span className={styles.compactTimer} aria-live="off">
          <NetText text={model.display.primary} usesNetPrefix={model.display.usesNetPrefix} />
        </span>
        <span className="sr-only">{model.accessibleScheduleLabel}</span>
      </span>
    );
  }

  return (
    <div className={styles.countdown}>
      <p className={styles.primary} aria-live="off">
        <NetText text={model.display.primary} usesNetPrefix={model.display.usesNetPrefix} />
      </p>
      <span className="sr-only">{model.accessibleScheduleLabel}</span>
      {model.utcScheduleLine && (
        <p className={styles.schedule}>
          <time dateTime={net}>{model.utcScheduleLine}</time>
          {model.localTimeText && <span className={styles.local}> ({model.localTimeText})</span>}
        </p>
      )}
      {model.confirmNoteText && <p className={styles.confirmNote}>{model.confirmNoteText}</p>}
    </div>
  );
}
