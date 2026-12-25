import "server-only";
import { parseCmes } from "@/lib/sources/donki/cme";
import { parseDonkiFlares } from "@/lib/sources/donki/flr";
import { fetchSource, type SourceResult } from "@/lib/server/fetch-source";

export const cmes30dTag = "donki-cme";
export const flares30dTag = "donki-flr";

async function getDonkiEvents<T>(
  now: Date, product: "CME" | "FLR", tag: string, parse: (raw: unknown) => T[] | null, revalidateOnRead: boolean,
): Promise<SourceResult<T[]> | { status: "empty"; retrievedAt: number }> {
  const source = `NASA DONKI ${product}`;
  const base = (process.env.DONKI_BASE_URL ?? "https://ccmc.gsfc.nasa.gov/DONKI-API").replace(/\/$/, "");
  let url: URL;
  try {
    url = new URL(`${base}/get/${product}`);
  } catch {
    return { status: "error", kind: "request", detail: `The ${source} endpoint is invalid.`, retrievedAt: Date.now() } as const;
  }
  const starts = new Date(now);
  starts.setUTCDate(starts.getUTCDate() - 29);
  url.searchParams.set("startDate", starts.toISOString().slice(0, 10));
  url.searchParams.set("endDate", now.toISOString().slice(0, 10));
  const result = await fetchSource<T[]>(url, {
    source, provider: "donki", tag, revalidate: 900, expectedStatus: 200, revalidateOnRead, selectVersion: "1",
    select(raw) {
      const data = parse(raw);
      return data === null
        ? { status: "error", kind: "schema", detail: `${source} returned an unexpected event format.` }
        : { ok: true, data };
    },
  });
  if (result.status === "ready" && result.data.length === 0) {
    return { status: "empty", retrievedAt: result.retrievedAt } as const;
  }
  return result;
}

export function getCmes30d(now: Date, revalidateOnRead = true) {
  return getDonkiEvents(now, "CME", cmes30dTag, parseCmes, revalidateOnRead);
}

export function getFlares30d(now: Date, revalidateOnRead = true) {
  return getDonkiEvents(now, "FLR", flares30dTag, parseDonkiFlares, revalidateOnRead);
}
