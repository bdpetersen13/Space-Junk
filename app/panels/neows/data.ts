import "server-only";
import type { PanelError, PanelResult } from "@/lib/panel-result";
import { fetchJson } from "@/lib/server/fetch-json";

export const neoCacheTag = "neows-feed";

type DateBand = { start: string; end: string };

export type CloseApproach = {
  name: string;
  date: string;
  hazardous: boolean;
  diameterMin: number;
  diameterMax: number;
  missDistance: number;
  velocity: number;
};

const schemaError: PanelError = {
  status: "error",
  kind: "schema",
  detail: "NASA NeoWs returned an unexpected response format.",
};

export function getNeoDateBand(start: string): DateBand {
  const end = new Date(`${start}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 6);
  return { start, end: end.toISOString().slice(0, 10) };
}

function record(value: unknown): Record<string, unknown> | undefined {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
}

function measurement(value: unknown) {
  const normalized = typeof value === "string" && value.trim() ? Number(value) : value;
  return typeof normalized === "number" && Number.isFinite(normalized) && normalized >= 0
    ? normalized
    : undefined;
}

function readApproach(value: unknown, date: string): CloseApproach | undefined {
  const object = record(value);
  if (!object) return;
  const { name, is_potentially_hazardous_asteroid: hazardous, close_approach_data: entries } = object;
  if (typeof name !== "string" || !name.trim() || typeof hazardous !== "boolean" || !Array.isArray(entries)) return;

  const diameter = record(record(object.estimated_diameter)?.kilometers);
  const diameterMin = measurement(diameter?.estimated_diameter_min);
  const diameterMax = measurement(diameter?.estimated_diameter_max);
  const approach = entries.map(record).find((entry) => entry?.close_approach_date === date);
  const missDistance = measurement(record(approach?.miss_distance)?.kilometers);
  const velocity = measurement(record(approach?.relative_velocity)?.kilometers_per_hour);
  if (diameterMin === undefined || diameterMax === undefined || diameterMax < diameterMin ||
      missDistance === undefined || velocity === undefined) return;

  return { name: name.trim(), date, hazardous, diameterMin, diameterMax, missDistance, velocity };
}

export async function getNeoApproaches(band: DateBand): Promise<PanelResult<CloseApproach[]>> {
  const key = process.env.NASA_API_KEY?.trim() || process.env.NASA_API_Key?.trim();
  if (!key) {
    return { status: "error", kind: "request", detail: "NASA NeoWs credentials are missing." };
  }

  const endpoint = process.env.NEOWS_API_URL ?? "https://api.nasa.gov/neo/rest/v1/feed";
  if (!URL.canParse(endpoint)) {
    return { status: "error", kind: "request", detail: "The NASA NeoWs endpoint is invalid." };
  }
  const url = new URL(endpoint);
  url.searchParams.set("start_date", band.start);
  url.searchParams.set("end_date", band.end);
  url.searchParams.set("api_key", key);
  const result = await fetchJson(url, {
    source: "NASA NeoWs",
    tag: neoCacheTag,
    revalidate: 900,
    expectedStatus: 200,
    rateLimitCode: "OVER_RATE_LIMIT",
  });
  if (result.status === "error") return result;

  const feed = record(result.data);
  const groups = record(feed?.near_earth_objects);
  const count = feed?.element_count;
  if (!groups || typeof count !== "number" || !Number.isSafeInteger(count) || count < 0) return schemaError;

  const approaches: CloseApproach[] = [];
  let reportedObjects = 0;
  for (const [date, objects] of Object.entries(groups)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Array.isArray(objects)) return schemaError;
    const day = new Date(date);
    if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date) return schemaError;

    reportedObjects += objects.length;
    if (date < band.start || date > band.end) continue;
    for (const object of objects) {
      const approach = readApproach(object, date);
      if (!approach) return schemaError;
      approaches.push(approach);
    }
  }
  if (reportedObjects !== count) return schemaError;
  if (approaches.length === 0) return { status: "empty" };

  approaches.sort((a, b) => a.date.localeCompare(b.date) || a.missDistance - b.missDistance);
  return { status: "ready", data: approaches };
}
