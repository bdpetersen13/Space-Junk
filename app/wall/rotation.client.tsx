"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { LocalClock } from "@/components/dashboard/local-clock.client";
import { PanelViewLink } from "@/components/dashboard/panel-view-link.client";
import type { WallSceneSlug } from "@/lib/sources/wall/params";
import { SceneVisitContext } from "./scene-visit.client";
import styles from "./wall.module.css";

export type WallSceneEntry = {
  slug: WallSceneSlug;
  title: string;
  durationSeconds: number;
  content: ReactNode;
};

const IDLE_HIDE_MS = 3_000;
const DATA_REFRESH_MS = 60_000;
const TICK_MS = 250;

// Deterministic ±4 px drift offsets per loop to reduce OLED burn-in.
const DRIFT_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [4, -3],
  [-4, 3],
  [3, 4],
  [-3, -4],
  [4, 2],
  [-2, -4],
  [-4, -2],
];

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const media = window.matchMedia(REDUCED_MOTION);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

type RotationState = { activeIndex: number; elapsedMs: number; loopCount: number };
type RotationAction =
  | { type: "tick"; sceneCount: number; durationMs: number }
  | { type: "next" | "previous"; sceneCount: number };

function rotate(state: RotationState, action: RotationAction): RotationState {
  if (action.type === "tick" && state.elapsedMs + TICK_MS < action.durationMs) {
    return { ...state, elapsedMs: state.elapsedMs + TICK_MS };
  }
  if (action.sceneCount <= 1) return { ...state, elapsedMs: 0 };
  if (action.type === "previous") {
    const activeIndex = (state.activeIndex - 1 + action.sceneCount) % action.sceneCount;
    return { ...state, activeIndex, elapsedMs: 0 };
  }
  const activeIndex = (state.activeIndex + 1) % action.sceneCount;
  return {
    activeIndex,
    elapsedMs: 0,
    loopCount: activeIndex === 0 ? state.loopCount + 1 : state.loopCount,
  };
}

export function WallRotation({
  scenes,
  initialTimeIso,
}: {
  scenes: readonly WallSceneEntry[];
  initialTimeIso: string;
}) {
  const router = useRouter();
  const [{ activeIndex, elapsedMs, loopCount }, dispatch] = useReducer(rotate, {
    activeIndex: 0,
    elapsedMs: 0,
    loopCount: 0,
  });
  const [paused, setPaused] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [idleCursor, setIdleCursor] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );

  const controlsRef = useRef<HTMLDivElement | null>(null);
  const idleTimerRef = useRef<number | null>(null);

  const safeIndex = scenes.length > 0 ? activeIndex % scenes.length : 0;
  const activeScene = scenes[safeIndex];
  const durationMs = Math.max(1_000, (activeScene?.durationSeconds ?? 45) * 1_000);

  const scheduleIdle = useCallback(() => {
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
    }
    idleTimerRef.current = window.setTimeout(() => {
      const activeEl = document.activeElement;
      if (controlsRef.current && activeEl && controlsRef.current.contains(activeEl)) {
        return;
      }
      setControlsVisible(false);
      setIdleCursor(true);
    }, IDLE_HIDE_MS);
  }, []);

  const wakeControls = useCallback(() => {
    setControlsVisible(true);
    setIdleCursor(false);
    scheduleIdle();
  }, [scheduleIdle]);

  const stepNext = useCallback(
    () => dispatch({ type: "next", sceneCount: scenes.length }),
    [scenes.length],
  );
  const stepPrevious = useCallback(
    () => dispatch({ type: "previous", sceneCount: scenes.length }),
    [scenes.length],
  );

  useEffect(() => {
    const updateVisibility = () => {
      setTabHidden(document.visibilityState === "hidden");
    };
    updateVisibility();
    document.addEventListener("visibilitychange", updateVisibility);
    return () => document.removeEventListener("visibilitychange", updateVisibility);
  }, []);

  useEffect(() => {
    scheduleIdle();
    return () => {
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
      }
    };
  }, [scheduleIdle]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      wakeControls();
      const target = event.target as HTMLElement | null;
      const inInteractive = Boolean(
        target?.closest("button, a, input, select, textarea, summary"),
      );

      if (event.code === "Space" || event.key === " ") {
        if (inInteractive) return;
        event.preventDefault();
        setPaused((prev) => !prev);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        stepNext();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        stepPrevious();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [stepNext, stepPrevious, wakeControls]);

  // Scene rotation timer (pauses when paused or tab is hidden).
  useEffect(() => {
    if (paused || tabHidden || scenes.length === 0) return;
    const id = window.setInterval(() => {
      dispatch({ type: "tick", sceneCount: scenes.length, durationMs });
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [durationMs, paused, scenes.length, tabHidden]);

  // Server data refresh every 60 s while visible.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }, DATA_REFRESH_MS);
    return () => window.clearInterval(id);
  }, [router]);

  const [driftX, driftY] = DRIFT_OFFSETS[loopCount % DRIFT_OFFSETS.length]!;
  const progressPct = Math.min(100, Math.max(0, (elapsedMs / durationMs) * 100));

  return (
    <div
      className={styles.wallRoot}
      data-wall-root="true"
      data-active-scene={activeScene?.slug}
      data-paused={paused ? "true" : "false"}
      data-idle={idleCursor ? "true" : "false"}
      data-reduced-motion={reducedMotion ? "true" : "false"}
      onMouseMove={wakeControls}
      onPointerDown={wakeControls}
      onFocusCapture={wakeControls}
    >
      <header className={styles.topBar}>
        <div className={styles.cornerBrand}>
          <div className={styles.wordmarkRow}>
            <span className="earth-mark" aria-hidden="true" />
            <h1 className={styles.wordmark}>Space Junk</h1>
          </div>
          <p className={styles.wallMeta}>Space Junk · Wall mode</p>
        </div>

        <div className={styles.cornerRight}>
          {paused && (
            <p className={styles.pausedBadge} role="status">
              Paused
            </p>
          )}
          <div className={styles.clockWrap}>
            <Suspense
              fallback={
                <p className="local-clock">
                  <span>Local</span>
                  <span>—</span>
                </p>
              }
            >
              <LocalClock initialTime={initialTimeIso} />
            </Suspense>
          </div>

          <div
            ref={controlsRef}
            className={styles.controls}
            data-visible={controlsVisible ? "true" : "false"}
            role="toolbar"
            aria-label="Wall mode controls"
          >
            <button
              type="button"
              className={styles.controlBtn}
              onClick={stepPrevious}
              aria-label="Previous scene"
            >
              Previous
            </button>
            <button
              type="button"
              className={styles.controlBtn}
              onClick={() => setPaused((prev) => !prev)}
              aria-pressed={paused}
            >
              {paused ? "Play" : "Pause"}
            </button>
            <button
              type="button"
              className={styles.controlBtn}
              onClick={stepNext}
              aria-label="Next scene"
            >
              Next
            </button>
            <Suspense
              fallback={
                <Link className={styles.controlBtn} href="/">
                  Exit
                </Link>
              }
            >
              <PanelViewLink className={styles.controlBtn} href="/">
                Exit
              </PanelViewLink>
            </Suspense>
          </div>
        </div>
      </header>

      <main
        className={styles.stageDrift}
        aria-label="Wall mode scenes"
        style={{ transform: `translate(${driftX}px, ${driftY}px)` }}
      >
        <div className={styles.sceneStack}>
          {scenes.map((scene, index) => {
            const isActive = index === safeIndex;
            return (
              <section
                key={scene.slug}
                className={styles.sceneSlot}
                data-wall-scene={scene.slug}
                data-active={isActive ? "true" : "false"}
                aria-hidden={!isActive}
                aria-label={`${scene.title} scene`}
              >
                <SceneVisitContext value={isActive ? loopCount : null}>
                  {scene.content}
                </SceneVisitContext>
              </section>
            );
          })}
        </div>
      </main>

      <footer className={styles.bottomBar}>
        {reducedMotion ? (
          <p className={styles.sceneCounter} data-wall-scene-counter="true">
            Scene {safeIndex + 1} of {scenes.length}
          </p>
        ) : (
          <div
            className={styles.progressWrap}
            role="progressbar"
            aria-label="Scene timer progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progressPct)}
          >
            <div
              className={styles.progressFill}
              style={{ width: `${progressPct.toFixed(1)}%` }}
            />
          </div>
        )}
      </footer>
    </div>
  );
}
