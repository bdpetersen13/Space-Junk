import type { FeatureCollection, Geometry, LineString, Point, Polygon } from "geojson";

export type EonetFeed = FeatureCollection<Geometry | null, Record<string, unknown> | null>;
export type EventGeometry = Point | Polygon | LineString;

export const categoryMarkers = {
  wildfires: "/assets/eonet-icons/wildfire.png",
  severeStorms: "/assets/eonet-icons/severe-storm.png",
  volcanoes: "/assets/eonet-icons/volcano.png",
  seaLakeIce: "/assets/eonet-icons/iceberg.png",
} as const;

export type MarkerCategory = keyof typeof categoryMarkers | "other";

export type MapEvent = {
  id: string;
  featureIndex: number;
  title: string;
  geometry: EventGeometry;
  category: MarkerCategory;
  categoryTitle: string;
  observedAt?: number;
  description?: string;
  sourceUrl?: string;
};

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function categoryDetails(input: unknown) {
  const categories = Array.isArray(input) ? input as unknown[] : [];
  let firstTitle: string | undefined;
  for (const category of categories) {
    if (!category || typeof category !== "object") continue;
    const title = "title" in category ? text(category.title) : undefined;
    firstTitle ??= title;
    if ("id" in category && typeof category.id === "string" && Object.hasOwn(categoryMarkers, category.id)) {
      return { category: category.id as keyof typeof categoryMarkers, categoryTitle: title ?? firstTitle ?? "Natural event" };
    }
  }
  return { category: "other" as const, categoryTitle: firstTitle ?? "Natural event" };
}

function timestamp(value: unknown): number | undefined {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}[T ]/.test(value)) return;
  const utc = value.replace(" ", "T");
  const time = Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/.test(utc) ? utc : `${utc}Z`);
  return Number.isFinite(time) ? time : undefined;
}

function latestTime(properties: Record<string, unknown>): number | undefined {
  const date = timestamp(properties.date);
  if (date !== undefined || !Array.isArray(properties.geometryDates)) return date;

  let latest: number | undefined;
  for (const value of properties.geometryDates as unknown[]) {
    const time = timestamp(value);
    if (time !== undefined && (latest === undefined || time > latest)) latest = time;
  }
  return latest;
}

function httpUrl(value: unknown): string | undefined {
  if (typeof value !== "string" || !URL.canParse(value)) return;
  const url = new URL(value);
  if ((url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password) {
    return url.href;
  }
}

function sourceUrl(properties: Record<string, unknown>) {
  for (const source of Array.isArray(properties.sources) ? properties.sources as unknown[] : []) {
    const url = source && typeof source === "object" && "url" in source ? httpUrl(source.url) : undefined;
    if (url) return url;
  }
  return httpUrl(properties.link);
}

export function getMapEvents(feed: EonetFeed): MapEvent[] {
  const events = new Map<string, MapEvent>();
  for (const [featureIndex, { geometry, properties }] of feed.features.entries()) {
    if (!geometry || (geometry.type !== "Point" && geometry.type !== "Polygon" && geometry.type !== "LineString") ||
        !properties || properties.closed != null) continue;

    const id = text(properties.id);
    const title = text(properties.title);
    if (!id || !title) continue;

    const observedAt = latestTime(properties);
    const previous = events.get(id);
    if (previous) {
      // EONET emits both a historical track and separately dated positions.
      const track = geometry.type === "LineString";
      const previousTrack = previous.geometry.type === "LineString";
      if (track && !previousTrack) continue;
      if (track === previousTrack && (observedAt ?? -Infinity) <= (previous.observedAt ?? -Infinity)) continue;
    }

    events.set(id, {
      id, featureIndex, title, geometry, observedAt,
      ...categoryDetails(properties.categories),
      description: text(properties.description),
      sourceUrl: sourceUrl(properties),
    });
  }
  return [...events.values()].sort((a, b) => (b.observedAt ?? 0) - (a.observedAt ?? 0));
}
