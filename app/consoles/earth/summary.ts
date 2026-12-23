import "server-only";
import { getEonetFeed } from "@/app/panels/eonet/data";
import type { ConsoleSummary } from "@/lib/console-summary";
import type { PanelResult } from "@/lib/panel-result";
import { getGdacs } from "@/lib/server/sources/gdacs";
import { getCo2 } from "@/lib/server/sources/gml";
import { getQuakes } from "@/lib/server/sources/usgs";

const utcDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export async function getConsoleSummary(): Promise<PanelResult<ConsoleSummary>> {
  const [events, quakeFeed, disasters, co2] = await Promise.all([getEonetFeed(), getQuakes("4.5_day"), getGdacs(), getCo2()]);
  if (events.status !== "ready") return events;

  const alerts: string[] = [];
  if (quakeFeed.status === "ready") {
    const largest = Math.max(...quakeFeed.data.quakes.map(({ magnitude }) => magnitude));
    alerts.push(`Largest quake in 24 h: M ${largest.toFixed(1)}`);
  } else if (quakeFeed.status === "error") {
    console.warn(quakeFeed.detail);
  }
  if (disasters.status === "ready") {
    const red = disasters.data.filter(({ alert }) => alert === "Red").length;
    const orange = disasters.data.length - red;
    const levels = [red ? `${red} Red` : "", orange ? `${orange} Orange` : ""].filter(Boolean);
    alerts.push(`GDACS: ${levels.join(", ")}`);
  } else if (disasters.status === "empty") {
    alerts.push("No current GDACS Orange or Red alerts");
  } else {
    console.warn(disasters.detail);
  }

  const lines = alerts.length ? [alerts.join(" · ")] : [];
  if (co2.status === "ready") {
    const { date, ppm } = co2.data.latest;
    lines.push(`CO₂ ${ppm.toFixed(2)} ppm (${utcDay.format(new Date(date))})`);
  } else if (co2.status === "error") {
    console.warn(co2.detail);
  }

  const { count } = events.data;
  return {
    status: "ready",
    data: {
      console: "earth", headline: `${count} active natural ${count === 1 ? "event" : "events"}`, lines, source: "NASA EONET", observedAt: null,
      retrievedAt: events.retrievedAt, staleAfterMs: 15 * 60_000, href: "/consoles/earth",
    },
  };
}
