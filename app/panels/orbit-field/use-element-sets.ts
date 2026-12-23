"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CompactRow, ElementsResponse } from "@/lib/sources/celestrak/compact";
import { sets, type SetId } from "@/lib/sources/celestrak/sets";
import { makeCatalog, type OrbitObject, type SetData } from "./orbit-field-data";

type Catalog = Partial<Record<SetId, Map<number, OrbitObject>>>;
type FeedStates = Partial<Record<SetId, SetData>>;
const updateInterval = 2 * 3_600_000;

function resultError(status: "request" | "parse", message: string): ElementsResponse {
  return { status: "error", kind: status, detail: message, nextAttemptAt: new Date().toISOString() };
}

export function useElementSets(enabled: SetId[], load: (set: SetId, rows: CompactRow[]) => void, refresh: () => void) {
  const requests = useRef(new Map<SetId, AbortController>());
  const lastRead = useRef(new Map<SetId, number>());
  const [states, setStates] = useState<FeedStates>({});
  const [catalog, setCatalog] = useState<Catalog>({});

  const fetchSet = useCallback(async (set: SetId) => {
    if (requests.current.has(set)) return;
    const controller = new AbortController();
    requests.current.set(set, controller);
    lastRead.current.set(set, Date.now());
    setStates((current) => ({ ...current, [set]: { ...current[set], status: "loading" } }));
    try {
      let result: ElementsResponse;
      try {
        const response = await fetch(`/api/orbit/elements/${set}`, { signal: controller.signal });
        if (!response.ok) {
          result = resultError("request", `${sets[set].label} request failed (HTTP ${response.status}).`);
        } else {
          try {
            result = await response.json() as ElementsResponse;
          } catch {
            result = resultError("parse", `${sets[set].label} returned unreadable elements.`);
          }
        }
      } catch {
        result = resultError("request", `Could not reach the elements feed for ${sets[set].label}.`);
      }
      if (controller.signal.aborted) return;
      if (result.status === "ready") {
        load(set, result.rows);
        setCatalog((current) => ({ ...current, [set]: makeCatalog(result.rows, set) }));
      }
      if (result.status === "empty") {
        load(set, []);
        setCatalog((current) => ({ ...current, [set]: undefined }));
      }
      setStates((current) => ({ ...current, [set]: {
        status: result.status, result,
        ready: result.status === "ready" ? result : result.status === "error" ? current[set]?.ready : undefined,
      } }));
    } finally {
      if (requests.current.get(set) === controller) requests.current.delete(set);
    }
  }, [load]);

  useEffect(() => {
    const pending = requests.current;
    return () => {
      for (const controller of pending.values()) controller.abort();
      pending.clear();
    };
  }, []);

  useEffect(() => {
    function update() {
      if (document.hidden) return;
      for (const set of enabled) {
        const status = states[set]?.status;
        if (!status || (status === "ready" || status === "empty") &&
          Date.now() - (lastRead.current.get(set) ?? 0) >= updateInterval) void fetchSet(set);
      }
    }
    const task = window.setTimeout(update, 0);
    const timer = window.setInterval(update, 60_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearTimeout(task);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [enabled, fetchSet, states]);

  useEffect(() => {
    refresh();
  }, [catalog, refresh]);

  return { states, catalog, fetchSet };
}
