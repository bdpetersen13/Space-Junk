import "server-only";
import { getKp1m, getKp3h, getKpForecast, getMagSummary, getScales, getWindSummary } from "@/lib/server/sources/swpc";

export async function getSunNow() {
  const [scales, estimate, official, forecast, speed, magnetic] = await Promise.all([
    getScales(), getKp1m(), getKp3h(), getKpForecast(), getWindSummary(), getMagSummary(),
  ]);
  return { scales, estimate, official, forecast, speed, magnetic };
}
