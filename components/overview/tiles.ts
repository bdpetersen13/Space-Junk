import { getConsoleSummary as getDeepSpaceSummary } from "@/app/consoles/deep-space/summary";
import { getConsoleSummary as getEarthSummary } from "@/app/consoles/earth/summary";
import { getConsoleSummary as getLaunchesCrewSummary } from "@/app/consoles/launches-crew/summary";
import { getConsoleSummary as getNearEarthSummary } from "@/app/consoles/near-earth/summary";
import { getConsoleSummary as getOrbitSummary } from "@/app/consoles/orbit/summary";
import { getConsoleSummary as getSkySummary } from "@/app/consoles/sky/summary";
import { getConsoleSummary as getSunSummary } from "@/app/consoles/sun/summary";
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
  { slug: "launches-crew", getSummary: getLaunchesCrewSummary, emptyHeadline: "No upcoming launches listed", errorHeadline: "Launches & Crew unavailable" },
  { slug: "deep-space", getSummary: getDeepSpaceSummary, emptyHeadline: "No spacecraft tracked", errorHeadline: "Deep Space unavailable" },
  { slug: "near-earth", getSummary: getNearEarthSummary, emptyHeadline: "No close approaches", errorHeadline: "Near-Earth unavailable" },
  { slug: "sky", getSummary: getSkySummary, errorHeadline: "Sky unavailable" },
];
