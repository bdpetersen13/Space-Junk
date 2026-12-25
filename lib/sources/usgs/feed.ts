import type { PanelError } from "@/lib/panel-result";
import { asRecord, eventLink, nonempty } from "../donki/event-fields";

export const quakeProducts = ["4.5_day", "4.5_week", "significant_month"] as const;
export type QuakeProduct = typeof quakeProducts[number];
export type PagerAlert = "green" | "yellow" | "orange" | "red";

export type Quake = {
  id: string;
  title?: string | null;
  longitude: number;
  latitude: number;
  depthKm: number;
  magnitude: number;
  magnitudeType: string | null;
  place: string;
  time: number;
  href: string;
  alert: PagerAlert | null;
  tsunami: boolean;
  felt: number | null;
};

export type QuakeFeed = { quakes: Quake[]; generatedAt: number };

export function isQuakeProduct(value: unknown): value is QuakeProduct {
  return quakeProducts.some((product) => product === value);
}

function schema(detail = "USGS returned an unexpected earthquake feed format."): PanelError {
  return { status: "error", kind: "schema", detail };
}

function numeric(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function timestamp(value: unknown): value is number {
  return numeric(value) && Number.isInteger(value) && value >= 0 && Number.isFinite(new Date(value).getTime());
}

function pagerAlert(value: unknown): PagerAlert | null {
  switch (value) {
    case "green": case "yellow": case "orange": case "red": return value;
    default: return null;
  }
}

function quakeFields(feature: Record<string, unknown>, properties: Record<string, unknown>): Quake | null {
  const geometry = asRecord(feature.geometry);
  if (geometry?.type !== "Point" || !Array.isArray(geometry.coordinates)) return null;
  const [longitude, latitude, depthKm] = geometry.coordinates as unknown[];
  const id = nonempty(feature.id);
  const { mag, time, tsunami, felt } = properties;
  const place = nonempty(properties.place) ? properties.place as string : null;
  const href = eventLink(properties.url);

  if (!id || !place || !href || !numeric(mag) || !timestamp(time) ||
      !numeric(longitude) || Math.abs(longitude) > 180 || !numeric(latitude) || Math.abs(latitude) > 90 ||
      !numeric(depthKm)) return null;

  const title = nonempty(properties.title);
  return {
    ...(title ? { title } : {}),
    id, longitude, latitude, depthKm, magnitude: mag,
    magnitudeType: nonempty(properties.magType),
    place, time, href, alert: pagerAlert(properties.alert), tsunami: tsunami === 1,
    felt: numeric(felt) && Number.isInteger(felt) && felt >= 0 ? felt : null,
  };
}

export function parseQuakes(raw: unknown): QuakeFeed | PanelError {
  const collection = asRecord(raw);
  const metadata = asRecord(collection?.metadata);
  if (collection?.type !== "FeatureCollection" || !Array.isArray(collection.features) ||
      !metadata || !timestamp(metadata.generated)) return schema();
  if (metadata.count !== collection.features.length) {
    return schema("USGS feed count does not match its event records.");
  }

  const quakes: Quake[] = [];
  for (const entry of collection.features as unknown[]) {
    const feature = asRecord(entry);
    const properties = asRecord(feature?.properties);
    if (feature?.type !== "Feature" || !properties || typeof properties.type !== "string") return schema();
    if (properties.type !== "earthquake") continue;
    const quake = quakeFields(feature, properties);
    if (!quake) return schema("USGS returned an earthquake with invalid event data.");
    quakes.push(quake);
  }
  return { quakes: quakes.sort((first, second) => second.time - first.time), generatedAt: metadata.generated };
}
