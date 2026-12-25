import { Body, Equator, GeoVector, Horizon, Observer } from "astronomy-engine";
import type { SatRec } from "satellite.js";
import type { CompactRow } from "@/lib/sources/celestrak/compact";
import type { SetId } from "@/lib/sources/celestrak/sets";
import { toOmm } from "@/lib/sources/orbit/omm";
import {
  degreesToRadians,
  ecfToLookAngles,
  eciToEcf,
  gstime,
  json2satrec,
  propagate,
  radiansToDegrees,
} from "@/lib/sources/orbit/sgp4";
import { compassFromAzimuth, type CompassDirection } from "./overhead";

export const EARTH_SHADOW_RADIUS_KM = 6_371;
export const STALE_EPOCH_MS = 3 * 86_400_000;
export const COARSE_STEP_MS = 30_000;
const SUN_SAMPLE_STEP_MS = 5 * 60_000;

export type SkyPassCategory = "stations" | "visual" | "last-30-days";

export type PassPoint = {
  timeMs: number;
  azimuthDeg: number;
  elevationDeg: number;
};

export type VisiblePass = {
  id: number;
  name: string;
  category: SkyPassCategory;
  visibleStartMs: number;
  visibleEndMs: number;
  durationSeconds: number;
  startAzimuthDeg: number;
  startElevationDeg: number;
  startCompass: CompassDirection;
  peakMs: number;
  peakAzimuthDeg: number;
  peakElevationDeg: number;
  peakCompass: CompassDirection;
  endAzimuthDeg: number;
  endElevationDeg: number;
  endCompass: CompassDirection;
  arc: PassPoint[];
};

export type GroupedPass = VisiblePass & {
  // Objects docked to, or flying right beside, the station making this pass.
  companions: string[];
};

export type OverheadSatellite = {
  id: number;
  name: string;
  category: SkyPassCategory;
  isStation: boolean;
  azimuthDeg: number;
  elevationDeg: number;
  rangeKm: number;
  compass: CompassDirection;
  sunlit: boolean;
};

export function isSatelliteEclipsed(
  satEciKm: { x: number; y: number; z: number },
  sunUnit: { x: number; y: number; z: number },
): boolean {
  const dot = satEciKm.x * sunUnit.x + satEciKm.y * sunUnit.y + satEciKm.z * sunUnit.z;
  if (dot >= 0) return false;
  const px = satEciKm.x - dot * sunUnit.x;
  const py = satEciKm.y - dot * sunUnit.y;
  const pz = satEciKm.z - dot * sunUnit.z;
  const perpSq = px * px + py * py + pz * pz;
  return perpSq < EARTH_SHADOW_RADIUS_KM * EARTH_SHADOW_RADIUS_KM;
}

export function sunUnitVectorAt(date: Date): { x: number; y: number; z: number } {
  const v = GeoVector(Body.Sun, date, true);
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

export function isEpochStale(epochIso: string, nowMs: number): boolean {
  const epochMs = Date.parse(epochIso);
  if (!Number.isFinite(epochMs)) return true;
  return nowMs - epochMs > STALE_EPOCH_MS;
}

export type PreparedSat = {
  id: number;
  name: string;
  category: SkyPassCategory;
  epoch: string;
  satrec: SatRec;
};

export function prepareSatellites(
  rows: readonly CompactRow[],
  category: SkyPassCategory,
  nowMs: number,
  maxObjects?: number,
): { valid: PreparedSat[]; staleExcluded: number } {
  const valid: PreparedSat[] = [];
  let staleExcluded = 0;

  for (const row of rows) {
    if (isEpochStale(row[4], nowMs)) {
      staleExcluded++;
      continue;
    }
    if (maxObjects !== undefined && valid.length >= maxObjects) {
      continue;
    }
    try {
      const satrec = json2satrec(toOmm(row));
      valid.push({
        id: row[0],
        name: row[1],
        category,
        epoch: row[4],
        satrec,
      });
    } catch {
      // Skip unparseable records.
    }
  }
  return { valid, staleExcluded };
}

type SunEnvironmentTable = {
  startMs: number;
  endMs: number;
  sunAltAt: (timeMs: number) => number;
  sunUnitAt: (timeMs: number) => { x: number; y: number; z: number };
};

export function buildSunEnvironmentTable(
  lat: number,
  lon: number,
  startMs: number,
  endMs: number,
): SunEnvironmentTable {
  const observer = new Observer(lat, lon, 0);
  const count = Math.ceil((endMs - startMs) / SUN_SAMPLE_STEP_MS) + 1;
  const alts = new Float64Array(count);
  const sx = new Float64Array(count);
  const sy = new Float64Array(count);
  const sz = new Float64Array(count);

  for (let i = 0; i < count; i++) {
    const t = startMs + i * SUN_SAMPLE_STEP_MS;
    const d = new Date(t);
    const eq = Equator(Body.Sun, d, observer, true, true);
    const hor = Horizon(d, observer, eq.ra, eq.dec, "normal");
    alts[i] = hor.altitude;
    const unit = sunUnitVectorAt(d);
    sx[i] = unit.x;
    sy[i] = unit.y;
    sz[i] = unit.z;
  }

  function interpolateIndex(timeMs: number) {
    const clamped = Math.max(startMs, Math.min(endMs, timeMs));
    const exact = (clamped - startMs) / SUN_SAMPLE_STEP_MS;
    const i0 = Math.min(count - 1, Math.max(0, Math.floor(exact)));
    const i1 = Math.min(count - 1, i0 + 1);
    const frac = exact - i0;
    return { i0, i1, frac };
  }

  return {
    startMs,
    endMs,
    sunAltAt(timeMs: number) {
      const { i0, i1, frac } = interpolateIndex(timeMs);
      return alts[i0]! + (alts[i1]! - alts[i0]!) * frac;
    },
    sunUnitAt(timeMs: number) {
      const { i0, i1, frac } = interpolateIndex(timeMs);
      const x = sx[i0]! + (sx[i1]! - sx[i0]!) * frac;
      const y = sy[i0]! + (sy[i1]! - sy[i0]!) * frac;
      const z = sz[i0]! + (sz[i1]! - sz[i0]!) * frac;
      const len = Math.hypot(x, y, z) || 1;
      return { x: x / len, y: y / len, z: z / len };
    },
  };
}

function evalSatAt(
  satrec: SatRec,
  observerGeo: { latitude: number; longitude: number; height: number },
  timeMs: number,
  gmstOverride?: number,
): {
  azimuthDeg: number;
  elevationDeg: number;
  rangeKm: number;
  eciKm: { x: number; y: number; z: number };
} | null {
  const date = new Date(timeMs);
  const prop = propagate(satrec, date);
  if (!prop?.position) return null;
  const gmst = gmstOverride ?? gstime(date);
  const ecf = eciToEcf(prop.position, gmst);
  const look = ecfToLookAngles(observerGeo, ecf);
  const elevationDeg = radiansToDegrees(look.elevation);
  const azimuthDeg = ((radiansToDegrees(look.azimuth) % 360) + 360) % 360;
  if (!Number.isFinite(elevationDeg) || !Number.isFinite(azimuthDeg)) return null;
  return {
    azimuthDeg,
    elevationDeg,
    rangeKm: look.rangeSat,
    eciKm: prop.position,
  };
}

function bisectBooleanTransition(
  lowMs: number,
  highMs: number,
  predicate: (tMs: number) => boolean,
): number {
  let lo = lowMs;
  let hi = highMs;
  const loVal = predicate(lo);
  while (hi - lo > 1_000) {
    const mid = Math.floor((lo + hi) / 2);
    if (predicate(mid) === loVal) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return loVal ? lo : hi;
}

function refinePeakElevation(
  lowMs: number,
  highMs: number,
  elevationAt: (tMs: number) => number,
): number {
  let lo = lowMs;
  let hi = highMs;
  while (hi - lo > 1_000) {
    const m1 = Math.floor(lo + (hi - lo) / 3);
    const m2 = Math.floor(hi - (hi - lo) / 3);
    if (elevationAt(m1) < elevationAt(m2)) {
      lo = m1;
    } else {
      hi = m2;
    }
  }
  return Math.floor((lo + hi) / 2);
}

export function predictVisiblePassesForSatellite(
  sat: PreparedSat,
  lat: number,
  lon: number,
  startMs: number,
  windowHours: number,
  sunEnv?: SunEnvironmentTable,
  gmstSteps?: Float64Array,
): VisiblePass[] {
  const endMs = startMs + windowHours * 3_600_000;
  const env = sunEnv ?? buildSunEnvironmentTable(lat, lon, startMs, endMs);
  const observerGeo = {
    latitude: degreesToRadians(lat),
    longitude: degreesToRadians(lon),
    height: 0,
  };

  const totalSteps = Math.floor((endMs - startMs) / COARSE_STEP_MS);
  const passes: VisiblePass[] = [];

  let inPass = false;
  let passStartStep = 0;

  for (let step = 0; step <= totalSteps; step++) {
    const tMs = startMs + step * COARSE_STEP_MS;
    const gmst = gmstSteps ? gmstSteps[step] : undefined;
    const state = evalSatAt(sat.satrec, observerGeo, tMs, gmst);
    const above = state !== null && state.elevationDeg > 0;

    if (above && !inPass) {
      inPass = true;
      passStartStep = step;
    } else if ((!above || step === totalSteps) && inPass) {
      const passEndStep = above ? step : step - 1;
      inPass = false;

      const coarseRiseLow = Math.max(startMs, startMs + (passStartStep - 1) * COARSE_STEP_MS);
      const coarseRiseHigh = startMs + passStartStep * COARSE_STEP_MS;
      const riseMs =
        passStartStep === 0
          ? startMs
          : bisectBooleanTransition(coarseRiseLow, coarseRiseHigh, (t) => {
              const s = evalSatAt(sat.satrec, observerGeo, t);
              return s !== null && s.elevationDeg > 0;
            });

      const coarseSetLow = startMs + passEndStep * COARSE_STEP_MS;
      const coarseSetHigh = Math.min(endMs, startMs + (passEndStep + 1) * COARSE_STEP_MS);
      const setMs =
        above && step === totalSteps
          ? endMs
          : bisectBooleanTransition(coarseSetLow, coarseSetHigh, (t) => {
              const s = evalSatAt(sat.satrec, observerGeo, t);
              return s !== null && s.elevationDeg > 0;
            });

      if (setMs <= riseMs) continue;

      const isVisibleAt = (t: number): boolean => {
        if (env.sunAltAt(t) >= -6) return false;
        const s = evalSatAt(sat.satrec, observerGeo, t);
        if (!s || s.elevationDeg <= 0) return false;
        return !isSatelliteEclipsed(s.eciKm, env.sunUnitAt(t));
      };

      // Quick check over 5-second steps inside [riseMs, setMs] to locate visible sub-interval
      const fineStepMs = 5_000;
      let firstVisMs: number | null = null;
      let lastVisMs: number | null = null;
      let bestSampleMs = riseMs;
      let bestSampleEl = -90;

      for (let t = riseMs; t <= setMs; t += fineStepMs) {
        if (isVisibleAt(t)) {
          if (firstVisMs === null) firstVisMs = t;
          lastVisMs = t;
          const s = evalSatAt(sat.satrec, observerGeo, t);
          if (s && s.elevationDeg > bestSampleEl) {
            bestSampleEl = s.elevationDeg;
            bestSampleMs = t;
          }
        }
      }
      if (isVisibleAt(setMs)) {
        if (firstVisMs === null) firstVisMs = setMs;
        lastVisMs = setMs;
      }

      if (firstVisMs === null || lastVisMs === null) continue;

      const visibleStartMs =
        firstVisMs <= riseMs
          ? riseMs
          : bisectBooleanTransition(Math.max(riseMs, firstVisMs - fineStepMs), firstVisMs, isVisibleAt);
      const visibleEndMs =
        lastVisMs >= setMs
          ? setMs
          : bisectBooleanTransition(lastVisMs, Math.min(setMs, lastVisMs + fineStepMs), (t) => !isVisibleAt(t));

      if (visibleEndMs <= visibleStartMs) continue;

      // Refine overall horizon peak & visible peak to 1 s
      const horizonPeakMs = refinePeakElevation(riseMs, setMs, (t) => {
        const s = evalSatAt(sat.satrec, observerGeo, t);
        return s ? s.elevationDeg : -90;
      });
      const visibleAtHorizonPeak = isVisibleAt(horizonPeakMs);
      const visibleDurationMs = visibleEndMs - visibleStartMs;

      if (!visibleAtHorizonPeak && visibleDurationMs < 60_000) continue;

      const visPeakLow = Math.max(visibleStartMs, bestSampleMs - fineStepMs);
      const visPeakHigh = Math.min(visibleEndMs, bestSampleMs + fineStepMs);
      const peakMs = refinePeakElevation(visPeakLow, visPeakHigh, (t) => {
        const s = evalSatAt(sat.satrec, observerGeo, t);
        return s ? s.elevationDeg : -90;
      });

      const startState = evalSatAt(sat.satrec, observerGeo, visibleStartMs);
      const peakState = evalSatAt(sat.satrec, observerGeo, peakMs);
      const endState = evalSatAt(sat.satrec, observerGeo, visibleEndMs);
      if (!startState || !peakState || !endState) continue;

      if (peakState.elevationDeg < 10) continue;

      const arcCount = 9;
      const arc: PassPoint[] = [];
      for (let i = 0; i < arcCount; i++) {
        const t =
          i === arcCount - 1
            ? visibleEndMs
            : Math.round(visibleStartMs + ((visibleEndMs - visibleStartMs) * i) / (arcCount - 1));
        const pt = evalSatAt(sat.satrec, observerGeo, t);
        if (pt) {
          arc.push({
            timeMs: t,
            azimuthDeg: pt.azimuthDeg,
            elevationDeg: Math.max(0, pt.elevationDeg),
          });
        }
      }

      passes.push({
        id: sat.id,
        name: sat.name,
        category: sat.category,
        visibleStartMs,
        visibleEndMs,
        durationSeconds: Math.max(1, Math.round(visibleDurationMs / 1_000)),
        startAzimuthDeg: startState.azimuthDeg,
        startElevationDeg: Math.max(0, startState.elevationDeg),
        startCompass: compassFromAzimuth(startState.azimuthDeg),
        peakMs,
        peakAzimuthDeg: peakState.azimuthDeg,
        peakElevationDeg: peakState.elevationDeg,
        peakCompass: compassFromAzimuth(peakState.azimuthDeg),
        endAzimuthDeg: endState.azimuthDeg,
        endElevationDeg: Math.max(0, endState.elevationDeg),
        endCompass: compassFromAzimuth(endState.azimuthDeg),
        arc,
      });
    }
  }

  return passes;
}

export function predictPassBatch(
  sats: readonly PreparedSat[],
  lat: number,
  lon: number,
  startMs: number,
  windowHours: number,
): VisiblePass[] {
  if (sats.length === 0) return [];
  const endMs = startMs + windowHours * 3_600_000;
  const sunEnv = buildSunEnvironmentTable(lat, lon, startMs, endMs);
  const totalSteps = Math.floor((endMs - startMs) / COARSE_STEP_MS);
  const gmstSteps = new Float64Array(totalSteps + 1);
  for (let step = 0; step <= totalSteps; step++) {
    gmstSteps[step] = gstime(new Date(startMs + step * COARSE_STEP_MS));
  }

  const all: VisiblePass[] = [];
  for (const sat of sats) {
    all.push(
      ...predictVisiblePassesForSatellite(sat, lat, lon, startMs, windowHours, sunEnv, gmstSteps),
    );
  }
  all.sort((a, b) => a.visibleStartMs - b.visibleStartMs || b.peakElevationDeg - a.peakElevationDeg);
  return all;
}

const STATION_IDS = new Set([25544, 48274]);
const COMPANION_TIME_MS = 15_000;
const COMPANION_ANGLE_DEG = 3;

function peakSeparationDeg(a: VisiblePass, b: VisiblePass): number {
  const [elevationA, elevationB, azimuth] = [
    a.peakElevationDeg, b.peakElevationDeg, a.peakAzimuthDeg - b.peakAzimuthDeg,
  ].map(degreesToRadians) as [number, number, number];
  const cosine = Math.sin(elevationA) * Math.sin(elevationB) +
    Math.cos(elevationA) * Math.cos(elevationB) * Math.cos(azimuth);
  return radiansToDegrees(Math.acos(Math.min(1, Math.max(-1, cosine))));
}

/**
 * CelesTrak lists every station module and docked craft as its own object, so
 * one ISS pass arrives many times. Fold the copies into the station's pass:
 * those with the same start, peak, and end, along the same path.
 */
export function groupStationPasses(passes: readonly VisiblePass[]): GroupedPass[] {
  const stations: GroupedPass[] = passes.filter(({ id }) => STATION_IDS.has(id))
    .map((pass) => ({ ...pass, companions: [] }));
  const byPass = new Map(stations.map((pass) => [`${pass.id}-${pass.visibleStartMs}`, pass]));

  return passes.flatMap((pass): GroupedPass[] => {
    const own = byPass.get(`${pass.id}-${pass.visibleStartMs}`);
    if (own) return [own];
    const station = stations.find((candidate) =>
      Math.abs(candidate.visibleStartMs - pass.visibleStartMs) <= COMPANION_TIME_MS &&
      Math.abs(candidate.peakMs - pass.peakMs) <= COMPANION_TIME_MS &&
      Math.abs(candidate.visibleEndMs - pass.visibleEndMs) <= COMPANION_TIME_MS &&
      peakSeparationDeg(candidate, pass) <= COMPANION_ANGLE_DEG);
    if (!station) return [{ ...pass, companions: [] }];
    station.companions.push(pass.name);
    return [];
  });
}

export function computeOverheadSatellites(
  setsByCategory: Partial<Record<SetId, readonly CompactRow[]>>,
  lat: number,
  lon: number,
  atMs: number,
): OverheadSatellite[] {
  const date = new Date(atMs);
  const gmst = gstime(date);
  const sunUnit = sunUnitVectorAt(date);
  const observerGeo = {
    latitude: degreesToRadians(lat),
    longitude: degreesToRadians(lon),
    height: 0,
  };

  const seenIds = new Set<number>();
  const overhead: OverheadSatellite[] = [];
  const orderedCategories: SkyPassCategory[] = ["stations", "visual", "last-30-days"];

  for (const category of orderedCategories) {
    const rows = setsByCategory[category];
    if (!rows) continue;
    for (const row of rows) {
      const id = row[0];
      if (seenIds.has(id)) continue;
      seenIds.add(id);
      if (isEpochStale(row[4], atMs)) continue;

      let satrec: SatRec;
      try {
        satrec = json2satrec(toOmm(row));
      } catch {
        continue;
      }

      const state = evalSatAt(satrec, observerGeo, atMs, gmst);
      if (!state || state.elevationDeg <= 0) continue;

      const isStation = id === 25544 || id === 48274 || row[3] === "station" || category === "stations";
      overhead.push({
        id,
        name: row[1],
        category,
        isStation,
        azimuthDeg: state.azimuthDeg,
        elevationDeg: state.elevationDeg,
        rangeKm: state.rangeKm,
        compass: compassFromAzimuth(state.azimuthDeg),
        sunlit: !isSatelliteEclipsed(state.eciKm, sunUnit),
      });
    }
  }

  overhead.sort((a, b) => Number(b.isStation) - Number(a.isStation) || b.elevationDeg - a.elevationDeg);
  return overhead;
}
