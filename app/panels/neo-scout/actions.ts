"use server";

import { updateTag } from "next/cache";
import { JPL_SCOUT_TAG } from "@/lib/server/sources/jpl-ssd";

export async function retryScout() {
  updateTag(JPL_SCOUT_TAG);
}
