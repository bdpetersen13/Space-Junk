"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { ElementsResponse } from "@/lib/sources/celestrak/compact";
import type { SkyPassCategory, VisiblePass } from "@/lib/sources/sky/passes";

export type SkySetState =
  | { status: "idle" | "loading" }
  | { status: "ready"; data: Extract<ElementsResponse, { status: "ready" }> }
  | { status: "empty"; data: Extract<ElementsResponse, { status: "empty" }> }
  | { status: "error"; error: Extract<ElementsResponse, { status: "error" }> };

type SkyElementsContextValue = {
  sets: Record<SkyPassCategory, SkySetState>;
  ensureSet: (set: SkyPassCategory, force?: boolean) => void;
  highlightedPass: VisiblePass | null;
  setHighlightedPass: (pass: VisiblePass | null) => void;
};

const SkyElementsContext = createContext<SkyElementsContextValue | null>(null);

const INITIAL_SETS: Record<SkyPassCategory, SkySetState> = {
  stations: { status: "idle" },
  visual: { status: "idle" },
  "last-30-days": { status: "idle" },
};

export function SkyElementsProvider({ children }: { children: ReactNode }) {
  const [sets, setSets] = useState<Record<SkyPassCategory, SkySetState>>(INITIAL_SETS);
  const [highlightedPass, setHighlightedPass] = useState<VisiblePass | null>(null);
  const inFlight = useRef(new Map<SkyPassCategory, AbortController>());
  const loadedSets = useRef(new Set<SkyPassCategory>());

  const ensureSet = useCallback((category: SkyPassCategory, force = false) => {
    if (!force && (loadedSets.current.has(category) || inFlight.current.has(category))) {
      return;
    }
    inFlight.current.get(category)?.abort();
    const controller = new AbortController();
    inFlight.current.set(category, controller);
    setSets((prev) => ({ ...prev, [category]: { status: "loading" } }));

    async function run() {
      try {
        const res = await fetch(`/api/orbit/elements/${category}`, {
          signal: controller.signal,
        });
        let payload: ElementsResponse;
        if (!res.ok) {
          payload = {
            status: "error",
            kind: "http",
            detail: `Orbital elements returned HTTP ${res.status}.`,
            nextAttemptAt: new Date(Date.now() + 60_000).toISOString(),
          };
        } else {
          payload = (await res.json()) as ElementsResponse;
        }
        if (controller.signal.aborted) return;

        if (payload.status === "ready") {
          loadedSets.current.add(category);
          setSets((prev) => ({ ...prev, [category]: { status: "ready", data: payload } }));
        } else if (payload.status === "empty") {
          loadedSets.current.add(category);
          setSets((prev) => ({ ...prev, [category]: { status: "empty", data: payload } }));
        } else {
          loadedSets.current.delete(category);
          setSets((prev) => ({ ...prev, [category]: { status: "error", error: payload } }));
        }
      } catch {
        if (controller.signal.aborted) return;
        loadedSets.current.delete(category);
        setSets((prev) => ({
          ...prev,
          [category]: {
            status: "error",
            error: {
              status: "error",
              kind: "request",
              detail: "Could not reach the orbital elements service.",
              nextAttemptAt: new Date(Date.now() + 60_000).toISOString(),
            },
          },
        }));
      } finally {
        if (inFlight.current.get(category) === controller) {
          inFlight.current.delete(category);
        }
      }
    }
    void run();
  }, []);

  useEffect(() => {
    const active = inFlight.current;
    return () => {
      for (const controller of active.values()) controller.abort();
      active.clear();
    };
  }, []);

  return (
    <SkyElementsContext
      value={{
        sets,
        ensureSet,
        highlightedPass,
        setHighlightedPass,
      }}
    >
      {children}
    </SkyElementsContext>
  );
}

export function useSkyElements() {
  const ctx = useContext(SkyElementsContext);
  if (!ctx) {
    throw new Error("useSkyElements must be used within SkyElementsProvider");
  }
  return ctx;
}
