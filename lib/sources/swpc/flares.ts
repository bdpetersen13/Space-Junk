import { parseSwpcTime } from "./time";
import { formatFlareClass } from "./xray";

export type SwpcFlare = {
  id: string;
  beginAt: number | null;
  maxAt: number | null;
  endAt: number | null;
  ratioAt: number | null;
  maxClass: string;
  maxFlux: number | null;
};

function timestamp(value: unknown) {
  if (typeof value !== "string" || !value.includes("T")) return null;
  const offset = /(?:Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!offset || parseSwpcTime(value.slice(0, offset.index)) === null) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

function parseFlare(entry: unknown): SwpcFlare | null {
  if (!entry || typeof entry !== "object" || !("max_class" in entry)) return null;
  const maxClass = formatFlareClass(entry.max_class);
  if (!maxClass) return null;
  const beginAt = timestamp("begin_time" in entry ? entry.begin_time : null);
  const maxAt = timestamp("max_time" in entry ? entry.max_time : null);
  const endAt = timestamp("end_time" in entry ? entry.end_time : null);
  const ratioAt = timestamp("max_ratio_time" in entry ? entry.max_ratio_time : null);
  const flux = "max_xrlong" in entry ? entry.max_xrlong : null;
  const maxFlux = typeof flux === "number" && Number.isFinite(flux) && flux > 0 ? flux : null;
  return {
    id: `${maxAt ?? "unknown"}-${beginAt ?? "unknown"}-${maxClass}`,
    beginAt, maxAt, endAt, ratioAt, maxClass, maxFlux,
  };
}

export function parseFlares(raw: unknown): SwpcFlare[] | null {
  if (!Array.isArray(raw)) return null;
  const flares = new Map<string, SwpcFlare>();
  for (const entry of raw as unknown[]) {
    const flare = parseFlare(entry);
    if (!flare) return null;
    flares.set(flare.id, flare);
  }
  return [...flares.values()].sort((left, right) => (right.maxAt ?? right.beginAt ?? 0) - (left.maxAt ?? left.beginAt ?? 0));
}

export function parseFlaresLatest(raw: unknown): SwpcFlare | null {
  return Array.isArray(raw) && raw.length === 1 ? parseFlare(raw[0]) : null;
}
