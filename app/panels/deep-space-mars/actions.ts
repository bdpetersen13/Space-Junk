"use server";

import { retrySource } from "@/lib/server/retry-source";
import { getMarsRoverImages, marsRawTags } from "@/lib/server/sources/mars";

export async function retryPerseverance() {
  await retrySource(marsRawTags.mars2020, () => getMarsRoverImages("mars2020", false));
}

export async function retryCuriosity() {
  await retrySource(marsRawTags.msl, () => getMarsRoverImages("msl", false));
}
