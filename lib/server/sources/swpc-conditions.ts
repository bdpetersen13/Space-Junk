import "server-only";
import type { PanelError } from "@/lib/panel-result";
import { parseAlerts, recentAlerts } from "@/lib/sources/swpc/alerts";
import { parseCycleObserved, parseCyclePredicted, parseRegions } from "@/lib/sources/swpc/cycle";
import { parseRtswMag, parseRtswWind } from "@/lib/sources/swpc/rtsw";
import { fetchSwpc } from "./swpc-feed";

export const rtswWindTag = "swpc-rtsw-wind";
export const rtswMagTag = "swpc-rtsw-mag";
export const alertsTag = "swpc-alerts";
export const cycleTag = "swpc-cycle";
export const regionsTag = "swpc-regions";

export async function getRtsw24h() {
  const [wind, field] = await Promise.all([
    fetchSwpc("/json/rtsw/rtsw_wind_1m.json", rtswWindTag, 300, parseRtswWind, {
      source: "NOAA SWPC solar wind plasma", timeoutMs: 20_000, maxCachedBytes: 40_000,
    }),
    fetchSwpc("/json/rtsw/rtsw_mag_1m.json", rtswMagTag, 300, parseRtswMag, {
      source: "NOAA SWPC solar wind magnetic field", timeoutMs: 20_000, maxCachedBytes: 40_000,
    }),
  ]);

  if (wind.status === "error" || field.status === "error") {
    return {
      status: "error" as const,
      wind: wind.status === "error" ? wind : null,
      field: field.status === "error" ? field : null,
    };
  }

  const latestTime = Math.max(wind.data.latestTime ?? -Infinity, field.data.latestTime ?? -Infinity);
  const latest = [wind.data.lastActive, field.data.lastActive]
    .filter((sample) => sample !== null)
    .filter(({ observedAt }) => observedAt >= latestTime - 86_400_000)
    .sort((a, b) => b.observedAt - a.observedAt)[0];

  if (!latest) {
    const error: PanelError = {
      status: "error", kind: "schema", detail: "No active solar wind source in the last 24 hours.",
    };
    return { status: "error" as const, noActive: error };
  }

  return {
    status: "ready" as const, latestTime, latest, wind: wind.data, field: field.data,
    retrievedAt: latest === wind.data.lastActive ? wind.retrievedAt : field.retrievedAt,
  };
}

export async function getAlerts(now: Date) {
  const result = await fetchSwpc("/products/alerts.json", alertsTag, 300, parseAlerts, { source: "NOAA SWPC alerts" });
  if (result.status === "error") return result;
  const alerts = recentAlerts(result.data, now);
  return alerts.length > 0
    ? { ...result, data: alerts }
    : { status: "empty" as const, retrievedAt: result.retrievedAt };
}

export function getCycleObserved() {
  return fetchSwpc("/json/solar-cycle/observed-solar-cycle-indices.json", cycleTag, 86_400, parseCycleObserved,
    { source: "NOAA SWPC observed solar cycle" });
}

export function getCyclePredicted() {
  return fetchSwpc("/json/solar-cycle/predicted-solar-cycle.json", cycleTag, 86_400, parseCyclePredicted,
    { source: "NOAA SWPC predicted solar cycle" });
}

export function getRegions() {
  return fetchSwpc("/json/solar_regions.json", regionsTag, 3_600, parseRegions, { source: "NOAA SWPC solar regions" });
}
