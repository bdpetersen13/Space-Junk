import { expect, test } from "@playwright/test";
import { parseCycleObserved, parseCyclePredicted, parseRegions } from "@/lib/sources/swpc/cycle";

test("starts at cycle 25, preserving zero and missing sunspot counts", () => {
  expect(parseCycleObserved([
    { "time-tag": "2020-02", ssn: -1 },
    { "time-tag": "2019-12", ssn: 0 },
    { "time-tag": "2019-11", ssn: 6 },
    { "time-tag": "2020-01", ssn: 3.4 },
  ])).toEqual([
    { month: "2019-12", value: 0 },
    { month: "2020-01", value: 3.4 },
    { month: "2020-02", value: null },
  ]);
  expect(parseCycleObserved([{ "time-tag": "2026-11", ssn: "67" }])).toBeNull();
  expect(parseCycleObserved([])).toBeNull();
});

test("keeps predicted median and bounds and rejects inverted ranges", () => {
  const forecast = { "time-tag": "2026-12", predicted_ssn: 70, low_ssn: 55, high_ssn: 85 };
  expect(parseCyclePredicted([forecast])).toEqual([{ month: "2026-12", median: 70, low: 55, high: 85 }]);
  expect(parseCyclePredicted([{ ...forecast, low_ssn: 91 }])).toBeNull();
});

test("keeps all numbered regions from the latest date with optional magnetic class", () => {
  const region = { location: "S01W66", c_xray_events: 0, m_xray_events: 2, x_xray_events: null };
  expect(parseRegions([
    { ...region, observed_date: "2026-12-20", region: 14324, mag_class: "Beta" },
    { ...region, observed_date: "2026-12-19", region: 14322, mag_class: "Beta-Gamma" },
    { ...region, observed_date: "2026-12-20", region: 14320 },
  ])).toEqual({
    date: "2026-12-20",
    regions: [
      { region: 14320, location: "S01W66", magneticClass: null, c: 0, m: 2, x: null },
      { region: 14324, location: "S01W66", magneticClass: "Beta", c: 0, m: 2, x: null },
    ],
  });
  expect(parseRegions([])).toEqual({ date: null, regions: [] });
  expect(parseRegions([{ ...region, observed_date: "2026-02-30", region: 14324 }])).toBeNull();
});
