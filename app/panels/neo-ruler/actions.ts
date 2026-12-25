"use server";

import { updateTag } from "next/cache";
import { JPL_CAD_60D_TAG, JPL_CAD_APOPHIS_TAG, JPL_CAD_PHA_60D_TAG } from "@/lib/server/sources/jpl-ssd";

export async function retryRuler() {
  updateTag(JPL_CAD_60D_TAG);
  updateTag(JPL_CAD_PHA_60D_TAG);
  updateTag(JPL_CAD_APOPHIS_TAG);
}
