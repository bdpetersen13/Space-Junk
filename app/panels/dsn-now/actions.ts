"use server";

import { retrySource } from "@/lib/server/retry-source";
import { dsnConfigTag, dsnFeedTag, getDsnConfig, getDsnFeed } from "@/lib/server/sources/dsn";

export async function retryDsnNow() {
  await Promise.all([
    retrySource(dsnFeedTag, () => getDsnFeed(false)),
    retrySource(dsnConfigTag, () => getDsnConfig(false)),
  ]);
}
