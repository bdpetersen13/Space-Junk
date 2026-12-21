import "server-only";
import { getIssPosition } from "@/app/panels/iss/data";
import { formatIssCoordinate } from "@/app/panels/iss/telemetry";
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
