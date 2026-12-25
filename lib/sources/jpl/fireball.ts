import {
  asRecord,
  checkSignature,
  columns,
  exceedsDropThreshold,
  jplSchemaError,
  parseFiniteNumber,
  parseNullableNumber,
  parseRowCount,
  readCell,
  type SelectResult,
} from "./ssd";

export const FIREBALL_SIGNATURE_VERSION = "1.2";

const REQUIRED_FIREBALL_COLUMNS = [
  "date",
  "energy",
  "impact-e",
  "lat",
  "lat-dir",
  "lon",
  "lon-dir",
  "alt",
  "vel",
] as const;

const FIREBALL_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2}):(\d{2})$/;

export type FireballEvent = {
  id: string;
  dateUtc: string;
  observedAtMs: number;
  energy10e10J: number;
  impactEnergyKt: number;
  lat: number | null;
  lon: number | null;
  locationLabel: string | null;
  altKm: number | null;
  velKmS: number | null;
};

function parseFireballUtc(value: string): number | undefined {
  const match = FIREBALL_DATE_RE.exec(value.trim());
  if (!match) return undefined;
  const iso = `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${match[6]}Z`;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : undefined;
}

export function parseFireballResponse(raw: unknown): SelectResult<FireballEvent[]> {
  const source = "JPL Fireball";
  const record = asRecord(raw);
  if (!record) return jplSchemaError(source);

  const signatureError = checkSignature(record, FIREBALL_SIGNATURE_VERSION, source);
  if (signatureError) return signatureError;

  const count = parseRowCount(record.count);
  if (count === undefined) return jplSchemaError(source, "missing count");
  if (count === 0) return { ok: true, data: [] };

  const columnMap = columns(record.fields, REQUIRED_FIREBALL_COLUMNS, source);
  if ("status" in columnMap) return columnMap;
  if (!Array.isArray(record.data) || record.data.length === 0) {
    return jplSchemaError(source, "missing data rows");
  }

  const fieldCount = (record.fields as unknown[]).length;
  const events: FireballEvent[] = [];
  let dropped = 0;

  for (let index = 0; index < record.data.length; index++) {
    const entry = record.data[index];
    if (!Array.isArray(entry) || entry.length !== fieldCount) {
      dropped++;
      continue;
    }

    const rawDate = readCell(entry, columnMap.map, "date");
    if (typeof rawDate !== "string") {
      dropped++;
      continue;
    }
    const observedAtMs = parseFireballUtc(rawDate);
    const energy = parseFiniteNumber(readCell(entry, columnMap.map, "energy"));
    const impactEnergy = parseFiniteNumber(readCell(entry, columnMap.map, "impact-e"));
    const altKm = parseNullableNumber(readCell(entry, columnMap.map, "alt"));
    const velKmS = parseNullableNumber(readCell(entry, columnMap.map, "vel"));

    const rawLat = readCell(entry, columnMap.map, "lat");
    const rawLatDir = readCell(entry, columnMap.map, "lat-dir");
    const rawLon = readCell(entry, columnMap.map, "lon");
    const rawLonDir = readCell(entry, columnMap.map, "lon-dir");

    const parsedLat = parseNullableNumber(rawLat);
    const parsedLon = parseNullableNumber(rawLon);

    if (
      observedAtMs === undefined ||
      energy === undefined ||
      energy < 0 ||
      impactEnergy === undefined ||
      impactEnergy < 0 ||
      !altKm.ok ||
      (altKm.value !== null && altKm.value < 0) ||
      !velKmS.ok ||
      (velKmS.value !== null && velKmS.value < 0) ||
      !parsedLat.ok ||
      !parsedLon.ok
    ) {
      dropped++;
      continue;
    }

    let lat: number | null = null;
    let lon: number | null = null;
    let locationLabel: string | null = null;

    const anyCoordPresent =
      parsedLat.value !== null ||
      parsedLon.value !== null ||
      (rawLatDir !== null && rawLatDir !== undefined && String(rawLatDir).trim() !== "") ||
      (rawLonDir !== null && rawLonDir !== undefined && String(rawLonDir).trim() !== "");

    if (anyCoordPresent) {
      const latDir = typeof rawLatDir === "string" ? rawLatDir.trim().toUpperCase() : "";
      const lonDir = typeof rawLonDir === "string" ? rawLonDir.trim().toUpperCase() : "";
      if (
        parsedLat.value === null ||
        parsedLon.value === null ||
        parsedLat.value < 0 ||
        parsedLat.value > 90 ||
        parsedLon.value < 0 ||
        parsedLon.value > 180 ||
        (latDir !== "N" && latDir !== "S") ||
        (lonDir !== "E" && lonDir !== "W")
      ) {
        dropped++;
        continue;
      }
      lat = latDir === "S" ? -parsedLat.value : parsedLat.value;
      lon = lonDir === "W" ? -parsedLon.value : parsedLon.value;
      locationLabel = `${parsedLat.value.toFixed(1)}° ${latDir}, ${parsedLon.value.toFixed(1)}° ${lonDir}`;
    }

    const dateUtc = rawDate.trim();
    events.push({
      id: `${dateUtc}-${index}`,
      dateUtc,
      observedAtMs,
      energy10e10J: energy,
      impactEnergyKt: impactEnergy,
      lat,
      lon,
      locationLabel,
      altKm: altKm.value,
      velKmS: velKmS.value,
    });
  }

  if (exceedsDropThreshold(dropped, record.data.length) || events.length === 0) {
    return jplSchemaError(source, "too many invalid rows");
  }

  return { ok: true, data: events };
}
