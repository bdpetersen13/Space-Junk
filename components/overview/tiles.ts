import type { ConsoleSummary } from "@/lib/console-summary";
import type { PanelResult } from "@/lib/panel-result";

export type ConsoleTileEntry = {
  slug: ConsoleSummary["console"];
  getSummary: () => Promise<PanelResult<ConsoleSummary>>;
  emptyHeadline?: string;
};

export const tiles: readonly ConsoleTileEntry[] = [];
