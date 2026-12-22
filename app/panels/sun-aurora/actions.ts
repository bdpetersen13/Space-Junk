"use server";

import { retrySource } from "@/lib/server/retry-source";
import { getOvationGrid, ovationCacheTag } from "@/lib/server/sources/swpc-aurora";

export async function retryOvation() {
  await retrySource(ovationCacheTag, () => getOvationGrid({ revalidateOnRead: false }));
}
