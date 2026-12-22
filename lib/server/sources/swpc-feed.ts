import "server-only";
import type { PanelError } from "@/lib/panel-result";
import { fetchSource, type SourceResult } from "@/lib/server/fetch-source";

export function swpcUrl(path: string) {
  const base = (process.env.SWPC_BASE_URL || "https://services.swpc.noaa.gov").replace(/\/$/, "");
  return new URL(`${base}/${path.replace(/^\//, "")}`);
}

export async function fetchSwpc<T>(
  path: string,
  tag: string,
  revalidate: number,
  parse: (raw: unknown) => T | null | PanelError,
  { timeoutMs, source = "NOAA SWPC", revalidateOnRead, maxCachedBytes }: {
    timeoutMs?: number; source?: string; revalidateOnRead?: boolean; maxCachedBytes?: number;
  } = {},
): Promise<SourceResult<T>> {
  let url: URL;
  try {
    url = swpcUrl(path);
  } catch {
    return { status: "error", kind: "request", detail: `The ${source} endpoint is invalid.`, retrievedAt: Date.now() } as const;
  }
  return fetchSource<T>(url, {
    provider: "swpc", source, tag, revalidate, timeoutMs, revalidateOnRead, maxCachedBytes, selectVersion: "1",
    select(raw) {
      const parsed = parse(raw);
      if (parsed === null) {
        return { status: "error", kind: "schema", detail: `${source} returned an unexpected response format.` };
      }
      if (typeof parsed === "object" && "status" in parsed && parsed.status === "error") return parsed as PanelError;
      return { ok: true, data: parsed as T };
    },
  });
}
