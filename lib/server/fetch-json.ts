import "server-only";
import { unstable_cache } from "next/cache";
import type { PanelError } from "@/lib/panel-result";

type FetchJsonOptions = {
  source: string;
  revalidate: number;
  tag: string;
  expectedStatus?: number;
  rateLimitCode?: string;
};

type JsonResult = { status: "ready"; data: unknown; retrievedAt: number } | PanelError;

function rateLimitError(response: Response, source: string, receivedAt: number): PanelError {
  const header = response.headers.get("retry-after")?.trim();
  let retryAt: number | undefined;
  if (header) {
    if (/^\d+$/.test(header)) {
      const time = receivedAt + Number(header) * 1_000;
      if (time <= 8.64e15) retryAt = time;
    } else {
      const date = new Date(header);
      if (date.toUTCString() === header && date.getTime() >= receivedAt) retryAt = date.getTime();
    }
  }
  return {
    status: "error",
    kind: "rate_limit",
    detail: response.status === 429 ? `${source} rate limit reached (HTTP 429).` : `${source} rate limit reached.`,
    retryAt,
  };
}

function providerErrorCode(body: unknown) {
  if (!body || typeof body !== "object" || !("error" in body)) return;
  const error = body.error;
  if (error && typeof error === "object" && "code" in error) return error.code;
}

async function requestJson(
  url: string,
  source: string,
  expectedStatus?: number,
  rateLimitCode?: string,
): Promise<JsonResult> {
  try {
    const response = await fetch(url, {
      cache: "no-store",
      redirect: expectedStatus === undefined ? "follow" : "manual",
      signal: AbortSignal.timeout(8_000),
    });

    const receivedAt = Date.now();
    if (response.status === 429) return rateLimitError(response, source, receivedAt);

    const httpError: PanelError | undefined =
      !response.ok || (expectedStatus !== undefined && response.status !== expectedStatus)
        ? { status: "error", kind: "http", detail: `${source} returned HTTP ${response.status}.` }
        : undefined;
    if (httpError && !rateLimitCode) return httpError;

    const body = await (httpError ? response.text().catch(() => "") : response.text());
    let data: unknown;
    try {
      data = JSON.parse(body);
    } catch {
      return httpError ?? { status: "error", kind: "parse", detail: `${source} returned unreadable JSON.` };
    }
    if (rateLimitCode && providerErrorCode(data) === rateLimitCode) {
      return rateLimitError(response, source, receivedAt);
    }
    return httpError ?? { status: "ready", data, retrievedAt: Date.now() };
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    return {
      status: "error",
      kind: "request",
      detail: timedOut ? `The ${source} request timed out.` : `Could not reach ${source}.`,
    };
  }
}

const pendingRequests = new Map<string, Promise<JsonResult>>();

function requestJsonOnce(url: string, source: string, expectedStatus?: number, rateLimitCode?: string) {
  const key = JSON.stringify([url, source, expectedStatus, rateLimitCode]);
  const pending = pendingRequests.get(key);
  if (pending) return pending;

  const request = requestJson(url, source, expectedStatus, rateLimitCode).finally(() => pendingRequests.delete(key));
  pendingRequests.set(key, request);
  return request;
}

export function fetchJson(url: URL, { source, revalidate, tag, expectedStatus, rateLimitCode }: FetchJsonOptions) {
  // Next's fetch cache only stores HTTP 200 responses. Cache the typed outcome
  // by URL so failures share the same lifetime and Retry tag as successful data.
  return unstable_cache(requestJsonOnce, [tag, "retrieved-at"], { revalidate, tags: [tag] })(
    url.href, source, expectedStatus, rateLimitCode,
  );
}
