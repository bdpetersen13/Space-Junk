import "server-only";
import type { ConsoleSummary } from "@/lib/console-summary";
import type { PanelResult } from "@/lib/panel-result";
import { getApophis, getCloseApproaches } from "@/lib/server/sources/jpl-ssd";
import { formatApproxUtcDate, formatDistanceLd } from "@/lib/sources/jpl/format";

const THIRTY_DAYS_MS = 30 * 86_400_000;

export async function getConsoleSummary(): Promise<PanelResult<ConsoleSummary>> {
  const [cad, apophis] = await Promise.all([getCloseApproaches(), getApophis()]);

  if (cad.status === "error") return cad;
  if (cad.status === "empty") return { status: "empty" };

  const nowMs = Date.now();
  const within30d = cad.data.approaches.filter((row) => row.approxUtcMs <= nowMs + THIRTY_DAYS_MS);
  const pool = within30d.length > 0 ? within30d : cad.data.approaches;
  const closest = [...pool].sort((a, b) => a.distAu - b.distAu || a.tdbMs - b.tdbMs)[0]!;

  const headline = `${closest.des} · ${formatDistanceLd(closest.distLd)} · ${formatApproxUtcDate(closest.approxUtcMinuteMs)}`;
  const count = cad.data.approaches.length;
  const lines: string[] = [
    `${count} ${count === 1 ? "object" : "objects"} within 10 LD in 60 days`,
  ];

  if (apophis.status === "ready") {
    const days = Math.max(0, Math.floor((apophis.data.approxUtcMs - nowMs) / 86_400_000));
    lines.push(`Apophis 2029: ${days.toLocaleString("en-US")} ${days === 1 ? "day" : "days"}`);
  } else if (apophis.status === "error") {
    console.warn(apophis.detail);
  }

  return {
    status: "ready",
    data: {
      console: "near-earth",
      headline,
      lines,
      source: "JPL CNEOS",
      observedAt: null,
      retrievedAt: cad.data.retrievedAt,
      staleAfterMs: 2 * 3_600_000,
      href: "/consoles/near-earth",
    },
  };
}
