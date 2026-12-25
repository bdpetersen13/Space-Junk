"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { SbdbDrawer } from "./sbdb-drawer.client";

type NearEarthFocusContextValue = {
  hoveredDes: string | null;
  setHoveredDes: (des: string | null) => void;
  selectedDes: string | null;
  openObject: (des: string) => void;
  closeObject: () => void;
};

const NearEarthFocusContext = createContext<NearEarthFocusContextValue | null>(null);

export function NearEarthFocusProvider({ children }: { children: ReactNode }) {
  const [hoveredDes, setHoveredDes] = useState<string | null>(null);
  const [selectedDes, setSelectedDes] = useState<string | null>(null);

  return (
    <NearEarthFocusContext
      value={{
        hoveredDes,
        setHoveredDes,
        selectedDes,
        openObject: (des) => setSelectedDes(des),
        closeObject: () => setSelectedDes(null),
      }}
    >
      {children}
      {selectedDes !== null && (
        <SbdbDrawer designation={selectedDes} onClose={() => setSelectedDes(null)} />
      )}
    </NearEarthFocusContext>
  );
}

export function useNearEarthFocus() {
  return useContext(NearEarthFocusContext);
}
