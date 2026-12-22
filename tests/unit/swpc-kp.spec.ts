import { expect, test } from "@playwright/test";
import { parseF107, parseKp1m, parseKp3h, parseKpForecast, parseMagSummary, parseWindSummary } from "@/lib/sources/swpc/kp";
import { parseScales } from "@/lib/sources/swpc/scales";
import { parseSwpcTime } from "@/lib/sources/swpc/time";
import { swpcProduct } from "../fixtures/swpc/products";

const now = Date.UTC(2026, 11, 21, 4);

test("reads UTC observations and selects the latest Kp by timestamp", () => {
  expect(parseSwpcTime("2026-12-21T00:00:00")).toBe(now - 4 * 3_600_000);
  expect(parseSwpcTime("2026-12-21T00:00:00Z")).toBe(now - 4 * 3_600_000);
  expect(parseSwpcTime("2026-02-31T00:00:00")).toBeNull();
  const newer = { time_tag: "2026-12-21T03:55:00", estimated_kp: 1.67 };
  expect(parseKp1m([newer, { time_tag: "2026-12-21T01:00:00", estimated_kp: 5 }])?.kp).toBe(1.67);
  expect(parseKp3h(swpcProduct("products/noaa-planetary-k-index.json", now))?.kp).toBe(1.67);
});

test("rejects quoted Kp numbers, empty products, and the old array-of-arrays format", () => {
  expect(parseKp1m([{ time_tag: "2026-12-21T00:00:00", estimated_kp: "1.67" }])).toBeNull();
  expect(parseKp3h([["2026-12-21T00:00:00", 1.67]])).toBeNull();
  expect(parseKpForecast([])).toBeNull();
  expect(parseKpForecast([{ time_tag: "2026-12-21T00:00:00", kp: "1.67", observed: "predicted", noaa_scale: null }])).toBeNull();
});

test("retains NOAA's block labels and null forecast levels", () => {
  const blocks = parseKpForecast(swpcProduct("products/noaa-planetary-k-index-forecast.json", now));
  expect(blocks).toHaveLength(24);
  expect(blocks?.[10]).toMatchObject({ scale: "G1", kind: "predicted" });
  const scales = swpcProduct("products/noaa-scales.json", now) as Record<string, { R: { Scale: string | null } }>;
  scales["1"].R.Scale = null;
  expect(parseScales(scales)?.forecast[0].levels.R).toBeNull();
});

test("reads the keyless solar-wind and radio-flux summaries", () => {
  expect(parseWindSummary(swpcProduct("products/summary/solar-wind-speed.json", now))?.speed).toBe(395);
  expect(parseMagSummary(swpcProduct("products/summary/solar-wind-mag-field.json", now))).toMatchObject({ bt: 4, bz: -1 });
  expect(parseF107(swpcProduct("products/summary/10cm-flux.json", now))?.flux).toBe(84);
});
