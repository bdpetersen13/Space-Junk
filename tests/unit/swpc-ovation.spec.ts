import { expect, test } from "@playwright/test";
import { parseOvationGrid } from "../../lib/sources/swpc/ovation";

const observedAt = "2026-12-20T05:42:00Z";
const forecastAt = "2026-12-20T06:47:00Z";
const grid = {
  "Observation Time": observedAt,
  "Forecast Time": forecastAt,
  "Data Format": "[Longitude, Latitude, Aurora]",
  type: "MultiPoint",
};

test("filters weak cells and wraps the remaining longitudes at the dateline", () => {
  expect(parseOvationGrid({
    ...grid,
    coordinates: [[22, 59, 2], [0, 90, 3], [180, -90, 100], [181, -65, 12], [359, 70, 8]],
  })).toEqual({
    observedAt, forecastAt, cells: [[0, 90, 3], [180, -90, 100], [-179, -65, 12], [-1, 70, 8]],
  });
});

test("keeps the timestamps for a valid quiet grid", () => {
  expect(parseOvationGrid({ ...grid, coordinates: [[1, 20, 2], [22, -29, 0]] }))
    .toEqual({ observedAt, forecastAt, cells: [] });
});

test("rejects missing, malformed, quoted, and out-of-range grid values", () => {
  expect(parseOvationGrid(grid)).toBeNull();
  for (const coordinates of [
    [], [[2, 4]], [[2, 4, 2, 8]], [["12", 6, 20]], [[12, "6", 20]], [[12, 6, "20"]],
    [[360, 6, 2]], [[-1, 6, 2]], [[12, -91, 20]], [[12, 91, 20]],
    [[12, 6, -1]], [[12, 6, 101]], [[12, 6, Number.NaN]],
  ]) {
    expect(parseOvationGrid({ ...grid, coordinates })).toBeNull();
  }
  expect(parseOvationGrid({ ...grid, "Observation Time": "2026-02-30T05:42:00Z", coordinates: [[1, 2, 3]] })).toBeNull();
  expect(parseOvationGrid({ ...grid, "Forecast Time": "2026-12-20T06:47:00", coordinates: [[1, 2, 3]] })).toBeNull();
  expect(parseOvationGrid({ ...grid, type: "Point", coordinates: [[1, 2, 3]] })).toBeNull();
});

test("reduces a full-resolution grid with an active oval below 150 KB", () => {
  const coordinates = Array.from({ length: 360 * 181 }, (_, index) => {
    const latitude = index % 181 - 90;
    return [Math.floor(index / 181), latitude, Math.abs(Math.abs(latitude) - 66) <= 4 ? 14 : 1];
  });
  expect(Buffer.byteLength(JSON.stringify(coordinates))).toBeGreaterThan(650_000);
  const parsed = parseOvationGrid({ ...grid, coordinates });
  expect(parsed?.cells).toHaveLength(360 * 18);
  expect(Buffer.byteLength(JSON.stringify(parsed))).toBeLessThan(150_000);
});
