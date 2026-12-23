import type { PanelResult } from "@/lib/panel-result";
import { decimal, readCsv } from "@/lib/sources/celestrak/csv";

export type Co2Sample = { date: string; ppm: number };
export type Co2Series = { latest: Co2Sample; series: Co2Sample[]; yearlyChange: number | null };

const dayMs = 86_400_000;
const schema = { status: "error", kind: "schema", detail: "NOAA GML returned an unexpected daily CO₂ format." } as const;

function calendarDay(year: string, month: string, day: string) {
  const date = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  const at = Date.parse(date);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(at) &&
    new Date(at).toISOString().slice(0, 10) === date ? date : null;
}

export function co2YearlyChange(latest: Co2Sample, series: Co2Sample[]) {
  const anniversary = new Date(latest.date);
  const month = anniversary.getUTCMonth();
  anniversary.setUTCFullYear(anniversary.getUTCFullYear() - 1);
  if (anniversary.getUTCMonth() !== month) anniversary.setUTCDate(0);

  let nearest: Co2Sample | undefined;
  let best = 3 * dayMs;
  for (const sample of series) {
    const distance = Math.abs(Date.parse(sample.date) - anniversary.getTime());
    if (distance <= best && (!nearest || distance < best)) {
      nearest = sample;
      best = distance;
    }
  }
  return nearest ? Number((latest.ppm - nearest.ppm).toFixed(2)) : null;
}

export function parseCo2Csv(raw: string): PanelResult<Co2Series> {
  const content = raw.replace(/^\uFEFF/, "");
  const csv = readCsv(content.split(/\r?\n/).filter((line) => !line.trimStart().startsWith("#")).join("\n"));
  if (!csv) return { status: "error", kind: "parse", detail: "NOAA GML returned unreadable CO₂ CSV." };
  if (csv[0]?.[0]?.trim().toLowerCase() === "year") csv.shift();
  if (!content.trim()) return schema;

  const days = new Map<string, Co2Sample>();
  for (const row of csv) {
    const [year, month, day, decimalDate, reading] = row.map((cell) => cell.trim());
    if (row.length !== 5) return schema;
    const date = calendarDay(year, month, day);
    const ppm = decimal(reading);
    if (!date || !Number.isFinite(decimal(decimalDate)) || !Number.isFinite(ppm)) return schema;
    if (ppm === -999.99) continue;
    if (ppm <= 0) return schema;
    days.set(date, { date, ppm });
  }
  const ordered = [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
  const latest = ordered.at(-1);
  if (!latest) return { status: "empty" };
  const start = Date.parse(latest.date) - 399 * dayMs;
  const series = ordered.filter(({ date }) => Date.parse(date) >= start);
  return { status: "ready", data: { latest, series, yearlyChange: co2YearlyChange(latest, series) } };
}
