import { XMLParser } from "fast-xml-parser";
import type { PanelError } from "@/lib/panel-result";

import { gibsLayers } from "./tiles";

export type GibsLayerDates = {
  truecolor?: string;
  night?: string;
  imerg?: string;
  sst?: string;
};

const parser = new XMLParser({ removeNSPrefix: true, parseTagValue: false, processEntities: false });

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function list(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.map(record) : [record(value)];
}

function isoTime(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z)?$/.test(value)) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0, 10) === value.slice(0, 10);
}

export function parseGibsCapabilities(xml: string): { ok: true; data: GibsLayerDates } | PanelError {
  let parsed: unknown;
  try {
    parsed = parser.parse(xml, true);
  } catch {
    return { status: "error", kind: "parse", detail: "NASA GIBS returned unreadable capabilities XML." };
  }

  const layers = list(record(record(record(parsed).Capabilities).Contents).Layer);
  const available = new Map(layers.map((layer) => [layer.Identifier, layer.Dimension]));
  if (!Object.values(gibsLayers).some((layer) => available.has(layer))) {
    return { status: "error", kind: "schema", detail: "NASA GIBS capabilities did not list the Earth imagery layers." };
  }

  const dates: GibsLayerDates = {};
  for (const key of ["truecolor", "night", "imerg", "sst"] as const) {
    const dimension = list(available.get(gibsLayers[key])).find(({ Identifier }) => Identifier === "time");
    if (isoTime(dimension?.Default)) dates[key] = dimension.Default;
  }
  return { ok: true, data: dates };
}

const dayMs = 86_400_000;

export function trueColorAvailable(date: string | undefined, now: number): boolean {
  if (!isoTime(date)) return false;
  const today = Math.floor(now / dayMs);
  const observed = Math.floor(Date.parse(date) / dayMs);
  return observed <= today && today - observed <= 3;
}
