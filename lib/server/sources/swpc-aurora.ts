import "server-only";
import { parseOvationGrid } from "@/lib/sources/swpc/ovation";
import { fetchSwpc } from "./swpc-feed";

export const ovationCacheTag = "swpc-ovation";

export function getOvationGrid({ revalidateOnRead }: { revalidateOnRead?: boolean } = {}) {
  return fetchSwpc("json/ovation_aurora_latest.json", ovationCacheTag, 300, parseOvationGrid, {
    source: "NOAA SWPC OVATION",
    revalidateOnRead,
  });
}
