import { expect, test } from "@playwright/test";
import { parseFlares, parseFlaresLatest } from "@/lib/sources/swpc/flares";
import { fluxClass, parseXray } from "@/lib/sources/swpc/xray";
import { swpcProduct } from "../fixtures/swpc/products";

const now = Date.parse("2026-12-20T06:30:00Z");
const minute = 60_000;

test("classifies exact band boundaries and uses one decimal", () => {
  expect([1e-8, 1e-7, 1e-6, 1e-5, 1e-4].map(fluxClass)).toEqual(["A1.0", "B1.0", "C1.0", "M1.0", "X1.0"]);
  expect(fluxClass(1.4e-5)).toBe("M1.4");
  expect(fluxClass(9.9e-8)).toBe("A9.9");
});

test("reduces full 24-hour and 7-day flux products within 60 KB, preserving sample values", () => {
  const highest = 2.1234567890123456e-5;
  const flux = Array.from({ length: 10_080 }, (_, index) => {
    const time_tag = new Date(now - index * minute).toISOString();
    const primary = index === 3 ? highest : 1.1234567890123456e-6 + (index % 23) * 1e-9;
    return [
      { energy: "0.1-0.8nm", time_tag, satellite: 18, flux: primary, observed_flux: 1e-6 },
      { energy: "0.05-0.4nm", time_tag, satellite: 18, flux: primary / 5, observed_flux: 1e-6 },
    ];
  }).flat();
  const compact = parseXray(flux, "1d")!;
  const expanded = parseXray(flux, "7d")!;
  expect(compact.long).toHaveLength(1_440);
  expect(compact.short).toHaveLength(288);
  expect(expanded.long).toHaveLength(1_008);
  expect(expanded.short).toHaveLength(336);
  expect(compact.long.at(-4)?.[1]).toBe(highest);
  expect(expanded.dayPeak[1]).toBe(highest);
  for (const series of [compact, expanded]) {
    expect(Buffer.byteLength(JSON.stringify(series))).toBeLessThan(60_000);
    expect(series.endsAt).toBe(now);
  }
});

test("requires positive flux in the primary channel", () => {
  expect(parseXray([], "1d")).toBeNull();
  expect(parseXray([{ time_tag: new Date(now).toISOString(), energy: "0.05-0.4nm", flux: 1e-7 }], "1d")).toBeNull();
  expect(parseXray([{ time_tag: new Date(now).toISOString(), energy: "0.1-0.8nm", flux: -1 }], "1d")).toBeNull();
});

test("keeps an unknown SWPC ratio time separate from malformed and empty history", () => {
  const fixture = swpcProduct("json/goes/primary/xray-flares-latest.json", now);
  expect(parseFlaresLatest(fixture)).toMatchObject({
    maxClass: "B2.7", maxAt: now - 60 * minute, endAt: now - 45 * minute, ratioAt: null,
  });
  expect(parseFlaresLatest([])).toBeNull();
  expect(parseFlares([{ max_class: "oops" }])).toBeNull();
  expect(parseFlares([])).toEqual([]);
});
