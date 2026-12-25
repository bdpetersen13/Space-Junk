import "server-only";
import { cache } from "react";
import { fetchSource, type SourceResult } from "@/lib/server/fetch-source";
import { parseQuakes, type QuakeFeed, type QuakeProduct } from "@/lib/sources/usgs/feed";

export const usgsTags = {
  "4.5_day": "usgs-4.5-day",
  "4.5_week": "usgs-4.5-week",
  "significant_month": "usgs-significant-month",
} as const satisfies Record<QuakeProduct, string>;

type QuakeResult = SourceResult<QuakeFeed> | { status: "empty"; generatedAt: number; retrievedAt: number };

export const getQuakes = cache(async (product: QuakeProduct = "4.5_day", revalidateOnRead = true): Promise<QuakeResult> => {
  const base = (process.env.USGS_FEED_BASE_URL ?? "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary").replace(/\/$/, "");
  const target = `${base}/${product}.geojson`;
  if (!URL.canParse(target)) {
    return { status: "error", kind: "request", detail: "The USGS endpoint is invalid.", retrievedAt: Date.now() } as const;
  }
  const result = await fetchSource(new URL(target), {
    provider: "usgs", source: "USGS", tag: usgsTags[product], revalidate: 300,
    expectedStatus: 200, revalidateOnRead, selectVersion: "1",
    select(raw) {
      const parsed = parseQuakes(raw);
      return "status" in parsed ? parsed : { ok: true, data: parsed };
    },
  });
  if (result.status === "error" || result.data.quakes.length > 0) return result;
  return { status: "empty" as const, generatedAt: result.data.generatedAt, retrievedAt: result.retrievedAt };
});
