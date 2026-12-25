import type { PanelError } from "@/lib/panel-result";
import type { AuroraCell, OvationGrid } from "@/lib/sources/swpc/ovation";
import { roundCoordinate } from "./location";

export type OvationRouteResponse =
  | ({ status: "ready"; retrievedAt: string } & OvationGrid)
  | ({ status: "empty"; retrievedAt: string } & OvationGrid)
  | (PanelError & { retrievedAt: string });

export type AuroraGuidanceBand = "low" | "possible" | "good";

export type LocalAuroraEstimate = {
  localIntensity: number;
  localDisplay: string;
  polewardIntensity: number;
  polewardDisplay: string;
  polewardDirection: "north" | "south";
  band: AuroraGuidanceBand;
  guidanceLabel: "Low" | "Possible" | "Good";
  guidanceSentence: string;
};

function normalizeCellLon(lon: number): number {
  let wrapped = ((Math.round(lon) + 180) % 360 + 360) % 360 - 180;
  if (wrapped === -180) wrapped = 180;
  return wrapped;
}

function lonDistanceDegrees(a: number, b: number): number {
  let diff = Math.abs(a - b) % 360;
  if (diff > 180) diff = 360 - diff;
  return diff;
}

export function auroraGuidanceForIntensity(intensity: number): {
  band: AuroraGuidanceBand;
  label: "Low" | "Possible" | "Good";
  sentence: string;
} {
  if (intensity > 30) {
    return {
      band: "good",
      label: "Good",
      sentence:
        "Good (Space Junk guidance, not an official NOAA scale). Forecast intensity is strong; find a dark, clear sky and look toward the pole.",
    };
  }
  if (intensity >= 10) {
    return {
      band: "possible",
      label: "Possible",
      sentence:
        "Possible (Space Junk guidance, not an official NOAA scale). Faint aurora may be visible near the poleward horizon under dark, clear skies.",
    };
  }
  return {
    band: "low",
    label: "Low",
    sentence:
      "Low (Space Junk guidance, not an official NOAA scale). Auroras are most likely when the forecast intensity is high, the sky is dark and clear, and you look toward the pole.",
  };
}

function formatCellIntensity(intensity: number): string {
  return intensity < 3 ? "< 3%" : `${Math.round(intensity)}%`;
}

export function computeGlobalMaxAurora(cells: readonly AuroraCell[]): {
  maxIntensity: number;
  display: string;
} {
  let max = 0;
  for (const [, , intensity] of cells) {
    if (intensity > max) max = intensity;
  }
  return {
    maxIntensity: max,
    display: formatCellIntensity(max),
  };
}

export function lookupLocalAurora(
  cells: readonly AuroraCell[],
  lat: number,
  lon: number,
): LocalAuroraEstimate {
  const roundedLat = roundCoordinate(lat);
  const roundedLon = roundCoordinate(lon);
  const nearestLat = Math.max(-90, Math.min(90, Math.round(roundedLat)));
  const nearestLon = normalizeCellLon(Math.round(roundedLon));

  const polewardDirection: "north" | "south" = roundedLat < 0 ? "south" : "north";
  const minPoleLat = polewardDirection === "north" ? roundedLat : Math.max(-90, roundedLat - 5);
  const maxPoleLat = polewardDirection === "north" ? Math.min(90, roundedLat + 5) : roundedLat;

  let localIntensity = 0;
  let polewardIntensity = 0;

  for (const [cellLon, cellLat, intensity] of cells) {
    const normCellLon = normalizeCellLon(cellLon);
    if (cellLat === nearestLat && normCellLon === nearestLon) {
      if (intensity > localIntensity) localIntensity = intensity;
    }
    if (
      cellLat >= minPoleLat - 0.5 &&
      cellLat <= maxPoleLat + 0.5 &&
      lonDistanceDegrees(cellLon, roundedLon) <= 5
    ) {
      if (intensity > polewardIntensity) polewardIntensity = intensity;
    }
  }

  if (localIntensity > polewardIntensity) {
    polewardIntensity = localIntensity;
  }

  const guidance = auroraGuidanceForIntensity(localIntensity);

  return {
    localIntensity,
    localDisplay: formatCellIntensity(localIntensity),
    polewardIntensity,
    polewardDisplay: formatCellIntensity(polewardIntensity),
    polewardDirection,
    band: guidance.band,
    guidanceLabel: guidance.label,
    guidanceSentence: guidance.sentence,
  };
}
