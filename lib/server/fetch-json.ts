import "server-only";
import type { PanelError } from "@/lib/panel-result";

type FetchJsonOptions = {
  source: string;
  revalidate: number;
  tag: string;
};

export async function fetchJson(
  url: URL,
  { source, revalidate, tag }: FetchJsonOptions,
): Promise<{ status: "ready"; data: unknown } | PanelError> {
  let body: string;
  try {
    const response = await fetch(url, {
      cache: "force-cache",
      next: { revalidate, tags: [tag] },
      signal: AbortSignal.timeout(8_000),
    });

    if (response.status === 429) {
      return {
        status: "error",
        kind: "rate_limit",
        detail: `${source} rate limit reached (HTTP 429).`,
      };
    }

    if (!response.ok) {
      return {
        status: "error",
        kind: "http",
        detail: `${source} returned HTTP ${response.status}.`,
      };
    }

    body = await response.text();
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    return {
      status: "error",
      kind: "request",
      detail: timedOut ? `The ${source} request timed out.` : `Could not reach ${source}.`,
    };
  }

  try {
    return { status: "ready", data: JSON.parse(body) as unknown };
  } catch {
    return {
      status: "error",
      kind: "parse",
      detail: `${source} returned unreadable JSON.`,
    };
  }
}
