import "server-only";
import { cache } from "react";
import { fetchJson } from "@/lib/server/fetch-json";
import type { PanelError, PanelResult } from "@/lib/panel-result";
import { getMapEvents, type EonetFeed } from "./events";

export const eonetCacheTag = "eonet-open-events";

const schemaError: PanelError = {
  status: "error",
  kind: "schema",
  detail: "NASA EONET returned an unexpected GeoJSON format.",
};

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function listOf(value: unknown, minimum: number, valid: (entry: unknown) => boolean) {
  return Array.isArray(value) && value.length >= minimum && value.every(valid);
}

function position(value: unknown) {
  return Array.isArray(value) && value.length >= 2 &&
    value.every((coordinate) => typeof coordinate === "number" && Number.isFinite(coordinate)) &&
    Math.abs(value[0]) <= 180 && Math.abs(value[1]) <= 90;
}

function line(value: unknown) {
  return listOf(value, 2, position);
}

function polygon(value: unknown) {
  return listOf(value, 1, (ring) => listOf(ring, 4, position));
}

function geometry(value: unknown): boolean {
  if (!record(value)) return false;
  switch (value.type) {
    case "Point": return position(value.coordinates);
    case "LineString": return line(value.coordinates);
    case "Polygon": return polygon(value.coordinates);
    case "MultiPoint": return listOf(value.coordinates, 1, position);
    case "MultiLineString": return listOf(value.coordinates, 1, line);
    case "MultiPolygon": return listOf(value.coordinates, 1, polygon);
    case "GeometryCollection": return listOf(value.geometries, 0, geometry);
    default: return false;
  }
}

function featureCollection(value: unknown): value is EonetFeed {
  return record(value) && value.type === "FeatureCollection" && listOf(value.features, 0, (feature) =>
    record(feature) && feature.type === "Feature" &&
    (feature.properties === null || record(feature.properties)) &&
    (feature.geometry === null || geometry(feature.geometry)),
  );
}

type EonetResult = PanelError | (
  Exclude<PanelResult<{ feed: EonetFeed; count: number }>, PanelError> & { retrievedAt: number }
);

export const getEonetFeed = cache(async (): Promise<EonetResult> => {
  const endpoint = process.env.EONET_API_URL ?? "https://eonet.gsfc.nasa.gov/api/v3/events/geojson";
  if (!URL.canParse(endpoint)) {
    return { status: "error", kind: "request", detail: "The NASA EONET endpoint is invalid." };
  }
  const url = new URL(endpoint);
  url.searchParams.set("status", "open");
  url.searchParams.set("days", "30");
  url.searchParams.set("limit", "50");
  const result = await fetchJson(url, {
    source: "NASA EONET", revalidate: 300, tag: eonetCacheTag, expectedStatus: 200,
  });
  if (result.status === "error") return result;
  if (!featureCollection(result.data)) return schemaError;

  const count = getMapEvents(result.data).length;
  return count > 0
    ? { status: "ready", data: { feed: result.data, count }, retrievedAt: result.retrievedAt }
    : { status: "empty", retrievedAt: result.retrievedAt };
});
