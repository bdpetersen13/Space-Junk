import { XMLParser } from "fast-xml-parser";
import type { PanelError } from "@/lib/panel-result";

export type DsnDishMeta = {
  friendlyName: string;
  type: string | null;
  typeLabel: string | null;
};

export type DsnSiteMeta = {
  friendlyName: string;
  region: string;
  latitude: number;
  longitude: number;
};

export type DsnConfigData = {
  sites: Record<string, { friendlyName: string; latitude?: number; longitude?: number }>;
  dishes: Record<string, DsnDishMeta>;
  spacecraftNames: Record<string, string>;
};

/**
 * NASA JPL Deep Space Network complex coordinates.
 * Source: DSN Telecommunications Link Design Handbook (JPL 810-005, Module 301).
 */
export const DSN_COMPLEX_SITES: Record<string, DsnSiteMeta> = {
  gdscc: {
    friendlyName: "Goldstone",
    region: "California, USA",
    latitude: 35.4267,
    longitude: -116.89,
  },
  mdscc: {
    friendlyName: "Madrid",
    region: "Madrid, Spain",
    latitude: 40.4314,
    longitude: -4.2481,
  },
  cdscc: {
    friendlyName: "Canberra",
    region: "Canberra, Australia",
    latitude: -35.4014,
    longitude: 148.9817,
  },
};

export function formatDishType(rawType: string | null | undefined): string | null {
  const normalized = rawType?.trim().toUpperCase();
  if (!normalized) return null;
  switch (normalized) {
    case "70M":
      return "70 m";
    case "34M":
      return "34 m";
    case "34MHEF":
      return "34 m (high efficiency)";
    case "34MBWG":
      return "34 m (beam waveguide)";
    default:
      return rawType!.trim();
  }
}

const configParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  parseAttributeValue: false,
  parseTagValue: false,
  processEntities: false,
});

function asArray(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object");
  }
  if (value && typeof value === "object") {
    return [value as Record<string, unknown>];
  }
  return [];
}

function cleanStr(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

export function parseDsnConfig(xml: string): DsnConfigData | PanelError {
  if (typeof xml !== "string" || xml.trim().length === 0) {
    return { status: "error", kind: "parse", detail: "NASA DSN config returned an empty XML body." };
  }

  let parsed: unknown;
  try {
    parsed = configParser.parse(xml, true);
  } catch {
    return { status: "error", kind: "parse", detail: "NASA DSN config returned unreadable XML." };
  }

  if (!parsed || typeof parsed !== "object" || !("config" in parsed)) {
    return { status: "error", kind: "schema", detail: "NASA DSN config XML did not contain a <config> root." };
  }

  const configRoot = (parsed as { config: unknown }).config;
  if (!configRoot || typeof configRoot !== "object") {
    return { status: "error", kind: "schema", detail: "NASA DSN config root was empty." };
  }

  const rootObj = configRoot as Record<string, unknown>;
  const sitesContainer = rootObj.sites && typeof rootObj.sites === "object"
    ? (rootObj.sites as Record<string, unknown>).site
    : rootObj.site;
  const siteNodes = asArray(sitesContainer);
  if (siteNodes.length === 0) {
    return { status: "error", kind: "schema", detail: "NASA DSN config listed no station sites." };
  }

  const sites: DsnConfigData["sites"] = {};
  const dishes: DsnConfigData["dishes"] = {};

  for (const siteNode of siteNodes) {
    const code = cleanStr(siteNode["@_name"])?.toLowerCase();
    const friendlyName = cleanStr(siteNode["@_friendlyName"]);
    if (!code || !friendlyName) continue;

    const lat = Number(siteNode["@_latitude"]);
    const lon = Number(siteNode["@_longitude"]);
    sites[code] = {
      friendlyName,
      ...(Number.isFinite(lat) ? { latitude: lat } : {}),
      ...(Number.isFinite(lon) ? { longitude: lon } : {}),
    };

    for (const dishNode of asArray(siteNode.dish)) {
      const dishCode = cleanStr(dishNode["@_name"])?.toUpperCase();
      if (!dishCode) continue;
      const dishFriendly = cleanStr(dishNode["@_friendlyName"]) ?? dishCode;
      const rawType = cleanStr(dishNode["@_type"]);
      dishes[dishCode] = {
        friendlyName: dishFriendly,
        type: rawType,
        typeLabel: formatDishType(rawType),
      };
    }
  }

  const spacecraftContainer = rootObj.spacecraftMap && typeof rootObj.spacecraftMap === "object"
    ? (rootObj.spacecraftMap as Record<string, unknown>).spacecraft
    : rootObj.spacecraft;
  const spacecraftNames: Record<string, string> = {};
  for (const scNode of asArray(spacecraftContainer)) {
    const code = cleanStr(scNode["@_name"])?.toLowerCase();
    const friendlyName = cleanStr(scNode["@_friendlyName"]);
    if (code && friendlyName) {
      spacecraftNames[code] = friendlyName;
    }
  }

  return { sites, dishes, spacecraftNames };
}
