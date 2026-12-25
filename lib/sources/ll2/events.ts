import type { PanelError } from "@/lib/panel-result";
import type { RawEnumEntry } from "./enums";
import { extractPaginatedResults, parseEnumEntry, parseVideoLinks, type LaunchVideoLink } from "./launches";

export type EventInfoLink = {
  url: string;
  title: string | null;
  priority: number;
};

export type SpaceflightEvent = {
  id: string;
  name: string;
  type: string;
  date: string;
  dateMs: number;
  datePrecision: RawEnumEntry | null;
  location: string | null;
  description: string | null;
  webcastLive: boolean;
  infoUrls: EventInfoLink[];
  vidUrls: LaunchVideoLink[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function cleanString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function parseInfoLinks(value: unknown): EventInfoLink[] {
  if (!Array.isArray(value)) return [];
  const links: EventInfoLink[] = [];
  for (const entry of value) {
    if (!isRecord(entry)) continue;
    const url = cleanString(entry.url);
    if (!url || !/^https?:\/\//i.test(url)) continue;
    links.push({
      url,
      title: cleanString(entry.title),
      priority: typeof entry.priority === "number" && Number.isFinite(entry.priority) ? entry.priority : 999,
    });
  }
  return links.sort((a, b) => a.priority - b.priority);
}

export function parseSpaceflightEvents(
  raw: unknown,
  sourceLabel = "Launch Library 2",
): SpaceflightEvent[] | PanelError {
  const results = extractPaginatedResults(raw, sourceLabel);
  if (!Array.isArray(results)) return results;

  const events: SpaceflightEvent[] = [];
  for (const entry of results) {
    if (!isRecord(entry)) {
      return { status: "error", kind: "schema", detail: `${sourceLabel} returned an invalid event record.` };
    }
    const rawId = entry.id;
    const id = typeof rawId === "number" && Number.isFinite(rawId) ? String(rawId) : cleanString(rawId);
    const name = cleanString(entry.name);
    const date = cleanString(entry.date);
    const dateMs = date ? Date.parse(date) : Number.NaN;
    const type = isRecord(entry.type) ? cleanString(entry.type.name) : null;
    if (!id || !name || !date || !Number.isFinite(dateMs) || !type) {
      return {
        status: "error",
        kind: "schema",
        detail: `${sourceLabel} returned an event record with missing required fields.`,
      };
    }

    let datePrecision: RawEnumEntry | null = null;
    if (entry.date_precision !== null && entry.date_precision !== undefined) {
      datePrecision = parseEnumEntry(entry.date_precision);
      if (!datePrecision) {
        return {
          status: "error",
          kind: "schema",
          detail: `${sourceLabel} returned an event record with an invalid date precision.`,
        };
      }
    }

    events.push({
      id,
      name,
      type,
      date,
      dateMs,
      datePrecision,
      location: cleanString(entry.location),
      description: cleanString(entry.description),
      webcastLive: Boolean(entry.webcast_live),
      infoUrls: parseInfoLinks(entry.info_urls),
      vidUrls: parseVideoLinks(entry.vid_urls),
    });
  }
  return events;
}
