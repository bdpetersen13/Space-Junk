import "server-only";
import { cache } from "react";
import { fetchSource, type SourceResult } from "@/lib/server/fetch-source";
import { parseGibsCapabilities, type GibsLayerDates } from "@/lib/sources/gibs/capabilities";

export const gibsCacheTag = "gibs-layer-dates";
const defaultBase = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best";

export function getGibsBase(): string {
  const configured = process.env.GIBS_WMTS_BASE_URL ?? defaultBase;
  if (!URL.canParse(configured)) return defaultBase;
  const parsed = new URL(configured);
  if ((parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
    parsed.username || parsed.password || parsed.search || parsed.hash) return defaultBase;
  return parsed.href.replace(/\/$/, "");
}

export const getGibsLayerDates = cache(async (revalidateOnRead = true): Promise<SourceResult<GibsLayerDates>> => {
  const url = new URL(`${getGibsBase()}/wmts.cgi`);
  url.searchParams.set("SERVICE", "WMTS");
  url.searchParams.set("REQUEST", "GetCapabilities");
  return fetchSource(url, {
    source: "NASA GIBS", provider: "gibs-capabilities", mode: "text", tag: gibsCacheTag,
    revalidate: 86_400, revalidateOnRead, selectVersion: "1", maxCachedBytes: 1_000, expectedStatus: 200,
    select: (input) => parseGibsCapabilities(String(input)),
  });
});
