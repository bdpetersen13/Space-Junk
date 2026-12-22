import "server-only";
import { getOvationGrid } from "@/lib/server/sources/swpc-aurora";
import { swpcUrl } from "@/lib/server/sources/swpc-feed";

export async function getAuroraForecast() {
  const result = await getOvationGrid();
  if (result.status === "error") {
    return {
      ...result,
      images: {
        North: swpcUrl("images/animations/ovation/north/latest.jpg").href,
        South: swpcUrl("images/animations/ovation/south/latest.jpg").href,
      },
    };
  }
  return { ...result, status: result.data.cells.length === 0 ? "empty" as const : "ready" as const };
}
