import type { PanelError } from "@/lib/panel-result";

export const AU_TO_KM = 149_597_870.7;
export const LIGHT_SECONDS_PER_AU = 499.004784;
export const ONE_LIGHT_DAY_AU = 173.145;

export type FleetSpacecraftSpec = {
  id: string;
  name: string;
  shortName: string;
  matchName: string;
};

export const HORIZONS_FLEET: readonly FleetSpacecraftSpec[] = [
  { id: "-31", name: "Voyager 1", shortName: "Voyager 1", matchName: "Voyager 1" },
  { id: "-32", name: "Voyager 2", shortName: "Voyager 2", matchName: "Voyager 2" },
  { id: "-98", name: "New Horizons", shortName: "New Horizons", matchName: "New Horizons" },
  { id: "-49", name: "Lucy", shortName: "Lucy", matchName: "Lucy" },
  { id: "-61", name: "Juno", shortName: "Juno", matchName: "Juno" },
  { id: "-96", name: "Parker Solar Probe", shortName: "Parker Solar Probe", matchName: "Parker Solar Probe" },
  { id: "-255", name: "Psyche", shortName: "Psyche", matchName: "Psyche" },
  { id: "-144", name: "Solar Orbiter", shortName: "Solar Orbiter", matchName: "Solar Orbiter" },
  { id: "-159", name: "Europa Clipper", shortName: "Europa Clipper", matchName: "Europa Clipper" },
  { id: "-170", name: "James Webb Space Telescope", shortName: "JWST", matchName: "James Webb" },
];

export type SpacecraftDistance = {
  utDate: string;
  deltaAu: number;
  distanceKm: number;
  lightTimeSeconds: number;
  deldotKmPerSec: number;
  trend: "receding" | "approaching" | "steady";
  beyondOneLightDay: boolean;
};

export function formatLightTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "—";
  if (seconds < 59.95) {
    return `${seconds.toFixed(1)} s`;
  }
  if (seconds < 3599.5) {
    const roundedSec = Math.round(seconds);
    const mins = Math.floor(roundedSec / 60);
    const remSec = roundedSec % 60;
    return `${mins} min ${remSec} s`;
  }
  const roundedMin = Math.round(seconds / 60);
  const hours = Math.floor(roundedMin / 60);
  const remMin = roundedMin % 60;
  return `${hours} h ${remMin} min`;
}

export function formatDistanceAu(au: number): string {
  if (au >= 1) return `${au.toFixed(2)} au`;
  return `${Number(au.toPrecision(3))} au`;
}

export function formatDistanceKm(km: number): string {
  if (km >= 1_000_000_000) return `${(km / 1_000_000_000).toFixed(2)} B km`;
  if (km >= 1_000_000) return `${(km / 1_000_000).toFixed(2)} M km`;
  return `${Math.round(km).toLocaleString("en-US")} km`;
}

export function formatTrendText(trend: SpacecraftDistance["trend"], deldotKmPerSec: number): string {
  if (trend === "steady") return "—";
  return `${trend} ${Math.abs(deldotKmPerSec).toFixed(1)}\u00a0km/s`;
}

function extractHorizonsErrorExcerpt(resultText: string): string {
  const lines = resultText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !/^\*+$/.test(line));
  const errorLine = lines.find((line) =>
    /no ephemeris|cannot|error|ambiguous|unknown target/i.test(line),
  ) ?? lines[0];
  return errorLine ? errorLine.slice(0, 180) : "Unexpected Horizons output.";
}

export function parseHorizonsObserver(
  raw: unknown,
  expectedMatchName: string,
): SpacecraftDistance | PanelError {
  if (!raw || typeof raw !== "object" || typeof (raw as { result?: unknown }).result !== "string") {
    return {
      status: "error",
      kind: "schema",
      detail: "JPL Horizons returned a response without ephemeris text.",
    };
  }

  const text = (raw as { result: string }).result;
  const soeIndex = text.indexOf("$$SOE");
  const eoeIndex = text.indexOf("$$EOE");
  if (soeIndex === -1 || eoeIndex === -1 || eoeIndex <= soeIndex) {
    return {
      status: "error",
      kind: "schema",
      detail: `JPL Horizons returned no ephemeris table: ${extractHorizonsErrorExcerpt(text)}`,
    };
  }

  const headerSection = text.slice(0, soeIndex);
  const targetMatch = headerSection.match(/Target body name:\s*(.+)/i);
  if (!targetMatch || !targetMatch[1].toLowerCase().includes(expectedMatchName.toLowerCase())) {
    return {
      status: "error",
      kind: "schema",
      detail: `JPL Horizons target mismatch (expected ${expectedMatchName}).`,
    };
  }

  const hasColumns = headerSection
    .split(/\r?\n/)
    .some((line) => /\bdelta\b/i.test(line) && /\bdeldot\b/i.test(line));
  if (!hasColumns) {
    return {
      status: "error",
      kind: "schema",
      detail: "JPL Horizons output was missing delta and deldot columns.",
    };
  }

  const dataSection = text.slice(soeIndex + "$$SOE".length, eoeIndex);
  const firstRow = dataSection
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length > 0);
  if (!firstRow) {
    return {
      status: "error",
      kind: "schema",
      detail: "JPL Horizons returned an empty ephemeris block.",
    };
  }

  const rowMatch = firstRow.match(/^(\S+\s+\S+)\s+([+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\s+([+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/);
  if (!rowMatch) {
    return {
      status: "error",
      kind: "schema",
      detail: "JPL Horizons returned an unparseable ephemeris row.",
    };
  }

  const utDate = rowMatch[1];
  const deltaAu = Number(rowMatch[2]);
  const deldotKmPerSec = Number(rowMatch[3]);
  if (!Number.isFinite(deltaAu) || deltaAu <= 0 || !Number.isFinite(deldotKmPerSec)) {
    return {
      status: "error",
      kind: "schema",
      detail: "JPL Horizons returned non-finite range values.",
    };
  }

  const distanceKm = deltaAu * AU_TO_KM;
  const lightTimeSeconds = deltaAu * LIGHT_SECONDS_PER_AU;
  const trend: SpacecraftDistance["trend"] = Math.abs(deldotKmPerSec) < 0.05
    ? "steady"
    : deldotKmPerSec > 0
      ? "receding"
      : "approaching";

  return {
    utDate,
    deltaAu,
    distanceKm,
    lightTimeSeconds,
    deldotKmPerSec,
    trend,
    beyondOneLightDay: deltaAu >= ONE_LIGHT_DAY_AU,
  };
}
