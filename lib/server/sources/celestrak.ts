import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import type { PanelError } from "@/lib/panel-result";
import { fetchSource, requestSource, type SourceError, type SourceResult } from "@/lib/server/fetch-source";
import { compactColumns, type ElementsResponse, type OrbitResponseError } from "@/lib/sources/celestrak/compact";
import { parseGpCsv, type ElementRows } from "@/lib/sources/celestrak/gp-csv";
import { parseSatcatCsv } from "@/lib/sources/celestrak/satcat-csv";
import { parseSocrates } from "@/lib/sources/celestrak/socrates-html";
import { sets, type SetId, type SmallSetId } from "@/lib/sources/celestrak/sets";

const elementsTtl = 7_200;
const satcatTtl = 86_400;
const celestrakDefault = "https://celestrak.org";
type NonemptyElements = ElementRows & { newestEpoch: string };
type ElementsResult = SourceResult<NonemptyElements> | { status: "empty"; retrievedAt: number };

function celestrakUrl(path: string, query: Record<string, string>) {
  const base = (process.env.CELESTRAK_BASE_URL ?? celestrakDefault).replace(/\/$/, "");
  const target = `${base}/${path}?${new URLSearchParams(query).toString().replaceAll("+", "%20")}`;
  return URL.canParse(target) ? new URL(target) : null;
}

function elementUrl(set: SetId) {
  const { query, value } = sets[set];
  return celestrakUrl("NORAD/elements/gp.php", { [query]: value, FORMAT: "csv" });
}

function invalidEndpoint(source: string): SourceError {
  return { status: "error", kind: "request", detail: `The ${source} endpoint is invalid.`, retrievedAt: Date.now() };
}

function classifyElements(result: SourceResult<ElementRows>): ElementsResult {
  if (result.status === "error") return result;
  const { newestEpoch, rows, dropped } = result.data;
  return newestEpoch
    ? { ...result, data: { rows, newestEpoch, dropped } }
    : { status: "empty", retrievedAt: result.retrievedAt };
}

export const getElementsSet = cache(async (set: SmallSetId, revalidateOnRead = true): Promise<ElementsResult> => {
  const url = elementUrl(set);
  if (!url) return invalidEndpoint("CelesTrak GP");
  const result = await fetchSource(url, {
    provider: "celestrak", source: "CelesTrak GP", mode: "text", expectedStatus: 200,
    revalidate: elementsTtl, tag: `celestrak-gp-${set}`, revalidateOnRead, selectVersion: "1",
    select(raw) {
      const parsed = parseGpCsv(raw as string, set);
      return parsed.status === "ready" ? { ok: true, data: parsed.data } : parsed;
    },
  });
  return classifyElements(result);
});

const activeFailures = new Map<string, SourceError>();
const activeRequests = new Map<string, Promise<ElementsResult>>();

const noPermanentStop = Symbol("No permanent CelesTrak stop");

async function permanentActiveStop(key: string) {
  // Only the stop record belongs in the small data cache. A successful active
  // response stays entirely in the ISR cache.
  async function loadStop() {
    const error = activeFailures.get(key);
    if (error?.permanent) return error;
    throw noPermanentStop;
  }
  loadStop.toString = () => "space-junk-active-stop-v1";
  try {
    return await unstable_cache(loadStop, [key], { revalidate: false })();
  } catch (error) {
    if (error !== noPermanentStop) throw error;
    return undefined;
  }
}

export async function requestActiveSet(): Promise<ElementsResult> {
  const url = elementUrl("active");
  if (!url) return invalidEndpoint("CelesTrak GP");
  const key = url.href;
  const failure = activeFailures.get(key);
  if (failure && (failure.permanent || (failure.nextAttemptAt ?? 0) > Date.now())) return failure;
  const pending = activeRequests.get(key);
  if (pending) return pending;
  async function load(target: URL) {
    const stop = await permanentActiveStop(key);
    if (stop) {
      activeFailures.set(key, stop);
      return stop;
    }
    const result = await requestSource(target, {
      provider: "celestrak", source: "CelesTrak GP", mode: "text", expectedStatus: 200,
    });
    const classified = result.status === "error" ? result : classifyElements({
      ...parseGpCsv(result.data, "active"), retrievedAt: result.retrievedAt,
    });
    if (classified.status !== "error") {
      activeFailures.delete(key);
      return classified;
    }
    const error = { ...classified, nextAttemptAt: retryDeadline(classified, elementsTtl) };
    activeFailures.set(key, error);
    if (error.permanent) await permanentActiveStop(key);
    return error;
  }
  const request = load(url).finally(() => activeRequests.delete(key));
  activeRequests.set(key, request);
  return request;
}

export const getSocrates = cache(async (query?: "iss", revalidateOnRead = true) => {
  const url = celestrakUrl("socrates/table-socrates.php", {
    ...(query === "iss" ? { CATNR: "25544," } : { NAME: "," }), ORDER: "MINRANGE", MAX: "25",
  });
  if (!url) return invalidEndpoint("CelesTrak SOCRATES");
  return fetchSource(url, {
    provider: "celestrak-socrates", source: "CelesTrak SOCRATES", mode: "text", expectedStatus: 200,
    revalidate: 50_400, tag: "celestrak-socrates", revalidateOnRead, selectVersion: "1",
    select(raw) {
      const result = parseSocrates(raw as string);
      return result.status === "error" ? result : { ok: true, data: result.data };
    },
  });
});

export async function getSatcat(id: number) {
  const url = celestrakUrl("satcat/records.php", { CATNR: String(id), FORMAT: "csv" });
  if (!url) return invalidEndpoint("CelesTrak SATCAT");
  const result = await fetchSource(url, {
    provider: "celestrak-satcat", source: "CelesTrak SATCAT", mode: "text", expectedStatus: 200,
    revalidate: satcatTtl, tag: `celestrak-satcat-${id}`, selectVersion: "1",
    select(raw) {
      const parsed = parseSatcatCsv(raw as string, id);
      return parsed.status === "error" ? parsed : { ok: true, data: parsed.status === "ready" ? parsed.data : null };
    },
  });
  if (result.status === "error") return result;
  return result.data === null ? { status: "empty" as const, retrievedAt: result.retrievedAt } : {
    status: "ready" as const, data: result.data, retrievedAt: result.retrievedAt,
  };
}

function retryDeadline(error: SourceError, revalidate: number) {
  return Math.max(error.nextAttemptAt ?? 0, error.retryAt ?? 0, error.retrievedAt + revalidate * 1_000);
}

export function orbitRouteError(error: PanelError & Partial<SourceError>, revalidate: number): OrbitResponseError {
  const nextAttemptAt = retryDeadline({ ...error, retrievedAt: error.retrievedAt ?? Date.now() }, revalidate);
  return {
    status: "error", kind: error.kind === "rate_limit" ? "http" : error.kind, detail: error.detail,
    nextAttemptAt: new Date(nextAttemptAt).toISOString(), httpStatus: error.httpStatus, permanent: error.permanent,
  };
}

export async function elementsResponse(set: SetId): Promise<ElementsResponse> {
  const result = set === "active" ? await requestActiveSet() : await getElementsSet(set);
  if (result.status === "error") return orbitRouteError(result, elementsTtl);
  const stamp = { set, source: "CelesTrak GP" as const, retrievedAt: new Date(result.retrievedAt).toISOString() };
  return result.status === "empty" ? { status: "empty", count: 0, ...stamp } : {
    status: "ready", count: result.data.rows.length, ...stamp, ...result.data, columns: compactColumns,
  };
}
