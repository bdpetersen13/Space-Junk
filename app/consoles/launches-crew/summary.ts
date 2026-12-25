import "server-only";
import type { ConsoleSummary } from "@/lib/console-summary";
import type { PanelResult } from "@/lib/panel-result";
import { getEvents10, getStations, getUpcoming10 } from "@/lib/server/sources/ll2";
import { selectHeroLaunch } from "@/lib/sources/ll2/launches";
import { formatStationBreakdown, totalOnboardCrew } from "@/lib/sources/ll2/stations";

const utcDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export async function getConsoleSummary(): Promise<PanelResult<ConsoleSummary>> {
  const [upcoming, stations, events] = await Promise.all([
    getUpcoming10(),
    getStations(),
    getEvents10(),
  ]);

  if (upcoming.status === "error") return upcoming;
  if (upcoming.status === "empty") return { status: "empty" };

  const hero = selectHeroLaunch(upcoming.data, Date.now());
  if (!hero) return { status: "empty" };

  const lines: string[] = [];
  if (stations.status === "ready") {
    const total = totalOnboardCrew(stations.data);
    const breakdown = formatStationBreakdown(stations.data);
    lines.push(`${total} ${total === 1 ? "person" : "people"} in space (${breakdown})`);
  } else if (stations.status === "error") {
    console.warn(stations.detail);
  }

  if (events.status === "ready") {
    const nextEvent = events.data[0];
    lines.push(`Next event: ${utcDay.format(nextEvent.dateMs)} · ${nextEvent.name}`);
  } else if (events.status === "error") {
    console.warn(events.detail);
  }

  return {
    status: "ready",
    data: {
      console: "launches-crew",
      headline: `Next: ${hero.title}`,
      lines,
      source: "Launch Library 2",
      observedAt: null,
      retrievedAt: upcoming.retrievedAt,
      staleAfterMs: 60 * 60_000,
      href: "/consoles/launches-crew",
    },
  };
}
