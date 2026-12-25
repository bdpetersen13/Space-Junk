import { expect, test } from "@playwright/test";
import { epicImagePath, parseEpicNatural } from "@/lib/sources/epic/natural";
import { parseGistempCsv } from "@/lib/sources/gistemp/csv";
import { parseCo2Csv } from "@/lib/sources/gml/co2";
import { parseSeaIceClimatologyCsv, parseSeaIceDailyCsv, seaIceDayOfYear } from "@/lib/sources/nsidc/seaice";

test("reduces NOAA CO₂ to 400 calendar days and compares the nearest anniversary observation", () => {
  const result = parseCo2Csv([
    "# Recent data are preliminary.",
    "2024,01,01,2024.0020,418.00",
    "2025,12,17,2025.9589,426.00",
    "2025,12,19,2025.9644,427.00",
    "2025,12,20,2025.9671,428.04",
    "2026,12,20,2026.9671,431.32",
    "2026,12,21,2026.9698,-999.99",
  ].join("\n"));
  expect(result).toMatchObject({ status: "ready", data: {
    latest: { date: "2026-12-20", ppm: 431.32 },
    yearlyChange: 3.28,
  } });
  if (result.status !== "ready") throw new Error(result.status);
  expect(result.data.series).toHaveLength(4);
  const missing = parseCo2Csv("2025,12,08,2025.94,428.04\n2026,12,20,2026.9671,431.32");
  expect(missing).toMatchObject({ status: "ready", data: { yearlyChange: null } });
  expect(parseCo2Csv("# Mauna Loa daily CO2\n")).toEqual({ status: "empty" });
  expect(parseCo2Csv("2026,02,30,2026.15,431.32")).toMatchObject({ status: "error", kind: "schema" });
  expect(parseCo2Csv('"broken')).toMatchObject({ status: "error", kind: "parse" });
});

const gistempHeader = "Land-Ocean: Global Means\nYear,Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec,J-D,D-N,DJF,MAM,JJA,SON";

test("keeps the latest 36 GISTEMP months and preserves missing anomalies as gaps", () => {
  const years = Array.from({ length: 5 }, (_, index) =>
    `${2022 + index},${Array.from({ length: 12 }, (_, month) =>
      index === 4 && (month === 3 || month === 11) ? "***" : month === 10 ? "1.72" : "-0.12").join(",")}`);
  const result = parseGistempCsv([gistempHeader, ...years].join("\n"));
  expect(result).toMatchObject({ status: "ready", data: { latest: { date: "2026-11-01", anomalyC: 1.72 } } });
  if (result.status !== "ready") throw new Error(result.status);
  expect(result.data.series).toHaveLength(36);
  expect(result.data.series.find(({ date }) => date === "2026-04-01")).toEqual({ date: "2026-04-01", anomalyC: null });
  expect(parseGistempCsv(gistempHeader)).toEqual({ status: "empty" });
  expect(parseGistempCsv(`${gistempHeader}\n2026,0.12,oops,1,1,1,1,1,1,1,1,1,1`)).toMatchObject({
    status: "error", kind: "schema",
  });
});

const seaIceHeader = "Year, Month, Day,     Extent,    Missing, Source Data\nYYYY,    MM,  DD, 10^6 sq km, 10^6 sq km, Source data product web sites: …";
const medianHeader = "std Years = 1981-2010\nDOY, Average Extent, Std Deviation, 10th, 25th, 50th, 75th, 90th";

test("reads the NSIDC two-row header and quoted source paths with commas", () => {
  const result = parseSeaIceDailyCsv([
    seaIceHeader,
    "1978,10,26, 17.624, 0.000, ['/older/path']",
    '2026, 12, 18, 11.438, 0.000, "[\'/archive/a\', \'/archive/b\']"',
    "2026, 12, 19, 11.512, 0.000, ['/example']",
  ].join("\n"));
  expect(result).toMatchObject({ status: "ready", data: { latest: { date: "2026-12-19", extentMillionKm2: 11.512 } } });
  if (result.status !== "ready") throw new Error(result.status);
  expect(result.data.series).toEqual([
    { date: "2026-12-18", extentMillionKm2: 11.438 },
    { date: "2026-12-19", extentMillionKm2: 11.512 },
  ]);
  expect(parseSeaIceDailyCsv(seaIceHeader)).toEqual({ status: "empty" });
});

test("matches the 50th percentile rather than the average and handles leap-year December 31", () => {
  const result = parseSeaIceClimatologyCsv([
    medianHeader,
    "001, 10.000, 1.234, 10.100, 10.200, 10.300, 10.400, 10.500",
    "351, 11.000, 1.200, 8.200, 9.220, 12.944, 14.300, 15.100",
    "366, 12.000, 1.234, 12.100, 12.200, 12.300, 12.400, 12.500",
  ].join("\n"));
  expect(result).toEqual({ status: "ready", data: { 1: 10.3, 351: 12.944, 366: 12.3 } });
  expect(seaIceDayOfYear("2024-12-31")).toBe(366);
  expect(seaIceDayOfYear("2026-12-31")).toBe(365);
  expect(seaIceDayOfYear("2024-02-29")).toBe(60);
});

test("sorts EPIC frames by UTC and validates archive image names", () => {
  const frame = (identifier: string, date: string, image = `epic_1b_${identifier}`) => ({
    identifier, image, date, caption: "Natural-color image",
    centroid_coordinates: { lat: -28.35, lon: 179.25 },
  });
  const result = parseEpicNatural([
    frame("20261217020500", "2026-12-17 02:05:00"),
    frame("20261216030500", "2026-12-16 03:05:00"),
    frame("20261217000300", "2026-12-17 00:03:00"),
  ]);
  expect(result).toMatchObject({ status: "ready", data: { date: "2026-12-17",
    frames: [{ capturedAt: "2026-12-17T00:03:00Z" }, { capturedAt: "2026-12-17T02:05:00Z" }],
  } });
  if (result.status !== "ready") throw new Error(result.status);
  expect(epicImagePath(result.data.frames[0])).toBe("natural/2026/12/17/jpg/epic_1b_20261217000300.jpg");
  expect(parseEpicNatural([])).toEqual({ status: "empty" });
  expect(parseEpicNatural([frame("20261217000300", "2026-12-17 00:03:00", "../invalid")])).toMatchObject({
    status: "error", kind: "schema",
  });
});
