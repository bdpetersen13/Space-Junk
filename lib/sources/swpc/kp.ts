import { parseSwpcTime } from "./time";

export const kpStaleAfterMs = 15 * 60_000;
export const kpBlockMs = 3 * 3_600_000;
export type KpReading = { kp: number; at: number };
export type ForecastKp = KpReading & { kind: "observed" | "estimated" | "predicted"; scale: string | null };

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function readKp(value: unknown, key: string): KpReading | null {
  const entry = record(value);
  const kp = entry?.[key];
  const at = parseSwpcTime(entry?.time_tag);
  return at !== null && typeof kp === "number" && Number.isFinite(kp) && kp >= 0 && kp <= 9 ? { kp, at } : null;
}

function latest<T extends { at: number }>(raw: unknown, parse: (value: unknown) => T | null) {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  let result: T | null = null;
  for (const value of raw) {
    const reading = parse(value);
    if (!reading) return null;
    if (!result || reading.at > result.at) result = reading;
  }
  return result;
}

export function parseKp1m(raw: unknown) {
  return latest(raw, (value) => readKp(value, "estimated_kp"));
}

export function parseKp3h(raw: unknown) {
  return latest(raw, (value) => readKp(value, "Kp"));
}

export function parseKpForecast(raw: unknown): ForecastKp[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const blocks = new Map<number, ForecastKp>();
  for (const value of raw) {
    const reading = readKp(value, "kp");
    const entry = record(value);
    const kind = entry?.observed;
    const scale = entry?.noaa_scale;
    if (!reading || (kind !== "observed" && kind !== "estimated" && kind !== "predicted")) return null;
    if (scale !== null && (typeof scale !== "string" || !/^G[1-5]$/.test(scale))) return null;
    blocks.set(reading.at, { ...reading, kind, scale });
  }
  return Array.from(blocks.values()).sort((left, right) => left.at - right.at);
}

function number(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function parseWindSummary(raw: unknown) {
  return latest(raw, (value) => {
    const entry = record(value);
    const at = parseSwpcTime(entry?.time_tag);
    const speed = entry?.proton_speed;
    return at !== null && number(speed) && speed >= 0 ? { speed, at } : null;
  });
}

export function parseMagSummary(raw: unknown) {
  return latest(raw, (value) => {
    const entry = record(value);
    const at = parseSwpcTime(entry?.time_tag);
    const bt = entry?.bt;
    const bz = entry?.bz_gsm;
    return at !== null && number(bt) && bt >= 0 && number(bz) ? { bt, bz, at } : null;
  });
}

export function parseF107(raw: unknown) {
  return latest(raw, (value) => {
    const entry = record(value);
    const at = parseSwpcTime(entry?.time_tag);
    const flux = entry?.flux;
    return at !== null && number(flux) && flux >= 0 ? { flux, at } : null;
  });
}
