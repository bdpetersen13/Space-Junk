"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CompactRow } from "@/lib/sources/celestrak/compact";
import type { SetId } from "@/lib/sources/celestrak/sets";
import type { PropagationCommand, PropagationResult } from "./propagation-types";

type Frame = Extract<PropagationResult, { type: "frame" }>;
const initialFrame: Frame = { type: "frame", frames: [], at: 0, tickMs: 0 };

export function useOrbitPropagation(enabled: SetId[], paused: boolean, reduced: boolean) {
  const worker = useRef<Worker | null>(null);
  const [frame, setFrame] = useState(initialFrame);
  const [paths, setPaths] = useState<Extract<PropagationResult, { type: "path" }>["paths"]>([]);
  const [workerError, setWorkerError] = useState(false);

  const post = useCallback((command: PropagationCommand) => worker.current?.postMessage(command), []);
  const refresh = useCallback(() => {
    if (!document.hidden) post({ type: "frame", sets: enabled, at: Date.now() });
  }, [enabled, post]);

  useEffect(() => {
    let instance: Worker;
    try {
      instance = new Worker(new URL("./propagate.worker.ts", import.meta.url), { type: "module" });
    } catch {
      const task = window.setTimeout(() => setWorkerError(true), 0);
      return () => window.clearTimeout(task);
    }
    worker.current = instance;
    instance.onmessage = ({ data }: MessageEvent<PropagationResult>) => {
      if (data.type === "frame") setFrame(data);
      else setPaths(data.paths);
    };
    instance.onerror = () => setWorkerError(true);
    return () => {
      worker.current = null;
      instance.terminate();
    };
  }, []);

  useEffect(() => {
    refresh();
    if (paused) return;
    const timer = window.setInterval(refresh, reduced ? 10_000 : 1_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [paused, reduced, refresh]);

  const load = useCallback((set: SetId, rows: CompactRow[]) => post({ type: "load", set, rows }), [post]);
  const requestPath = useCallback((rows: CompactRow[]) => post({ type: "path", rows, at: Date.now() }), [post]);

  return { frame, paths, workerError, load, refresh, requestPath };
}
