"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import type { OrbitResponseError } from "@/lib/sources/celestrak/compact";
import { type SetId } from "@/lib/sources/celestrak/sets";
import { rounded, setIds, setLabel, shortUtc, type SetData } from "./orbit-field-data";
import styles from "./orbit-field.module.css";

const staleAfter = 3 * 86_400_000;

export function SetControls({ enabled, states, now, toggle }: {
  enabled: SetId[]; states: Partial<Record<SetId, SetData>>; now: number; toggle: (set: SetId) => void;
}) {
  return (
    <div className={styles.controls} aria-label="Orbital element sets" role="group">
      {setIds.map((set) => {
        const active = enabled.includes(set);
        const data = states[set];
        const error = data?.result?.status === "error" ? data.result.detail : undefined;
        return (
          <button className={styles.control} key={set} type="button" aria-pressed={active}
            title={error} data-set={set} data-feed-state={active ? data?.status ?? "loading" : "off"}
            onClick={() => toggle(set)}>
            {setLabel(set)}
            {active && data?.status === "ready" && ` ${rounded.format(data.ready?.count ?? 0)}`}
            {active && data?.status === "empty" && " 0"}
            {active && (data?.status === "loading" || !data) && <span className={styles.spinner} aria-label="Loading" />}
            {active && error && <span className={styles.errorGlyph} aria-label="Error">△</span>}
            {active && data?.ready && now - Date.parse(data.ready.newestEpoch) > staleAfter && (
              <span className={styles.staleGlyph} aria-label="Stale elements">◷</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function FeedRetry({ error, set, retry }: { error: OrbitResponseError; set: SetId; retry: (set: SetId) => void }) {
  const expires = Date.parse(error.nextAttemptAt);
  const [elapsed, setElapsed] = useState<number>();
  useEffect(() => {
    if (error.permanent || !Number.isFinite(expires)) return;
    let timeout: number;
    function schedule() {
      const remaining = expires - Date.now();
      if (remaining <= 0) setElapsed(expires);
      else timeout = window.setTimeout(schedule, Math.min(remaining, 2_147_483_647));
    }
    timeout = window.setTimeout(schedule, 0);
    return () => window.clearTimeout(timeout);
  }, [error.permanent, expires]);
  const blocked = error.permanent || (Number.isFinite(expires) && elapsed !== expires);
  return (
    <button type="button" className={styles.control} aria-label={`Retry ${setLabel(set)}`}
      disabled={blocked} onClick={() => retry(set)}>Retry</button>
  );
}

export function SetNotices({ enabled, states, now, offline, retry }: {
  enabled: SetId[]; states: Partial<Record<SetId, SetData>>; now: number; offline: boolean;
  retry: (set: SetId) => void;
}) {
  const failures = enabled.flatMap((set) => {
    const result = states[set]?.result;
    return result?.status === "error" ? [{ set, result }] : [];
  });
  const stale = enabled.filter((set) => {
    const epoch = states[set]?.ready?.newestEpoch;
    return epoch && now - Date.parse(epoch) > staleAfter;
  });
  return (
    <>
      {failures.length > 0 && (
        <div className={styles.noticeStack}>
          {offline && <Image src="/assets/orbit-icons/catalog-paused.png" width={56} height={56} alt="" />}
          {failures.map(({ set, result }) => {
            const attempt = Date.parse(result.nextAttemptAt);
            let pause: string | undefined;
            if (result.permanent) pause = `CelesTrak rejected this feed URL${result.httpStatus ? ` (HTTP ${result.httpStatus})` : ""}. Automatic retries have stopped.`;
            else if (result.httpStatus && now < attempt) {
              pause = `CelesTrak paused our access (HTTP ${result.httpStatus}). Next attempt after ${shortUtc.format(attempt)} UTC.`;
            }
            return (
              <div className={styles.notice} role="alert" key={set} data-error-kind={result.kind}>
                <p><strong>{setLabel(set)}</strong><br />{pause ?? result.detail}</p>
                <FeedRetry error={result} set={set} retry={retry} />
              </div>
            );
          })}
        </div>
      )}
      {stale.length > 0 && (
        <p className={styles.notice} role="status">
          <span>{stale.map(setLabel).join(", ")}<br />Elements 3+ days old: positions may be off by tens of km</span>
        </p>
      )}
    </>
  );
}
