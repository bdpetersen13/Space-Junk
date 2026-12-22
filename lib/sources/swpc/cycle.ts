const cycleStart = "2019-12";

export type ObservedSunspots = { month: string; value: number | null };
export type PredictedSunspots = {
  month: string;
  median: number | null;
  low: number | null;
  high: number | null;
};

export type SolarRegion = {
  region: number;
  location: string | null;
  magneticClass: string | null;
  c: number | null;
  m: number | null;
  x: number | null;
};

function isMonth(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-(?:0[1-9]|1[0-2])$/.test(value);
}

function isIndex(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && (value >= 0 || value === -1);
}

function indexValue(value: number) {
  return value === -1 ? null : value;
}

export function parseCycleObserved(raw: unknown): ObservedSunspots[] | null {
  if (!Array.isArray(raw)) return null;
  const observed = new Map<string, ObservedSunspots>();

  for (const value of raw as unknown[]) {
    if (typeof value !== "object" || value === null || !("time-tag" in value) || !("ssn" in value)) return null;
    const { "time-tag": month, ssn } = value;
    if (!isMonth(month) || !isIndex(ssn)) return null;
    if (month >= cycleStart) observed.set(month, { month, value: indexValue(ssn) });
  }
  if (![...observed.values()].some(({ value }) => value !== null)) return null;
  return [...observed.values()].sort((a, b) => a.month.localeCompare(b.month));
}

export function parseCyclePredicted(raw: unknown): PredictedSunspots[] | null {
  if (!Array.isArray(raw)) return null;
  const predicted = new Map<string, PredictedSunspots>();

  for (const value of raw as unknown[]) {
    if (typeof value !== "object" || value === null || !("time-tag" in value) ||
      !("predicted_ssn" in value) || !("low_ssn" in value) || !("high_ssn" in value)) return null;
    const { "time-tag": month, predicted_ssn, low_ssn, high_ssn } = value;
    if (!isMonth(month) || !isIndex(predicted_ssn) || !isIndex(low_ssn) || !isIndex(high_ssn)) return null;
    const median = indexValue(predicted_ssn);
    const low = indexValue(low_ssn);
    const high = indexValue(high_ssn);
    if (low !== null && high !== null && low > high) return null;
    predicted.set(month, { month, median, low, high });
  }
  if (![...predicted.values()].some(({ median }) => median !== null)) return null;
  return [...predicted.values()].sort((a, b) => a.month.localeCompare(b.month));
}

function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value);
}

function isCount(value: unknown): value is number | null {
  return value === null || (typeof value === "number" && Number.isInteger(value) && value >= 0);
}

export function parseRegions(raw: unknown): { date: string | null; regions: SolarRegion[] } | null {
  if (!Array.isArray(raw)) return null;
  const regions = new Map<number, SolarRegion>();
  let date: string | null = null;

  for (const value of raw as unknown[]) {
    if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
    const row = value as Record<string, unknown>;
    const { observed_date: observedDate, region, location, mag_class: magneticClass,
      c_xray_events: c, m_xray_events: m, x_xray_events: x } = row;
    if (!isDate(observedDate) || typeof region !== "number" || !Number.isInteger(region) || region <= 0 ||
      (location !== null && typeof location !== "string") ||
      (magneticClass != null && typeof magneticClass !== "string") ||
      !isCount(c) || !isCount(m) || !isCount(x)) return null;

    if (date === null || observedDate > date) {
      regions.clear();
      date = observedDate;
    }
    if (observedDate === date) regions.set(region, { region, location, magneticClass: magneticClass ?? null, c, m, x });
  }

  return { date, regions: [...regions.values()].sort((a, b) => a.region - b.region) };
}
