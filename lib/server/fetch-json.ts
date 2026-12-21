import "server-only";
import { fetchSource, type FetchSourceOptions } from "./fetch-source";

type FetchJsonOptions = Omit<FetchSourceOptions, "mode" | "select" | "selectVersion">;

export function fetchJson(url: URL, options: FetchJsonOptions) {
  return fetchSource(url, { ...options, mode: "json" });
}
