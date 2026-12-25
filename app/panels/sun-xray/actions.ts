"use server";

import { retrySource } from "@/lib/server/retry-source";
import { flares30dTag, getFlares30d } from "@/lib/server/sources/donki";
import { flares7dTag, flaresLatestTag, getFlares7d, getFlaresLatest, getXray, xrayTag } from "@/lib/server/sources/swpc-xray";
import type { XrayRange } from "@/lib/sources/swpc/xray";

export async function retryXray(range: XrayRange) {
  if (range !== "1d" && range !== "7d") return;
  await retrySource(xrayTag, () => getXray(range, false));
}

export async function retryLatestFlare() {
  await retrySource(flaresLatestTag, () => getFlaresLatest(false));
}

export async function retrySwpcFlares() {
  await retrySource(flares7dTag, () => getFlares7d(false));
}

export async function retryDonkiFlares() {
  await retrySource(flares30dTag, () => getFlares30d(new Date(), false));
}
