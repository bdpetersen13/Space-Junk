import "server-only";
import { unstable_cache } from "next/cache";
import type { PanelError } from "@/lib/panel-result";
import { canRetry, enforceMinRevalidate, fitsCacheEntry, jsonByteLength, parseRetryAfter, retryAllowedAt } from "@/lib/sources/http";
import { providerPolicies, type Provider } from "./politeness";

type RequestSourceOptions = {
  source: string;
  provider?: Provider;
  mode?: "json" | "text";
  timeoutMs?: number;
  expectedStatus?: number;
  rateLimitCode?: string;
};

type CacheOptions = RequestSourceOptions & {
  tag: string;
  revalidate: number;
  revalidateOnRead?: boolean;
  maxCachedBytes?: number;
};

type SelectResult<T> = { ok: true; data: T } | PanelError;
type Select<T> = (raw: unknown) => SelectResult<T>;

export type FetchSourceOptions<T = unknown> = CacheOptions & (
  | { select: Select<T>; selectVersion: string }
  | { select?: undefined; selectVersion?: never }
);

type SourceError = PanelError & { retrievedAt: number; retryAt?: number; nextAttemptAt?: number };
export type SourceResult<T> = { status: "ready"; data: T; retrievedAt: number } | SourceError;

function rateLimitError(response: Response, source: string, receivedAt: number): SourceError {
  return {
    status: "error",
    kind: "rate_limit",
    detail: response.status === 429 ? `${source} rate limit reached (HTTP 429).` : `${source} rate limit reached.`,
    retryAt: parseRetryAfter(response.headers.get("retry-after"), receivedAt),
    retrievedAt: receivedAt,
  };
}

function providerErrorCode(body: unknown) {
  if (!body || typeof body !== "object" || !("error" in body)) return;
  const error = body.error;
  if (error && typeof error === "object" && "code" in error) return error.code;
}

function blockedOrigin(url: URL): SourceError | undefined {
  const allowlist = process.env.UPSTREAM_ALLOWLIST;
  if (allowlist === undefined || allowlist.split(",").some((origin) => origin.trim() === url.origin)) return;
  return {
    status: "error", kind: "request", detail: `Blocked outside the test allowlist: ${url.origin}`,
    retrievedAt: Date.now(),
  };
}

function userAgent() {
  const site = process.env.SITE_URL;
  return site ? `SpaceJunkDashboard/1.0 (+${site})` : "SpaceJunkDashboard/1.0";
}

export function requestSource(url: URL, options: RequestSourceOptions & { mode: "text" }): Promise<SourceResult<string>>;
export function requestSource(url: URL, options: RequestSourceOptions): Promise<SourceResult<unknown>>;
export async function requestSource(
  url: URL,
  { source, provider, mode = "json", timeoutMs, expectedStatus, rateLimitCode }: RequestSourceOptions,
): Promise<SourceResult<unknown>> {
  const blocked = blockedOrigin(url);
  if (blocked) return blocked;

  try {
    // Under test, reject redirects to live providers before sending another request.
    const requiredStatus = expectedStatus ?? (provider?.startsWith("celestrak") ? 200 : undefined);
    const followRedirects = requiredStatus === undefined;
    const checkRedirects = process.env.UPSTREAM_ALLOWLIST !== undefined && followRedirects;
    const redirect = checkRedirects || !followRedirects ? "manual" : "follow";
    const signal = AbortSignal.timeout(timeoutMs ?? (provider && providerPolicies[provider].defaultTimeoutMs) ?? 8_000);
    const init: RequestInit = { cache: "no-store", redirect, signal, headers: { "User-Agent": userAgent() } };
    let response = await fetch(url, init);
    if (checkRedirects) {
      let redirectedUrl = url;
      for (let redirects = 0; redirects < 20; redirects++) {
        if (![301, 302, 303, 307, 308].includes(response.status)) break;
        const location = response.headers.get("location");
        if (!location) break;
        redirectedUrl = new URL(location, redirectedUrl);
        await response.body?.cancel();
        const blocked = blockedOrigin(redirectedUrl);
        if (blocked) return blocked;
        response = await fetch(redirectedUrl, init);
      }
    }

    const retrievedAt = Date.now();
    if (response.status === 429) return rateLimitError(response, source, retrievedAt);

    const httpError: SourceError | undefined =
      !response.ok || (requiredStatus !== undefined && response.status !== requiredStatus)
        ? {
          status: "error", kind: "http", detail: `${source} returned HTTP ${response.status}.`, retrievedAt,
          retryAt: parseRetryAfter(response.headers.get("retry-after"), retrievedAt),
        }
        : undefined;
    if (httpError && (!rateLimitCode || mode === "text")) return httpError;

    const body = await (httpError ? response.text().catch(() => "") : response.text());
    if (mode === "text") return { status: "ready", data: body, retrievedAt: Date.now() };

    let data: unknown;
    try {
      data = JSON.parse(body);
    } catch {
      return httpError ?? { status: "error", kind: "parse", detail: `${source} returned unreadable JSON.`, retrievedAt };
    }
    if (rateLimitCode && providerErrorCode(data) === rateLimitCode) {
      return rateLimitError(response, source, retrievedAt);
    }
    return httpError ?? { status: "ready", data, retrievedAt: Date.now() };
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    return {
      status: "error",
      kind: "request",
      detail: timedOut ? `The ${source} request timed out.` : `Could not reach ${source}.`,
      retrievedAt: Date.now(),
    };
  }
}

async function reduceForCache(url: URL, options: FetchSourceOptions): Promise<SourceResult<unknown>> {
  const result = await requestSource(url, options);
  if (result.status === "error") return result;

  let reduced: SourceResult<unknown> = result;
  if (options.select) {
    const selected = options.select(result.data);
    reduced = "status" in selected
      ? { ...selected, retrievedAt: result.retrievedAt }
      : { ...result, data: selected.data };
  }

  if (fitsCacheEntry(reduced, options.maxCachedBytes ?? 1_800_000)) return reduced;
  if (process.env.NODE_ENV === "development") {
    throw new Error(`${options.source} response too large to cache after reduction (${jsonByteLength(reduced)} payload bytes).`);
  }
  return {
    status: "error", kind: "schema", detail: `${options.source} response too large to cache after reduction.`,
    retrievedAt: result.retrievedAt,
  };
}

function sourceBackoff(error: SourceError, provider: Provider, revalidate: number) {
  const deadline = retryAllowedAt(error, revalidate);
  return provider.startsWith("celestrak")
    ? Math.max(deadline, error.retrievedAt + revalidate * 1_000)
    : deadline;
}

const pendingRequests = new Map<string, Promise<SourceResult<unknown>>>();

export function fetchSource<T>(
  url: URL, options: CacheOptions & { select: Select<T>; selectVersion: string },
): Promise<SourceResult<T>>;
export function fetchSource(
  url: URL, options: CacheOptions & { select?: undefined },
): Promise<SourceResult<unknown>>;
export async function fetchSource(url: URL, options: FetchSourceOptions): Promise<SourceResult<unknown>> {
  const blocked = blockedOrigin(url);
  if (blocked) return blocked;

  // Explicit options identify the cache entry, including the version of any closed-over selector.
  const { tag, source, provider, mode = "json", timeoutMs, expectedStatus, rateLimitCode, selectVersion, maxCachedBytes } = options;
  const policy = provider && providerPolicies[provider];
  const revalidate = policy
    ? enforceMinRevalidate(provider, options.revalidate, policy.minRevalidate, process.env.NODE_ENV === "development")
    : options.revalidate;
  const key = JSON.stringify([
    url.href, tag, source, provider, mode, timeoutMs, expectedStatus, rateLimitCode, revalidate, selectVersion, maxCachedBytes,
    process.env.UPSTREAM_ALLOWLIST, userAgent(),
  ]);
  async function load() {
    const pending = pendingRequests.get(key);
    if (pending) return pending;
    const request = reduceForCache(url, options).then((result) => {
      if (result.status !== "error" || !policy || !policy.stopOnError || !provider) return result;
      return { ...result, nextAttemptAt: sourceBackoff(result, provider, revalidate) };
    }).finally(() => pendingRequests.delete(key));
    pendingRequests.set(key, request);
    return request;
  }

  const keyParts = ["fetch-source-v1", key];
  const tags = [tag];
  if (options.revalidateOnRead === false || policy && policy.stopOnError) {
    // Read the same cache entry without triggering revalidation before checking
    // the provider's deadline. That deadline can outlive the ordinary TTL.
    const cached = await unstable_cache(load, keyParts, { revalidate: false, tags })();
    if (options.revalidateOnRead === false) return cached;
    const now = Date.now();
    if (cached.status === "error" && !canRetry(cached.nextAttemptAt, now)) return cached;
    if (now < cached.retrievedAt + revalidate * 1_000) return cached;
  }
  return unstable_cache(load, keyParts, { revalidate, tags })();
}
