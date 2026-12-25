import type { MultiPolygon } from "geojson";
import { expect, test } from "@playwright/test";
import { solarTerminator, subsolarPoint } from "../../lib/sources/solar/terminator";

test("places the subsolar point around the equator and tropics at the equinoxes and solstices", () => {
  for (const [date, latitude] of [
    ["2025-03-20T09:01:00Z", 0],
    ["2025-06-21T02:42:00Z", 23.44],
    ["2025-09-22T18:19:00Z", 0],
    ["2025-12-21T15:03:00Z", -23.44],
  ] as const) {
    expect(Math.abs(subsolarPoint(new Date(date))[1] - latitude)).toBeLessThan(1);
  }
});

test("accounts for apparent solar time when placing the sun at Greenwich noon", () => {
  const [longitude] = subsolarPoint(new Date("2025-03-20T12:00:00Z"));
  expect(longitude).toBeGreaterThan(1);
  expect(longitude).toBeLessThan(3);
});

function contains(geometry: MultiPolygon, longitude: number, latitude: number) {
  return geometry.coordinates.some(([ring]) => {
    let inside = false;
    for (let i = 1; i < ring.length; i++) {
      const [x0, y0] = ring[i - 1];
      const [x1, y1] = ring[i];
      if ((y0 > latitude) !== (y1 > latitude) &&
        longitude < x0 + (x1 - x0) * (latitude - y0) / (y1 - y0)) {
        inside = !inside;
      }
    }
    return inside;
  });
}

test("draws a closed nightside and a six-degree twilight band on both sides of the dateline", () => {
  const { subsolar: [longitude, latitude], nightside, dark } = solarTerminator(new Date("2025-03-20T12:00:00Z"));
  expect(contains(nightside, longitude, latitude)).toBe(false);
  expect(contains(nightside, longitude + 92, 0)).toBe(true);
  expect(contains(dark, longitude + 92, 0)).toBe(false);
  expect(contains(dark, longitude + 98, 0)).toBe(true);
  for (const antimeridian of [-179.99, 179.99]) {
    expect(contains(nightside, antimeridian, 0)).toBe(true);
    expect(contains(dark, antimeridian, 0)).toBe(true);
  }
  for (const geometry of [nightside, dark]) {
    for (const [ring] of geometry.coordinates) {
      expect(ring[0]).toEqual(ring.at(-1));
      expect(ring.every(([lon, lat]) => Math.abs(lon) <= 180 && Math.abs(lat) <= 90)).toBe(true);
    }
  }
});

test("keeps the winter pole dark and the summer pole sunlit", () => {
  for (const [date, sign] of [["2025-06-21T02:42:00Z", 1], ["2025-12-21T15:03:00Z", -1]] as const) {
    const { nightside, dark } = solarTerminator(new Date(date));
    for (const longitude of [-179, -62, 45, 179]) {
      expect(contains(dark, longitude, -89 * sign)).toBe(true);
      expect(contains(nightside, longitude, 89 * sign)).toBe(false);
    }
  }
});
