"use server";

import { retrySource } from "@/lib/server/retry-source";
import { getSpacecraftDistance, horizonsTag } from "@/lib/server/sources/horizons";
import { HORIZONS_FLEET } from "@/lib/sources/horizons/observer";

export async function retryHorizonsDistances() {
  const todayUtc = new Date().toISOString().slice(0, 10);
  for (const craft of HORIZONS_FLEET) {
    await retrySource(horizonsTag(craft.id), () => getSpacecraftDistance(craft, todayUtc, false));
  }
}
