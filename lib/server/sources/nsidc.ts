import "server-only";
import { cache } from "react";
import type { PanelResult } from "@/lib/panel-result";
import { fetchSource, type SourceResult } from "@/lib/server/fetch-source";
import { parseSeaIceClimatologyCsv, parseSeaIceDailyCsv } from "@/lib/sources/nsidc/seaice";

type Hemisphere = "north" | "south";
type Feed = "daily" | "climatology";

export function seaIceTag(hemisphere: Hemisphere, product: Feed) {
  return `nsidc-${hemisphere}-${product}`;
}

async function getSeaIce<T>(
  hemisphere: Hemisphere, product: Feed, path: string, parse: (csv: string) => PanelResult<T>, revalidateOnRead: boolean,
): Promise<SourceResult<T> | { status: "empty"; retrievedAt: number }> {
  const base = (process.env.NSIDC_SEAICE_BASE_URL ?? "https://noaadata.apps.nsidc.org/NOAA/G02135").replace(/\/$/, "");
  const prefix = hemisphere === "north" ? "N" : "S";
  const endpoint = `${base}/${hemisphere}/daily/data/${prefix}_seaice_extent_${path}_v4.0.csv`;
  const region = hemisphere === "north" ? "Arctic" : "Antarctic";
  const source = `NSIDC ${region} sea ice ${product === "daily" ? "extent" : "climatology"}`;
  if (!URL.canParse(endpoint)) {
    return { status: "error", kind: "request", detail: `The ${source} endpoint is invalid.`, retrievedAt: Date.now() };
  }
  const result = await fetchSource<T | null>(new URL(endpoint), {
    provider: "nsidc", source, mode: "text", tag: seaIceTag(hemisphere, product), revalidate: 43_200,
    revalidateOnRead, maxCachedBytes: product === "daily" ? 35_000 : 12_000, selectVersion: "1",
    select(raw) {
      const result = parse(raw as string);
      if (result.status === "error") return result;
      return { ok: true, data: result.status === "ready" ? result.data : null };
    },
  });
  if (result.status === "error") return result;
  return result.data === null ? { status: "empty", retrievedAt: result.retrievedAt } : { ...result, data: result.data };
}

export const getSeaIceDaily = cache((hemisphere: Hemisphere, revalidateOnRead = true) =>
  getSeaIce(hemisphere, "daily", "daily", parseSeaIceDailyCsv, revalidateOnRead));

export const getSeaIceClimatology = cache((hemisphere: Hemisphere, revalidateOnRead = true) =>
  getSeaIce(hemisphere, "climatology", "climatology_1981-2010", parseSeaIceClimatologyCsv, revalidateOnRead));
