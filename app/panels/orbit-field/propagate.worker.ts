import { degreesLat, degreesLong, eciToGeodetic, gstime, json2satrec, propagate } from "@/lib/sources/orbit/sgp4";
import type { SatRec } from "satellite.js";
import type { SetId } from "@/lib/sources/celestrak/sets";
import { toOmm } from "@/lib/sources/orbit/omm";
import type { OrbitPosition, PropagationCommand, PropagationResult, SetFrame } from "./propagation-types";

const catalog = new Map<SetId, { id: number; record: SatRec | null }[]>();
const worker = self as unknown as {
  onmessage: (event: MessageEvent<PropagationCommand>) => void;
  postMessage: (data: PropagationResult, transfer?: ArrayBuffer[]) => void;
};

function position(record: SatRec, time: Date, sidereal: number): OrbitPosition | null {
  const reading = propagate(record, time);
  if (!reading?.position || !reading.velocity) return null;
  const { latitude, longitude, height } = eciToGeodetic(reading.position, sidereal);
  const { x, y, z } = reading.velocity;
  const speed = Math.hypot(x, y, z) * 3600;
  if (!Number.isFinite(height) || !Number.isFinite(speed) || height < 0 ||
    !Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  return { lat: degreesLat(latitude), lng: degreesLong(longitude), altitude: height, speed };
}

function computeFrame(set: SetId, time: Date, sidereal: number, buffers: ArrayBuffer[]): SetFrame {
  const rows = catalog.get(set) ?? [];
  const lat = new Float32Array(rows.length);
  const lng = new Float32Array(rows.length);
  const altKm = new Float32Array(rows.length);
  const speed = new Float32Array(rows.length);
  const ids = new Int32Array(rows.length);
  let i = 0;
  for (const { id, record } of rows) {
    const point = record && position(record, time, sidereal);
    if (point === null) continue;
    lat[i] = point.lat;
    lng[i] = point.lng;
    altKm[i] = point.altitude;
    speed[i] = point.speed;
    ids[i] = id;
    i += 1;
  }
  buffers.push(lat.buffer, lng.buffer, altKm.buffer, speed.buffer, ids.buffer);
  return {
    set, lat: lat.subarray(0, i), lng: lng.subarray(0, i), altKm: altKm.subarray(0, i),
    speed: speed.subarray(0, i), ids: ids.subarray(0, i), failed: rows.length - i,
  };
}

worker.onmessage = ({ data }) => {
  switch (data.type) {
    case "load":
      catalog.set(data.set, data.rows.map((row) => {
        try {
          return { id: row[0], record: json2satrec(toOmm(row)) };
        } catch {
          return { id: row[0], record: null };
        }
      }));
      break;
    case "frame": {
      const started = performance.now();
      const time = new Date(data.at);
      const sidereal = gstime(time);
      const buffers: ArrayBuffer[] = [];
      const frames = data.sets.map((set) => computeFrame(set, time, sidereal, buffers));
      worker.postMessage({ type: "frame", frames, at: data.at, tickMs: performance.now() - started }, buffers);
      break;
    }
    case "path": {
      const paths = data.rows.map((row) => {
        const points: OrbitPosition[] = [];
        try {
          const record = json2satrec(toOmm(row));
          for (let second = 0; second <= 5_400; second += 30) {
            const time = new Date(data.at + second * 1000);
            const point = position(record, time, gstime(time));
            if (!point) break;
            points.push(point);
          }
        } catch {
          return { id: row[0], points: [] };
        }
        return { id: row[0], points };
      });
      worker.postMessage({ type: "path", paths });
      break;
    }
  }
};
