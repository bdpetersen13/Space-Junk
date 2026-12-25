import {
  degreesLat, degreesLong, eciToGeodetic, gstime, json2satrec, propagate,
} from "./sgp4";
import type { CompactRow } from "@/lib/sources/celestrak/compact";
import { toOmm } from "./omm";

export type StationPosition = {
  latitude: number;
  longitude: number;
  altitudeKm: number;
  speedKph: number;
};

export function stationPosition(row: CompactRow, date: Date): StationPosition | null {
  return positionAt(json2satrec(toOmm(row)), date);
}

export function predictedGroundTrack(row: CompactRow, startsAt: number): StationPosition[] {
  const satellite = json2satrec(toOmm(row));
  const points: StationPosition[] = [];
  for (let offset = 0; offset <= 90 * 60_000; offset += 30_000) {
    const point = positionAt(satellite, new Date(startsAt + offset));
    if (!point) break;
    points.push(point);
  }
  return points;
}

function positionAt(satellite: ReturnType<typeof json2satrec>, date: Date): StationPosition | null {
  const result = propagate(satellite, date);
  if (!result) return null;
  const geographic = eciToGeodetic(result.position, gstime(date));
  const { x, y, z } = result.velocity;
  const latitude = degreesLat(geographic.latitude);
  const longitude = degreesLong(geographic.longitude);
  const altitudeKm = geographic.height;
  const speedKph = Math.hypot(x, y, z) * 3600;
  return [latitude, longitude, altitudeKm, speedKph].every(Number.isFinite)
    ? { latitude, longitude, altitudeKm, speedKph }
    : null;
}
