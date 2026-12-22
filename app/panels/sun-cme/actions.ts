"use server";

import { cmes30dTag, getCmes30d } from "@/lib/server/sources/donki";
import { retrySource } from "@/lib/server/retry-source";

export async function retryCmes() {
  await retrySource(cmes30dTag, () => getCmes30d(new Date(), false));
}
