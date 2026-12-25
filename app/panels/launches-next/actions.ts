"use server";

import { retrySource } from "@/lib/server/retry-source";
import { getNextDetailed, getUpcoming10 } from "@/lib/server/sources/ll2";
import { ll2Endpoints } from "@/lib/sources/ll2/budget";

export async function retryNextLaunch() {
  await Promise.all([
    retrySource(ll2Endpoints.upcoming10.tag, () => getUpcoming10(false)),
    retrySource(ll2Endpoints.nextDetailed.tag, () => getNextDetailed(false)),
  ]);
}
