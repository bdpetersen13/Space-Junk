"use server";

import { updateTag } from "next/cache";
import { JPL_FIREBALL_TAG } from "@/lib/server/sources/jpl-ssd";

export async function retryFireballs() {
  updateTag(JPL_FIREBALL_TAG);
}
