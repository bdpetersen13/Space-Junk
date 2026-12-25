import { XMLParser } from "fast-xml-parser";
import type { PanelError } from "@/lib/panel-result";

export type DsnSignal = {
  direction: "up" | "down";
  signalType: string | null;
  band: string | null;
  dataRateBps: number | null;
  frequencyHz: number | null;
  powerDbm: number | null;
  spacecraft: string | null;
};

export type DsnTarget = {
  name: string;
  id: string | null;
  uplegRangeKm: number | null;
  downlegRangeKm: number | null;
  rtltSeconds: number | null;
};

export type DsnDish = {
  name: string;
  activity: string;
  azimuthDeg: number | null;
  elevationDeg: number | null;
  windSpeedKmH: number | null;
  signals: DsnSignal[];
  targets: DsnTarget[];
};

export type DsnStation = {
  name: string;
  friendlyName: string;
  timeUtcMs: number;
  timeZoneOffsetMs: number;
  dishes: DsnDish[];
};

export type DsnFeedData = {
  stations: DsnStation[];
  timestampMs: number | null;
};

const orderedParser = new XMLParser({
  preserveOrder: true,
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  parseAttributeValue: false,
  parseTagValue: false,
  processEntities: false,
});

type OrderedNode = Record<string, unknown> & {
  ":@"?: Record<string, unknown>;
};

function isObject(value: unknown): value is OrderedNode {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function getTagName(node: OrderedNode): string | null {
  for (const key of Object.keys(node)) {
    if (key !== ":@") return key;
  }
  return null;
}

function getAttrs(node: OrderedNode): Record<string, string> {
  const raw = node[":@"];
  if (!isObject(raw)) return {};
  const attrs: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string") attrs[key] = value;
  }
  return attrs;
}

function getChildren(node: OrderedNode, tag: string): OrderedNode[] | null {
  const value = node[tag];
  if (!Array.isArray(value)) return null;
  return value.filter(isObject);
}

function parseFiniteNumber(raw: string | undefined): number | null {
  if (raw === undefined || raw.trim() === "") return null;
  const num = Number(raw);
  return Number.isFinite(num) ? num : null;
}

function parsePositiveRange(raw: string | undefined): number | null {
  const num = parseFiniteNumber(raw);
  return num !== null && num > 0 ? num : null;
}

function parseSignal(
  direction: "up" | "down",
  attrs: Record<string, string>,
): DsnSignal | "inactive" | PanelError {
  const active = attrs["@_active"];
  if (active !== "true" && active !== "false") {
    return {
      status: "error",
      kind: "schema",
      detail: "NASA DSN Now returned a signal element without a valid active attribute.",
    };
  }
  if (active !== "true") return "inactive";

  const rawRate = parseFiniteNumber(attrs["@_dataRate"]);
  const rawFreq = parseFiniteNumber(attrs["@_frequency"]);
  const band = attrs["@_band"]?.trim() || null;
  const signalType = attrs["@_signalType"]?.trim() || null;
  const spacecraft = attrs["@_spacecraft"]?.trim() || null;

  return {
    direction,
    signalType,
    band,
    dataRateBps: rawRate !== null && rawRate >= 0 ? rawRate : null,
    frequencyHz: rawFreq !== null && rawFreq > 0 ? rawFreq : null,
    powerDbm: parseFiniteNumber(attrs["@_power"]),
    spacecraft,
  };
}

function parseDish(node: OrderedNode): DsnDish | PanelError {
  const attrs = getAttrs(node);
  const name = attrs["@_name"]?.trim();
  const activity = attrs["@_activity"];
  if (!name || typeof activity !== "string") {
    return {
      status: "error",
      kind: "schema",
      detail: "NASA DSN Now returned a dish element missing required name or activity attributes.",
    };
  }

  const children = getChildren(node, "dish") ?? [];
  const signals: DsnSignal[] = [];
  const targets: DsnTarget[] = [];

  for (const child of children) {
    const tag = getTagName(child);
    const childAttrs = getAttrs(child);
    if (tag === "upSignal" || tag === "downSignal") {
      const parsed = parseSignal(tag === "upSignal" ? "up" : "down", childAttrs);
      if (parsed === "inactive") continue;
      if ("status" in parsed) return parsed;
      signals.push(parsed);
    } else if (tag === "target") {
      const targetName = childAttrs["@_name"]?.trim();
      if (!targetName) {
        return {
          status: "error",
          kind: "schema",
          detail: "NASA DSN Now returned a target element without a name.",
        };
      }
      targets.push({
        name: targetName,
        id: childAttrs["@_id"]?.trim() || null,
        uplegRangeKm: parsePositiveRange(childAttrs["@_uplegRange"]),
        downlegRangeKm: parsePositiveRange(childAttrs["@_downlegRange"]),
        rtltSeconds: parsePositiveRange(childAttrs["@_rtlt"]),
      });
    }
  }

  return {
    name,
    activity: activity.trim(),
    azimuthDeg: parseFiniteNumber(attrs["@_azimuthAngle"]),
    elevationDeg: parseFiniteNumber(attrs["@_elevationAngle"]),
    windSpeedKmH: parseFiniteNumber(attrs["@_windSpeed"]),
    signals,
    targets,
  };
}

export function parseDsnFeed(xml: string): DsnFeedData | PanelError {
  if (typeof xml !== "string" || xml.trim().length === 0) {
    return { status: "error", kind: "parse", detail: "NASA DSN Now returned an empty XML body." };
  }

  let rootNodes: unknown;
  try {
    rootNodes = orderedParser.parse(xml, true);
  } catch {
    return { status: "error", kind: "parse", detail: "NASA DSN Now returned unreadable XML." };
  }

  if (!Array.isArray(rootNodes)) {
    return { status: "error", kind: "schema", detail: "NASA DSN Now returned an unexpected XML document." };
  }

  const dsnNode = rootNodes.find((item): item is OrderedNode => isObject(item) && Array.isArray(item.dsn));
  if (!dsnNode) {
    return { status: "error", kind: "schema", detail: "NASA DSN Now XML did not contain a <dsn> root." };
  }

  const children = getChildren(dsnNode, "dsn") ?? [];
  const stations: DsnStation[] = [];
  let timestampMs: number | null = null;

  for (const child of children) {
    const tag = getTagName(child);
    if (tag === "station") {
      const attrs = getAttrs(child);
      const name = attrs["@_name"]?.trim();
      const friendlyName = attrs["@_friendlyName"]?.trim();
      const timeUtcMs = parseFiniteNumber(attrs["@_timeUTC"]);
      const timeZoneOffsetMs = parseFiniteNumber(attrs["@_timeZoneOffset"]);
      if (!name || !friendlyName || timeUtcMs === null || timeZoneOffsetMs === null) {
        return {
          status: "error",
          kind: "schema",
          detail: "NASA DSN Now returned a station element with missing required attributes.",
        };
      }
      stations.push({
        name,
        friendlyName,
        timeUtcMs,
        timeZoneOffsetMs,
        dishes: [],
      });
    } else if (tag === "dish") {
      const currentStation = stations[stations.length - 1];
      if (!currentStation) {
        return {
          status: "error",
          kind: "schema",
          detail: "NASA DSN Now listed a dish before any station element.",
        };
      }
      const dish = parseDish(child);
      if ("status" in dish) return dish;
      currentStation.dishes.push(dish);
    } else if (tag === "timestamp") {
      const tsChildren = getChildren(child, "timestamp") ?? [];
      const textNode = tsChildren.find((item) => typeof item["#text"] === "string");
      if (textNode && typeof textNode["#text"] === "string") {
        timestampMs = parseFiniteNumber(textNode["#text"]);
      }
      break;
    }
  }

  if (stations.length === 0) {
    return {
      status: "error",
      kind: "schema",
      detail: "NASA DSN Now returned zero station complexes.",
    };
  }

  return { stations, timestampMs };
}
