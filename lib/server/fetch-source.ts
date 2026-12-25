import "server-only";
import { unstable_cache } from "next/cache";
import type { PanelError } from "@/lib/panel-result";
import { extractVotableError } from "@/lib/sources/exoplanets/tap";
import { canRetry, enforceMinRevalidate, fitsCacheEntry, jsonByteLength, parseRetryAfter, retryAllowedAt } from "@/lib/sources/http";
import { providerPolicies, type Provider } from "./politeness";

type RequestSourceOptions = {
  source: string;
  provider?: Provider;
  mode?: "json" | "text";
  timeoutMs?: number;
  expectedStatus?: number;
  rateLimitCode?: string;
  httpErrorMessageField?: string;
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

export type SourceError = PanelError & {
  retrievedAt: number;
  retryAt?: number;
  nextAttemptAt?: number;
  httpStatus?: number;
  permanent?: boolean;
};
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

// Cooldown shared by CelesTrak requests handled by this server instance.
const shared = globalThis as typeof globalThis & {
  spaceJunkCelestrakCooldown?: Map<string, { until: number; httpStatus: number }>;
  spaceJunkCelestrakPending?: Map<string, Promise<SourceResult<unknown>>>;
};
const celestrakCooldown = shared.spaceJunkCelestrakCooldown ??= new Map();
const celestrakPending = shared.spaceJunkCelestrakPending ??= new Map();

export function requestSource(url: URL, options: RequestSourceOptions & { mode: "text" }): Promise<SourceResult<string>>;
export function requestSource(url: URL, options: RequestSourceOptions): Promise<SourceResult<unknown>>;
export async function requestSource(
  url: URL,
  { source, provider, mode = "json", timeoutMs, expectedStatus, rateLimitCode, httpErrorMessageField }: RequestSourceOptions,
): Promise<SourceResult<unknown>> {
  const blocked = blockedOrigin(url);
  if (blocked) return blocked;

  const isCelesTrak = provider?.startsWith("celestrak");
  const cooldown = isCelesTrak ? celestrakCooldown.get(url.origin) : undefined;
  if (cooldown && Date.now() < cooldown.until) {
    return {
      status: "error", kind: "http", httpStatus: cooldown.httpStatus, retrievedAt: Date.now(),
      detail: `${source} is paused after CelesTrak returned HTTP ${cooldown.httpStatus}.`,
      retryAt: cooldown.until,
    };
  }

  try {
    // Under test, reject redirects to live providers before sending another request.
    const requiredStatus = expectedStatus ?? (isCelesTrak ? 200 : undefined);
    const followRedirects = requiredStatus === undefined;
    const checkRedirects = process.env.UPSTREAM_ALLOWLIST !== undefined && followRedirects;
    const redirect = checkRedirects || !followRedirects ? "manual" : "follow";
    const signal = AbortSignal.timeout(timeoutMs ?? (provider && providerPolicies[provider].defaultTimeoutMs) ?? 8_000);
    const headers: HeadersInit = { "User-Agent": userAgent() };
    if (isCelesTrak) headers["Accept-Encoding"] = "gzip, br";
    const init: RequestInit = { cache: "no-store", redirect, signal, headers };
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
    if (provider === "ll2") {
      console.info(`[LL2] source="${source}" path="${url.pathname}${url.search}" status=${response.status}`);
    }
    if (isCelesTrak && (response.status === 500 || response.status === 503)) {
      const until = Math.max(retrievedAt + 15 * 60_000, parseRetryAfter(response.headers.get("retry-after"), retrievedAt) ?? 0);
      const previous = celestrakCooldown.get(url.origin);
      if (!previous || until > previous.until) {
        celestrakCooldown.set(url.origin, { until, httpStatus: response.status });
      }
    }
    if (!isCelesTrak && response.status === 429) return rateLimitError(response, source, retrievedAt);

    const httpError: SourceError | undefined =
      !response.ok || (requiredStatus !== undefined && response.status !== requiredStatus)
        ? {
          status: "error", kind: "http", detail: `${source} returned HTTP ${response.status}.`, retrievedAt,
          retryAt: parseRetryAfter(response.headers.get("retry-after"), retrievedAt),
          ...(isCelesTrak && {
            httpStatus: response.status,
            permanent: response.status === 301 || response.status === 404,
          }),
        }
        : undefined;
    if (httpError && response.status === 400 && httpErrorMessageField) {
      const body: unknown = await response.json().catch(() => null);
      const message = body && typeof body === "object"
        ? (body as Record<string, unknown>)[httpErrorMessageField]
        : null;
      return typeof message === "string" && message.trim()
        ? { ...httpError, detail: `${httpError.detail} ${message.trim().slice(0, 300)}` }
        : httpError;
    }
    if (httpError && response.status === 400 && provider === "exoplanets") {
      const errorText = await response.text().catch(() => "");
      const votableError = extractVotableError(errorText);
      return votableError ? { ...votableError, retrievedAt } : httpError;
    }
    if (httpError && (!rateLimitCode || mode === "text")) {
      await response.body?.cancel().catch(() => undefined);
      return httpError;
    }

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
  const { tag, source, provider, mode = "json", timeoutMs, expectedStatus, rateLimitCode, httpErrorMessageField, selectVersion, maxCachedBytes } = options;
  const policy = provider && providerPolicies[provider];
  const revalidate = policy
    ? enforceMinRevalidate(provider, options.revalidate, policy.minRevalidate, process.env.NODE_ENV === "development")
    : options.revalidate;
  const key = JSON.stringify([
    url.href, tag, source, provider, mode, timeoutMs, expectedStatus, rateLimitCode, revalidate, selectVersion, maxCachedBytes,
    process.env.UPSTREAM_ALLOWLIST, userAgent(),
    ...(httpErrorMessageField ? [["httpErrorMessageField", httpErrorMessageField]] : []),
  ]);
  async function load() {
    const requests = provider?.startsWith("celestrak") ? celestrakPending : pendingRequests;
    const pending = requests.get(key);
    if (pending) return pending;
    const request = reduceForCache(url, options).then((result) => {
      if (result.status !== "error" || !policy || !policy.stopOnError || !provider) return result;
      return { ...result, nextAttemptAt: sourceBackoff(result, provider, revalidate) };
    }).finally(() => requests.delete(key));
    requests.set(key, request);
    return request;
  }

  // Next includes the callback's source in unstable_cache keys. Turbopack
  // minifies this helper differently in Route Handlers and Server Components.
  // Both CelesTrak callers must address the same entry for the same options.
  if (provider?.startsWith("celestrak")) {
    load.toString = () => "space-junk-celestrak-loader-v1";
  }
  const keyParts = ["fetch-source-v1", key];
  const tags = [tag];
  if (options.revalidateOnRead === false || policy && policy.stopOnError) {
    // Read the same cache entry without triggering revalidation before checking
    // the provider's deadline. That deadline can outlive the ordinary TTL.
    const cached = await unstable_cache(load, keyParts, { revalidate: false, tags })();
    if (options.revalidateOnRead === false) return cached;
    const now = Date.now();
    if (cached.status === "error" && (cached.permanent || !canRetry(cached.nextAttemptAt, now))) return cached;
    if (now < cached.retrievedAt + revalidate * 1_000) return cached;
  }
  return unstable_cache(load, keyParts, { revalidate, tags })();
}
