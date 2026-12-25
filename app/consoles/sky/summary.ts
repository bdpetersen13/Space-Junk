import "server-only";
import type { ConsoleSummary } from "@/lib/console-summary";
import type { PanelResult } from "@/lib/panel-result";
import { getMoonPhaseSummary } from "@/lib/sources/sky/tonight";

export async function getConsoleSummary(): Promise<PanelResult<ConsoleSummary>> {
  const now = new Date();
  const moon = getMoonPhaseSummary(now);

  return {
    status: "ready",
    data: {
      console: "sky",
      headline: `${moon.name} · ~${moon.illuminatedPercent}% lit`,
      lines: ["Set your location to see tonight's passes ›"],
      source: "Computed in your browser",
      observedAt: null,
      retrievedAt: now.getTime(),
      staleAfterMs: 24 * 3_600_000,
      href: "/consoles/sky",
    },
  };
}
