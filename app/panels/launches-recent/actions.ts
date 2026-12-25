"use server";

import { retrySource } from "@/lib/server/retry-source";
import { getPrevious10 } from "@/lib/server/sources/ll2";
import { ll2Endpoints } from "@/lib/sources/ll2/budget";

export async function retryRecentLaunches() {
  await retrySource(ll2Endpoints.previous10.tag, () => getPrevious10(false));
}
