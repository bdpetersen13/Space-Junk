import "server-only";
import { cache } from "react";
import { fetchSource, type SourceResult } from "@/lib/server/fetch-source";
import { parseNhcStorms, type StormFeed } from "@/lib/sources/nhc/storms";

export const nhcTag = "nhc-current-storms";

type NhcResult = SourceResult<StormFeed> | { status: "empty"; retrievedAt: number };

export const getNhcStorms = cache(async (revalidateOnRead = true): Promise<NhcResult> => {
  const endpoint = process.env.NHC_STORMS_URL ?? "https://www.nhc.noaa.gov/CurrentStorms.json";
  if (!URL.canParse(endpoint)) {
    return { status: "error", kind: "request", detail: "The NOAA NHC endpoint is invalid.", retrievedAt: Date.now() } as const;
  }
  const result = await fetchSource(new URL(endpoint), {
    provider: "nhc", source: "NOAA NHC", tag: nhcTag, revalidate: 900,
    expectedStatus: 200, revalidateOnRead, selectVersion: "1",
    select(raw) {
      const parsed = parseNhcStorms(raw);
      return "status" in parsed ? parsed : { ok: true, data: parsed };
    },
  });
  if (result.status === "error" || result.data.storms.length > 0) return result;
  return { status: "empty" as const, retrievedAt: result.retrievedAt };
});
