"use server";

import { retrySource } from "@/lib/server/retry-source";
import { getCo2, co2Tag } from "@/lib/server/sources/gml";
import { getGistemp, gistempTag } from "@/lib/server/sources/gistemp";
import { getSeaIceClimatology, getSeaIceDaily, seaIceTag } from "@/lib/server/sources/nsidc";

export async function retryCo2() {
  await retrySource(co2Tag, () => getCo2(false));
}

export async function retryTemperature() {
  await retrySource(gistempTag, () => getGistemp(false));
}

export async function retrySeaIce(hemisphere: "north" | "south", product: "daily" | "climatology") {
  if ((hemisphere !== "north" && hemisphere !== "south") ||
      (product !== "daily" && product !== "climatology")) return;
  const read = product === "daily" ? getSeaIceDaily : getSeaIceClimatology;
  await retrySource(seaIceTag(hemisphere, product), () => read(hemisphere, false));
}
