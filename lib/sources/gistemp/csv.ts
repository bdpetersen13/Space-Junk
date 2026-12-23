import type { PanelResult } from "@/lib/panel-result";
import { decimal, readCsv } from "@/lib/sources/celestrak/csv";

export type TemperatureSample = { date: string; anomalyC: number | null };
type TemperatureSeries = {
  latest: TemperatureSample & { anomalyC: number };
  series: TemperatureSample[];
};

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const schema = { status: "error", kind: "schema", detail: "NASA GISS returned an unexpected GISTEMP monthly format." } as const;

function monthDate(index: number) {
  const year = Math.floor(index / 12);
  const month = String(index % 12 + 1).padStart(2, "0");
  return `${year}-${month}-01`;
}

export function parseGistempCsv(raw: string): PanelResult<TemperatureSeries> {
  const csv = readCsv(raw);
  if (!csv) return { status: "error", kind: "parse", detail: "NASA GISS returned unreadable GISTEMP CSV." };
  const [title, header, ...rows] = csv;
  if (!title?.join(",").includes("Land-Ocean") || header?.[0]?.trim() !== "Year" ||
      !months.every((month, index) => header[index + 1]?.trim() === month)) return schema;

  const anomalies = new Map<number, number | null>();
  let latestMonth: number | undefined;
  for (const row of rows) {
    const year = Number(row[0]);
    if (!/^\d{4}$/.test(row[0].trim()) || year < 1000 || row.length < 13) return schema;
    for (let month = 0; month < months.length; month++) {
      const reading = row[month + 1].trim();
      const value = reading === "***" ? null : decimal(reading);
      if (value !== null && !Number.isFinite(value)) return schema;
      const index = year * 12 + month;
      anomalies.set(index, value);
      if (value !== null && (latestMonth === undefined || index > latestMonth)) latestMonth = index;
    }
  }
  if (latestMonth === undefined) return { status: "empty" };

  const end = latestMonth;
  const first = Math.max(end - 35, Math.min(...anomalies.keys()));
  const series = Array.from({ length: end - first + 1 }, (_, offset) => ({
    date: monthDate(first + offset),
    anomalyC: anomalies.get(first + offset) ?? null,
  }));
  const latest = { date: monthDate(end), anomalyC: anomalies.get(end) as number };
  return { status: "ready", data: { latest, series } };
}
