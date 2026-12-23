import "server-only";
import { cache } from "react";
import { fetchSource } from "@/lib/server/fetch-source";
import { parseGistempCsv } from "@/lib/sources/gistemp/csv";

export const gistempTag = "gistemp-monthly";

export const getGistemp = cache(async (revalidateOnRead = true) => {
  const endpoint = process.env.GISTEMP_URL ?? "https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv";
  if (!URL.canParse(endpoint)) {
    return { status: "error", kind: "request", detail: "The NASA GISS GISTEMP endpoint is invalid.", retrievedAt: Date.now() } as const;
  }
  const result = await fetchSource(new URL(endpoint), {
    provider: "gistemp", source: "NASA GISS GISTEMP", mode: "text", tag: gistempTag, revalidate: 86_400,
    revalidateOnRead, maxCachedBytes: 8_000, selectVersion: "1",
    select(raw) {
      const result = parseGistempCsv(raw as string);
      if (result.status === "error") return result;
      return { ok: true, data: result.status === "ready" ? result.data : null };
    },
  });
  if (result.status === "error") return result;
  return result.data === null
    ? { status: "empty", retrievedAt: result.retrievedAt } as const
    : { ...result, data: result.data };
});
