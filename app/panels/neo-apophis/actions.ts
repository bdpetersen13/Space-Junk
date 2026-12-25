"use server";

import { updateTag } from "next/cache";
import { JPL_CAD_APOPHIS_TAG, JPL_SBDB_TAG } from "@/lib/server/sources/jpl-ssd";

export async function retryApophis() {
  updateTag(JPL_CAD_APOPHIS_TAG);
  updateTag(JPL_SBDB_TAG);
}
