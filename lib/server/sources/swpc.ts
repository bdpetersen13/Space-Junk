import "server-only";
import { cache } from "react";
import { parseF107, parseKp1m, parseKp3h, parseKpForecast, parseMagSummary, parseWindSummary } from "@/lib/sources/swpc/kp";
import { parseScales } from "@/lib/sources/swpc/scales";
import { fetchSwpc } from "./swpc-feed";

export const getScales = cache((revalidateOnRead = true) => fetchSwpc("products/noaa-scales.json", "swpc-scales", 300, parseScales, { revalidateOnRead, source: "NOAA SWPC scales" }));
export const getKp1m = cache((revalidateOnRead = true) => fetchSwpc("json/planetary_k_index_1m.json", "swpc-kp-1m", 60, parseKp1m, { revalidateOnRead, source: "NOAA SWPC Kp estimate" }));
export const getKp3h = cache((revalidateOnRead = true) => fetchSwpc("products/noaa-planetary-k-index.json", "swpc-kp-3h", 300, parseKp3h, { revalidateOnRead, source: "NOAA SWPC official Kp" }));
export const getKpForecast = cache((revalidateOnRead = true) => fetchSwpc("products/noaa-planetary-k-index-forecast.json", "swpc-kp-forecast", 900, parseKpForecast, { revalidateOnRead, source: "NOAA SWPC Kp forecast" }));
export const getWindSummary = cache((revalidateOnRead = true) => fetchSwpc("products/summary/solar-wind-speed.json", "swpc-wind-summary", 60, parseWindSummary, { revalidateOnRead, source: "NOAA SWPC wind summary" }));
export const getMagSummary = cache((revalidateOnRead = true) => fetchSwpc("products/summary/solar-wind-mag-field.json", "swpc-mag-summary", 60, parseMagSummary, { revalidateOnRead, source: "NOAA SWPC magnetic field" }));
export const getF107 = cache((revalidateOnRead = true) => fetchSwpc("products/summary/10cm-flux.json", "swpc-f107", 60, parseF107, { revalidateOnRead, source: "NOAA SWPC 10.7 cm flux" }));

export { getFlares7d, getFlaresLatest, getXray } from "./swpc-xray";
export { getAlerts, getCycleObserved, getCyclePredicted, getRegions, getRtsw24h } from "./swpc-conditions";
export { getOvationGrid } from "./swpc-aurora";
