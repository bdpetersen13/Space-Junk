"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { NearEarthGlyph } from "@/components/near-earth/near-earth-glyph";
import { useNearEarthFocus } from "@/components/near-earth/near-earth-focus.client";
import { SbdbDrawer } from "@/components/near-earth/sbdb-drawer.client";
import styles from "./neo-apophis.module.css";

const STORAGE_KEY = "space-junk:apophis-target-v1";
const THREE_DAYS_MS = 3 * 86_400_000;

function subscribeSavedTarget(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function readSavedTarget(): number | null {
  try {
    const parsed = Number(window.localStorage.getItem(STORAGE_KEY));
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function formatApophisRemaining(targetUtcMs: number, nowMs: number): string {
  const diff = targetUtcMs - nowMs;
  if (diff <= 0) return "Closest approach passed";
  if (diff < THREE_DAYS_MS) {
    const hours = Math.max(1, Math.floor(diff / 3_600_000));
    return `${hours} ${hours === 1 ? "hour" : "hours"}`;
  }
  const days = Math.floor(diff / 86_400_000);
  return `${days.toLocaleString("en-US")} ${days === 1 ? "day" : "days"}`;
}

export function ApophisCountdown({
  targetUtcMs,
  initialNowMs,
  scheduleLabel,
}: {
  targetUtcMs: number | null;
  initialNowMs: number;
  scheduleLabel: string;
}) {
  const [nowMs, setNowMs] = useState(initialNowMs);
  const cachedTargetMs = useSyncExternalStore(subscribeSavedTarget, readSavedTarget, () => null);

  useEffect(() => {
    if (targetUtcMs === null) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, String(targetUtcMs));
    } catch {
      // Ignore storage errors in restricted environments.
    }
  }, [targetUtcMs]);

  useEffect(() => {
    function sync() {
      if (!document.hidden) setNowMs(Date.now());
    }
    sync();

    let timerId: number | null = null;
    function start() {
      if (timerId !== null || document.hidden) return;
      timerId = window.setInterval(() => {
        if (!document.hidden) setNowMs(Date.now());
      }, 60_000);
    }
    function stop() {
      if (timerId !== null) {
        window.clearInterval(timerId);
        timerId = null;
      }
    }
    function handleVisibility() {
      if (document.hidden) {
        stop();
      } else {
        setNowMs(Date.now());
        start();
      }
    }

    start();
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  const effectiveTarget = targetUtcMs ?? cachedTargetMs;
  if (effectiveTarget === null) return null;

  return (
    <div className={styles.countdownBox}>
      <p className={styles.countdownValue} aria-live="off">
        <NearEarthGlyph name="countdown" className={styles.glyph} />
        <span>{formatApophisRemaining(effectiveTarget, nowMs)}</span>
      </p>
      <span className="sr-only">{scheduleLabel}</span>
      {targetUtcMs === null && (
        <p className={styles.cachedNote}>Countdown from last cached JPL epoch</p>
      )}
    </div>
  );
}

export function ApophisInspectButton() {
  const focus = useNearEarthFocus();
  const [localOpen, setLocalOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className={styles.inspectButton}
        onClick={() => {
          if (focus) focus.openObject("99942");
          else setLocalOpen(true);
        }}
        onMouseEnter={() => focus?.setHoveredDes("99942")}
        onMouseLeave={() => focus?.setHoveredDes(null)}
      >
        99942 Apophis details
      </button>
      {!focus && localOpen && <SbdbDrawer designation="99942" onClose={() => setLocalOpen(false)} />}
    </>
  );
}
