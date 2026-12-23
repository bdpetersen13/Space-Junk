import "server-only";
import { cache } from "react";
import { fetchSource, type SourceResult } from "@/lib/server/fetch-source";
import { parseGdacs, type Disaster } from "@/lib/sources/gdacs/events";

export const gdacsTag = "gdacs-current";

type GdacsResult = SourceResult<Disaster[]> | { status: "empty"; retrievedAt: number };

export const getGdacs = cache(async (revalidateOnRead = true): Promise<GdacsResult> => {
  const base = (process.env.GDACS_API_URL ?? "https://www.gdacs.org/gdacsapi/api").replace(/\/$/, "");
  const target = `${base}/Events/geteventlist/SEARCH`;
  if (!URL.canParse(target)) {
    return { status: "error", kind: "request", detail: "The GDACS endpoint is invalid.", retrievedAt: Date.now() } as const;
  }
  const url = new URL(target);
  url.searchParams.set("eventlist", "EQ,TC,FL,VO,DR,WF");
  url.searchParams.set("alertlevel", "Orange;Red");
  const result = await fetchSource(url, {
    provider: "gdacs", source: "GDACS", tag: gdacsTag, revalidate: 900,
    expectedStatus: 200, httpErrorMessageField: "message", revalidateOnRead, selectVersion: "1", maxCachedBytes: 30_000,
    select(raw) {
      const parsed = parseGdacs(raw);
      return Array.isArray(parsed) ? { ok: true, data: parsed } : parsed;
    },
  });
  if (result.status === "error" || result.data.length > 0) return result;
  return { status: "empty" as const, retrievedAt: result.retrievedAt };
});
