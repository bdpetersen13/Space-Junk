import "server-only";
import { getGdacs } from "@/lib/server/sources/gdacs";
import { getNhcStorms } from "@/lib/server/sources/nhc";
import { getAlerts, getScales } from "@/lib/server/sources/swpc";
import { getQuakes } from "@/lib/server/sources/usgs";
import { buildOverviewAlerts, type QualifyingAlert } from "@/lib/sources/alerts/rules";

export async function getOverviewAlerts(now: Date): Promise<QualifyingAlert[]> {
  const [scales, swpcAlerts, gdacs, nhc, significantQuakes] = await Promise.all([
    getScales(),
    getAlerts(now),
    getGdacs(),
    getNhcStorms(),
    getQuakes("significant_month"),
  ]);

  return buildOverviewAlerts({
    nowMs: now.getTime(),
    swpcCurrentScales: scales.status === "ready" ? scales.data.current : null,
    swpcAlerts: swpcAlerts.status === "ready" ? swpcAlerts.data : null,
    gdacsDisasters: gdacs.status === "ready" ? gdacs.data : null,
    nhcStorms: nhc.status === "ready" ? nhc.data.storms : null,
    usgsSignificantQuakes: significantQuakes.status === "ready" ? significantQuakes.data.quakes : null,
  });
}
