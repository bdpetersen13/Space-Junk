import type { PanelResult } from "@/lib/panel-result";
import { decimal, readCsv } from "@/lib/sources/celestrak/csv";

export type SeaIceSample = { date: string; extentMillionKm2: number };
type SeaIceSeries = { latest: SeaIceSample; series: SeaIceSample[] };

const dayMs = 86_400_000;
const dailySchema = { status: "error", kind: "schema", detail: "NSIDC returned an unexpected daily sea ice format." } as const;
const climatologySchema = { status: "error", kind: "schema", detail: "NSIDC returned an unexpected sea ice climatology format." } as const;

function parseCsv(raw: string) {
  // NSIDC pads columns, including the outside of quoted file-name fields.
  return readCsv(raw.replace(/,[ \t]+(?=")/g, ",").replace(/"[ \t]+(?=[,\r\n]|$)/g, '"'));
}

export function parseSeaIceDailyCsv(raw: string): PanelResult<SeaIceSeries> {
  const csv = parseCsv(raw);
  if (!csv) return { status: "error", kind: "parse", detail: "NSIDC returned unreadable daily sea ice CSV." };
  const [header, units, ...rows] = csv;
  const columns = ["Year", "Month", "Day", "Extent", "Missing"];
  if (!columns.every((name, index) => header?.[index]?.trim() === name) ||
      units?.[3]?.trim() !== "10^6 sq km") return dailySchema;

  const days = new Map<string, SeaIceSample>();
  for (const row of rows) {
    if (row.length < 5) return dailySchema;
    const [year, month, day, extent, missing] = row.slice(0, 5).map((cell) => cell.trim());
    const date = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
    const at = Date.parse(date);
    const extentMillionKm2 = decimal(extent);
    const missingMillionKm2 = decimal(missing);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(at) ||
        new Date(at).toISOString().slice(0, 10) !== date ||
        !Number.isFinite(extentMillionKm2) || !Number.isFinite(missingMillionKm2)) return dailySchema;
    if (extentMillionKm2 === -9999) continue;
    if (extentMillionKm2 < 0 || missingMillionKm2 < 0) return dailySchema;
    days.set(date, { date, extentMillionKm2 });
  }
  const ordered = [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
  const latest = ordered.at(-1);
  if (!latest) return { status: "empty" };
  const start = Date.parse(latest.date) - 399 * dayMs;
  const series = ordered.filter(({ date }) => Date.parse(date) >= start);
  return { status: "ready", data: { latest, series } };
}

export function parseSeaIceClimatologyCsv(raw: string): PanelResult<Record<number, number>> {
  const csv = parseCsv(raw);
  if (!csv) return { status: "error", kind: "parse", detail: "NSIDC returned unreadable sea ice climatology CSV." };
  const [baseline, header, ...rows] = csv;
  const medianIndex = header?.findIndex((cell) => cell.trim() === "50th") ?? -1;
  if (!baseline?.[0]?.includes("1981-2010") || header?.[0]?.trim() !== "DOY" || medianIndex === -1) {
    return climatologySchema;
  }

  const medians: Record<number, number> = {};
  for (const row of rows) {
    const day = Number(row[0].trim());
    const median = decimal(row[medianIndex]);
    if (!Number.isInteger(day) || day < 1 || day > 366 || !Number.isFinite(median) || median < 0) return climatologySchema;
    medians[day] = median;
  }
  return rows.length > 0 ? { status: "ready", data: medians } : { status: "empty" };
}

export function seaIceDayOfYear(date: string) {
  const at = new Date(date);
  return Math.floor((at.getTime() - Date.UTC(at.getUTCFullYear(), 0, 1)) / dayMs) + 1;
}
