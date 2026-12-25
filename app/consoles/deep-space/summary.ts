import "server-only";
import type { ConsoleSummary } from "@/lib/console-summary";
import type { PanelResult } from "@/lib/panel-result";
import { getDsnNow } from "@/lib/server/sources/dsn";
import { getVoyager1Distance } from "@/lib/server/sources/horizons";
import { formatLightTime } from "@/lib/sources/horizons/observer";

export async function getConsoleSummary(): Promise<PanelResult<ConsoleSummary>> {
  const todayUtc = new Date().toISOString().slice(0, 10);
  const [dsn, voyager1] = await Promise.all([
    getDsnNow(),
    getVoyager1Distance(todayUtc),
  ]);

  if (dsn.status === "error") return dsn;
  if (dsn.status === "empty") return { status: "empty" };

  const lines: string[] = [];
  if (voyager1.status === "ready") {
    lines.push(`Voyager 1: signal takes ${formatLightTime(voyager1.data.lightTimeSeconds)} to reach us`);
  } else if (voyager1.status === "error") {
    console.warn(voyager1.detail);
  }
  lines.push("Spotlight: Roman's first images");

  return {
    status: "ready",
    data: {
      console: "deep-space",
      headline: `Tracking ${dsn.data.activeSpacecraft} spacecraft`,
      lines,
      source: "NASA DSN Now",
      observedAt: null,
      retrievedAt: dsn.retrievedAt,
      staleAfterMs: 5 * 60_000,
      href: "/consoles/deep-space",
    },
  };
}
