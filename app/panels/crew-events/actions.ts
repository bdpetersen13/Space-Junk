"use server";

import { retrySource } from "@/lib/server/retry-source";
import { getEvents10 } from "@/lib/server/sources/ll2";
import { ll2Endpoints } from "@/lib/sources/ll2/budget";

export async function retryCrewEvents() {
  await retrySource(ll2Endpoints.events10.tag, () => getEvents10(false));
}
