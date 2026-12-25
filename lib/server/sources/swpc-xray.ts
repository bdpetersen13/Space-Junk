import "server-only";
import { parseFlares, parseFlaresLatest } from "@/lib/sources/swpc/flares";
import { parseXray, type XrayRange } from "@/lib/sources/swpc/xray";
import { fetchSwpc } from "./swpc-feed";

export const xrayTag = "swpc-xray";
export const flaresLatestTag = "swpc-flares-latest";
export const flares7dTag = "swpc-flares-7d";

export function getXray(range: XrayRange, revalidateOnRead = true) {
  const file = range === "1d" ? "xrays-1-day.json" : "xrays-7-day.json";
  return fetchSwpc(`/json/goes/primary/${file}`, xrayTag, 120, (raw) => parseXray(raw, range), {
    source: "NOAA SWPC X-ray flux", revalidateOnRead, maxCachedBytes: 60_000,
  });
}

export function getFlaresLatest(revalidateOnRead = true) {
  return fetchSwpc("/json/goes/primary/xray-flares-latest.json", flaresLatestTag, 300, parseFlaresLatest, {
    source: "NOAA SWPC latest flare", revalidateOnRead,
  });
}

export function getFlares7d(revalidateOnRead = true) {
  return fetchSwpc("/json/goes/primary/xray-flares-7-day.json", flares7dTag, 300, parseFlares, {
    source: "NOAA SWPC flare history", revalidateOnRead,
  });
}
