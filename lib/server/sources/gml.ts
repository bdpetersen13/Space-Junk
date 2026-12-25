import "server-only";
import { cache } from "react";
import { fetchSource, type SourceResult } from "@/lib/server/fetch-source";
import { parseCo2Csv, type Co2Series } from "@/lib/sources/gml/co2";

export const co2Tag = "gml-co2-daily";

export const getCo2 = cache(async (revalidateOnRead = true): Promise<SourceResult<Co2Series> | { status: "empty"; retrievedAt: number }> => {
  const endpoint = process.env.GML_CO2_DAILY_URL ?? "https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_daily_mlo.csv";
  if (!URL.canParse(endpoint)) {
    return { status: "error", kind: "request", detail: "The NOAA GML daily CO₂ endpoint is invalid.", retrievedAt: Date.now() };
  }
  const result = await fetchSource<Co2Series | null>(new URL(endpoint), {
    provider: "gml", source: "NOAA GML", mode: "text", tag: co2Tag, revalidate: 43_200,
    revalidateOnRead, maxCachedBytes: 24_000, selectVersion: "1",
    select(raw) {
      const result = parseCo2Csv(raw as string);
      if (result.status === "error") return result;
      return { ok: true, data: result.status === "ready" ? result.data : null };
    },
  });
  if (result.status === "error") return result;
  return result.data === null ? { status: "empty", retrievedAt: result.retrievedAt } : { ...result, data: result.data };
});
