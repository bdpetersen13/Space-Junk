import "server-only";
import { getSocrates } from "@/lib/server/sources/celestrak";
import { getGdacs } from "@/lib/server/sources/gdacs";
import { getCloseApproaches } from "@/lib/server/sources/jpl-ssd";
import { getEvents10, getUpcoming10 } from "@/lib/server/sources/ll2";
import { getKpForecast } from "@/lib/server/sources/swpc";
import { getQuakes } from "@/lib/server/sources/usgs";
import {
  buildOverviewTimelineItems,
  type TimelineItem,
} from "@/lib/sources/timeline";

export type OverviewTimelineData = {
  items: TimelineItem[];
  unavailableSources: string[];
  nowMs: number;
};

export async function getOverviewTimeline(now: Date): Promise<OverviewTimelineData> {
  const [launches, events, cad, socrates, kpForecast, gdacs, significantQuakes] =
    await Promise.all([
      getUpcoming10(),
      getEvents10(),
      getCloseApproaches(),
      getSocrates(),
      getKpForecast(),
      getGdacs(),
      getQuakes("significant_month"),
    ]);

  const unavailable: string[] = [];
  if (launches.status === "error" || events.status === "error") {
    unavailable.push("Launch Library 2");
  }
  if (cad.status === "error") {
    unavailable.push("JPL CNEOS");
  }
  if (socrates.status === "error") {
    unavailable.push("CelesTrak SOCRATES");
  }
  if (kpForecast.status === "error") {
    unavailable.push("NOAA SWPC");
  }
  if (gdacs.status === "error") {
    unavailable.push("GDACS");
  }
  if (significantQuakes.status === "error") {
    unavailable.push("USGS");
  }

  const nowMs = now.getTime();
  const items = buildOverviewTimelineItems({
    nowMs,
    launches: launches.status === "ready" ? launches.data : null,
    events: events.status === "ready" ? events.data : null,
    cadApproaches: cad.status === "ready" ? cad.data.approaches : null,
    socratesPairs: socrates.status === "ready" ? socrates.data.pairs : null,
    kpForecast: kpForecast.status === "ready" ? kpForecast.data : null,
    gdacsDisasters: gdacs.status === "ready" ? gdacs.data : null,
    usgsSignificantQuakes:
      significantQuakes.status === "ready" ? significantQuakes.data.quakes : null,
  });

  return {
    items,
    unavailableSources: unavailable,
    nowMs,
  };
}
