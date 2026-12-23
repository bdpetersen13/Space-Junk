"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

export type EarthTarget = {
  layer: "quakes" | "gdacs" | "cyclones" | "eonet";
  id: string;
  longitude: number;
  latitude: number;
  title: string;
  detail?: string;
  href?: string;
  observedAt?: number;
};
type EarthFocus = EarthTarget & { sequence: number };

const EarthFocusContext = createContext<{
  connected: boolean;
  focus: EarthFocus | null;
  select(target: EarthTarget): void;
}>({ connected: false, focus: null, select() {} });

export function EarthFocusProvider({ children }: { children: ReactNode }) {
  const [focus, setFocus] = useState<EarthFocus | null>(null);
  const select = useCallback((target: EarthTarget) => {
    setFocus((previous) => ({ ...target, sequence: (previous?.sequence ?? 0) + 1 }));
  }, []);
  const value = useMemo(() => ({ connected: true, focus, select }), [focus, select]);
  return <EarthFocusContext.Provider value={value}>{children}</EarthFocusContext.Provider>;
}

export function useEarthFocus() {
  return useContext(EarthFocusContext);
}

export function EarthFocusButton({ target, children, fallbackHref, className }: {
  target: EarthTarget;
  children: ReactNode;
  fallbackHref?: string;
  className?: string;
}) {
  const { connected, select } = useEarthFocus();
  if (!connected) {
    return fallbackHref ? <a className={className} href={fallbackHref}>{children}</a> : null;
  }
  return <button className={className} type="button" onClick={() => select(target)}>{children}</button>;
}
