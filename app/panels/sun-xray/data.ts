import "server-only";
import { getFlares30d } from "@/lib/server/sources/donki";
import { getFlares7d, getFlaresLatest, getXray } from "@/lib/server/sources/swpc-xray";
import type { XrayRange } from "@/lib/sources/swpc/xray";

export function getSolarFlares(now: Date, range: XrayRange) {
  return Promise.all([getXray(range), getFlaresLatest(), getFlares7d(), getFlares30d(now)]);
}
