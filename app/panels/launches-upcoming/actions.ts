"use server";

import { retrySource } from "@/lib/server/retry-source";
import { getUpcoming10 } from "@/lib/server/sources/ll2";
import { ll2Endpoints } from "@/lib/sources/ll2/budget";

export async function retryUpcomingLaunches() {
  await retrySource(ll2Endpoints.upcoming10.tag, () => getUpcoming10(false));
}
