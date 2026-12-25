"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { OrbitClass } from "@/lib/sources/celestrak/compact";
import type { SetId } from "@/lib/sources/celestrak/sets";

export type OrbitSnapshot = {
  sets: Partial<Record<SetId, { count: number; failed: number }>>;
  objects: { id: number; class: OrbitClass; set: SetId; altitude: number }[];
};

type FieldRequest = { ids: number[]; until?: number } | { set: SetId; inclination: number };
type FieldCommand = FieldRequest & { sequence: number };

type FieldContext = {
  connected: boolean;
  snapshot: OrbitSnapshot;
  publish: (next: OrbitSnapshot) => void;
  command: FieldCommand | null;
  selectObjects: (ids: number[], until?: number) => void;
  showCloud: (set: SetId, inclination: number) => void;
};

const emptySnapshot: OrbitSnapshot = { sets: {}, objects: [] };
const outsideConsole: FieldContext = {
  connected: false, snapshot: emptySnapshot, command: null,
  publish() {}, selectObjects() {}, showCloud() {},
};

const Context = createContext<FieldContext>(outsideConsole);

export function OrbitFieldProvider({ children }: { children: ReactNode }) {
  const [snapshot, publish] = useState(emptySnapshot);
  const [command, setCommand] = useState<FieldCommand | null>(null);
  const selectObjects = useCallback((ids: number[], until?: number) => {
    setCommand((previous) => ({ ids, until, sequence: (previous?.sequence ?? 0) + 1 }));
  }, []);
  const showCloud = useCallback((set: SetId, inclination: number) => {
    setCommand((previous) => ({ set, inclination, sequence: (previous?.sequence ?? 0) + 1 }));
  }, []);
  const value = useMemo(() => ({
    connected: true, snapshot, publish, command, selectObjects, showCloud,
  }), [snapshot, command, selectObjects, showCloud]);

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useOrbitFieldContext() {
  return useContext(Context);
}
