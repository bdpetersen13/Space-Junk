"use server";

import { retrySource } from "@/lib/server/retry-source";
import { epicTag, getEpicNatural } from "@/lib/server/sources/epic";

export async function retryEpic() {
  await retrySource(epicTag, () => getEpicNatural(false));
}
