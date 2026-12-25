import type { PanelError } from "@/lib/panel-result";
import { asRecord, dateTime, eventLink, nonempty } from "../donki/event-fields";

export const disasterTypes = {
  EQ: "Earthquake", TC: "Tropical cyclone", FL: "Flood", VO: "Volcanic activity",
  DR: "Drought", WF: "Wildfire",
} as const;
export type DisasterType = keyof typeof disasterTypes;
export type Disaster = {
  id: string;
  type: DisasterType;
  name: string;
  alert: "Orange" | "Red";
  longitude: number;
  latitude: number;
  severity: string | null;
  startedAt: number;
  endedAt: number | null;
  updatedAt: number | null;
  href: string;
};

const schemaError: PanelError = {
  status: "error", kind: "schema", detail: "GDACS returned an unexpected disaster alert format.",
};

function gdacsDate(value: unknown) {
  if (typeof value !== "string") return null;
  const timestamp = value.replace(" ", "T");
  return dateTime(/(?:Z|[+-]\d{2}:\d{2})$/.test(timestamp) ? timestamp : `${timestamp}Z`);
}

function identifier(value: unknown) {
  if (typeof value === "number" && Number.isSafeInteger(value) && value > 0) return String(value);
  return typeof value === "string" && /^\d+$/.test(value) ? value : null;
}

function coordinate(value: unknown, limit: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= limit;
}

export function parseGdacs(raw: unknown): Disaster[] | PanelError {
  const collection = asRecord(raw);
  if (collection?.type !== "FeatureCollection" || !Array.isArray(collection.features)) return schemaError;

  const events = new Map<string, Disaster>();
  for (const value of collection.features as unknown[]) {
    const feature = asRecord(value);
    const properties = asRecord(feature?.properties);
    if (feature?.type !== "Feature" || !properties) return schemaError;

    const { alertlevel: alert, eventtype, iscurrent } = properties;
    if (iscurrent !== "true" || (alert !== "Orange" && alert !== "Red")) continue;
    if (typeof eventtype !== "string" || !Object.hasOwn(disasterTypes, eventtype)) return schemaError;
    const type = eventtype as DisasterType;
    const geometry = asRecord(feature.geometry);
    if (geometry?.type !== "Point" || !Array.isArray(geometry.coordinates)) return schemaError;

    const [longitude, latitude] = geometry.coordinates as unknown[];
    const number = identifier(properties.eventid);
    const name = nonempty(properties.name) ?? nonempty(properties.eventname);
    const startedAt = gdacsDate(properties.fromdate);
    const endedAt = gdacsDate(properties.todate);
    const updatedAt = gdacsDate(properties.datemodified);
    if (!number || !name || startedAt === null || !coordinate(longitude, 180) || !coordinate(latitude, 90)) {
      return schemaError;
    }
    const severity = asRecord(properties.severitydata)?.severitytext;
    const id = `${type}-${number}`;
    const href = eventLink(asRecord(properties.url)?.report) ??
      `https://www.gdacs.org/report.aspx?eventid=${number}&eventtype=${type}`;
    const previous = events.get(id);
    if (!previous || (updatedAt ?? endedAt ?? startedAt) > (previous.updatedAt ?? previous.endedAt ?? previous.startedAt)) {
      events.set(id, {
        id, type, name, alert, longitude, latitude, startedAt, endedAt, updatedAt, href,
        severity: typeof severity === "string" && severity.trim() ? severity : null,
      });
    }
  }
  return [...events.values()].sort((first, second) =>
    Number(second.alert === "Red") - Number(first.alert === "Red") || second.startedAt - first.startedAt);
}
