import type { PanelError } from "@/lib/panel-result";
import { extractPaginatedResults, parseImage, type LaunchImage } from "./launches";

export type AstronautInSpace = {
  id: string;
  name: string;
  agency: string;
  thumbnail: LaunchImage | null;
};

export type AgencyCrewGroup = {
  agency: string;
  members: AstronautInSpace[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function cleanString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

export function parseAstronautsInSpace(
  raw: unknown,
  sourceLabel = "Launch Library 2",
): AstronautInSpace[] | PanelError {
  const results = extractPaginatedResults(raw, sourceLabel);
  if (!Array.isArray(results)) return results;

  const humans: AstronautInSpace[] = [];
  for (const entry of results) {
    if (!isRecord(entry)) {
      return { status: "error", kind: "schema", detail: `${sourceLabel} returned an invalid astronaut record.` };
    }
    const rawId = entry.id;
    const id = typeof rawId === "number" && Number.isFinite(rawId) ? String(rawId) : cleanString(rawId);
    const name = cleanString(entry.name);
    const typeName = isRecord(entry.type) ? cleanString(entry.type.name) : null;
    const statusName = isRecord(entry.status) ? cleanString(entry.status.name) : null;
    if (!id || !name || !typeName || !statusName) {
      return {
        status: "error",
        kind: "schema",
        detail: `${sourceLabel} returned an astronaut record with missing required fields.`,
      };
    }

    if (typeName.toLowerCase() === "non-human") continue;
    if (statusName.toLowerCase() === "deceased" || cleanString(entry.date_of_death) !== null) continue;

    const agencyObj = isRecord(entry.agency) ? entry.agency : null;
    const agency = (agencyObj && (cleanString(agencyObj.abbrev) ?? cleanString(agencyObj.name))) ?? "Independent";
    humans.push({
      id,
      name,
      agency,
      thumbnail: parseImage(entry.image),
    });
  }
  return humans;
}

export function groupAstronautsByAgency(astronauts: readonly AstronautInSpace[]): AgencyCrewGroup[] {
  const groups = new Map<string, AstronautInSpace[]>();
  for (const astronaut of astronauts) {
    const existing = groups.get(astronaut.agency);
    if (existing) existing.push(astronaut);
    else groups.set(astronaut.agency, [astronaut]);
  }
  return Array.from(groups, ([agency, members]) => ({ agency, members }));
}

export function formatAstronautNamesHeading(listedCount: number, stationCrewTotal: number | null): string {
  if (stationCrewTotal !== null && listedCount !== stationCrewTotal) {
    return `Names (${listedCount} of ${stationCrewTotal} listed by Launch Library 2)`;
  }
  return `Names (${listedCount} listed by Launch Library 2)`;
}
