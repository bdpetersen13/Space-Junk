export type CompassDirection = {
  abbr: string;
  word: string;
};

const COMPASS_16: readonly CompassDirection[] = [
  { abbr: "N", word: "North" },
  { abbr: "NNE", word: "North-northeast" },
  { abbr: "NE", word: "Northeast" },
  { abbr: "ENE", word: "East-northeast" },
  { abbr: "E", word: "East" },
  { abbr: "ESE", word: "East-southeast" },
  { abbr: "SE", word: "Southeast" },
  { abbr: "SSE", word: "South-southeast" },
  { abbr: "S", word: "South" },
  { abbr: "SSW", word: "South-southwest" },
  { abbr: "SW", word: "Southwest" },
  { abbr: "WSW", word: "West-southwest" },
  { abbr: "W", word: "West" },
  { abbr: "WNW", word: "West-northwest" },
  { abbr: "NW", word: "Northwest" },
  { abbr: "NNW", word: "North-northwest" },
];

export function compassFromAzimuth(azimuthDeg: number): CompassDirection {
  const normalized = ((azimuthDeg % 360) + 360) % 360;
  const index = Math.round(normalized / 22.5) % 16;
  return COMPASS_16[index]!;
}

/**
 * Projects horizontal look angles onto a unit azimuthal-equidistant sky dome.
 * Convention (CONTENT.md & CONTRACT §3b):
 * - Zenith (elevation 90°) is at center (0, 0).
 * - Horizon (elevation 0°) is at radius 1.
 * - North (azimuth 0°) is up (y = -r).
 * - East (azimuth 90°) is LEFT (x = -r), matching looking-up sky chart convention.
 * - South (azimuth 180°) is down (y = +r).
 * - West (azimuth 270°) is right (x = +r).
 */
export function lookAnglesToDomePoint(
  azimuthDeg: number,
  elevationDeg: number,
): { x: number; y: number; r: number } {
  const clampedEl = Math.max(0, Math.min(90, elevationDeg));
  const r = (90 - clampedEl) / 90;
  const azRad = (azimuthDeg * Math.PI) / 180;
  const x = -r * Math.sin(azRad);
  const y = -r * Math.cos(azRad);
  return {
    x: Object.is(x, -0) ? 0 : x,
    y: Object.is(y, -0) ? 0 : y,
    r,
  };
}
