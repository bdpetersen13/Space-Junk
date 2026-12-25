import "server-only";
import type { PanelResult } from "@/lib/panel-result";
import {
  getCloseApproaches,
  JPL_CAD_60D_TAG,
  JPL_CAD_PHA_60D_TAG,
  type CloseApproachesData,
} from "@/lib/server/sources/jpl-ssd";

export const neoCacheTags = [JPL_CAD_60D_TAG, JPL_CAD_PHA_60D_TAG] as const;

export async function getNeoCloseApproaches(): Promise<PanelResult<CloseApproachesData>> {
  return getCloseApproaches();
}
