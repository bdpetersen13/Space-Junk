import { getConsoleSummary as getEarthSummary } from "@/app/consoles/earth/summary";
import { getConsoleSummary as getSunSummary } from "@/app/consoles/sun/summary";
import { getConsoleSummary as getOrbitSummary } from "@/app/consoles/orbit/summary";
import type { ConsoleSummary } from "@/lib/console-summary";
import type { PanelResult } from "@/lib/panel-result";

export type ConsoleTileEntry = {
  slug: ConsoleSummary["console"];
  getSummary: () => Promise<PanelResult<ConsoleSummary>>;
  emptyHeadline?: string;
  errorHeadline?: string;
};

export const tiles: readonly ConsoleTileEntry[] = [
  { slug: "sun", getSummary: getSunSummary, errorHeadline: "Space weather unavailable" },
  { slug: "orbit", getSummary: getOrbitSummary, errorHeadline: "Orbit unavailable" },
  { slug: "earth", getSummary: getEarthSummary, emptyHeadline: "No active natural events", errorHeadline: "Earth events unavailable" },
];
