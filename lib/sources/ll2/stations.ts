import type { PanelError } from "@/lib/panel-result";
import { extractPaginatedResults } from "./launches";

export type ActiveStation = {
  name: string;
  shortName: string;
  status: string;
  onboardCrew: number;
  expeditions: string[];
  dockedVehicles: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function cleanString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

export function shortenStationName(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes("international space station") || lower === "iss") return "ISS";
  if (lower.includes("tiangong")) return "Tiangong";
  return name;
}

export function parseStations(raw: unknown, sourceLabel = "Launch Library 2"): ActiveStation[] | PanelError {
  const results = extractPaginatedResults(raw, sourceLabel);
  if (!Array.isArray(results)) return results;

  const stations: ActiveStation[] = [];
  for (const entry of results) {
    if (!isRecord(entry)) {
      return { status: "error", kind: "schema", detail: `${sourceLabel} returned an invalid station record.` };
    }
    const name = cleanString(entry.name);
    const status = isRecord(entry.status) ? cleanString(entry.status.name) : null;
    const onboardCrew = entry.onboard_crew;
    const dockedVehicles = entry.docked_vehicles;
    if (
      !name ||
      !status ||
      typeof onboardCrew !== "number" ||
      !Number.isInteger(onboardCrew) ||
      onboardCrew < 0 ||
      typeof dockedVehicles !== "number" ||
      !Number.isInteger(dockedVehicles) ||
      dockedVehicles < 0
    ) {
      return {
        status: "error",
        kind: "schema",
        detail: `${sourceLabel} returned a station record with missing crew or vehicle counts.`,
      };
    }

    const expeditions: string[] = [];
    if (Array.isArray(entry.active_expeditions)) {
      for (const exp of entry.active_expeditions) {
        if (isRecord(exp)) {
          const expName = cleanString(exp.name);
          if (expName) expeditions.push(expName);
        }
      }
    }

    stations.push({
      name,
      shortName: shortenStationName(name),
      status,
      onboardCrew,
      expeditions,
      dockedVehicles,
    });
  }
  return stations;
}

const smallNumberWords = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

export function totalOnboardCrew(stations: readonly ActiveStation[]): number {
  return stations.reduce((sum, station) => sum + station.onboardCrew, 0);
}

export function formatCrewHeadline(stations: readonly ActiveStation[]): string {
  const total = totalOnboardCrew(stations);
  const peopleWord = total === 1 ? "person" : "people";
  if (stations.length === 1) {
    return `${total} ${peopleWord} aboard ${stations[0].name}`;
  }
  const stationCount = stations.length < smallNumberWords.length
    ? smallNumberWords[stations.length]
    : String(stations.length);
  return `${total} ${peopleWord} aboard ${stationCount} stations`;
}

export function formatStationBreakdown(stations: readonly ActiveStation[]): string {
  return stations.map((station) => `${station.shortName} ${station.onboardCrew}`).join(" · ");
}
