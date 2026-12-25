"use client";

import { createContext, useContext } from "react";

// The rotation loop in which a scene is on screen, or null while another scene
// is showing. A primitive, so the rotation timer's ticks don't re-render scenes.
export const SceneVisitContext = createContext<number | null>(null);

export function useSceneVisit() {
  return useContext(SceneVisitContext);
}
