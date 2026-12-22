import "server-only";
import { getIssPosition } from "@/app/panels/iss/data";
import { formatIssCoordinate } from "@/app/panels/iss/telemetry";
import { getKp1m, getScales } from "@/lib/server/sources/swpc";
import { kpStaleAfterMs } from "@/lib/sources/swpc/kp";
import { kpHeadline } from "@/lib/sources/swpc/kp-bands";
import type { PanelResult } from "@/lib/panel-result";

export async function getOverviewIss(): Promise<PanelResult<string>> {
  const result = await getIssPosition();
  if (result.status !== "ready") return result;

  const { latitude, longitude } = result.data;
  return {
    status: "ready",
    data: `${formatIssCoordinate(latitude, "N", "S")} · ${formatIssCoordinate(longitude, "E", "W")}`,
  };
}

export async function getOverviewWeather(now: Date) {
  const [estimate, scales] = await Promise.all([getKp1m(), getScales()]);
  if (estimate.status === "error") return estimate;
  const official = scales.status === "ready" ? scales.data.current.levels.G : null;
  return {
    status: "ready",
    data: {
      headline: kpHeadline(estimate.data.kp, official),
      stale: now.getTime() - estimate.data.at > kpStaleAfterMs,
    },
  } as const;
}
