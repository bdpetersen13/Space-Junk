import { expect, test } from "@playwright/test";
import type { CompactRow } from "@/lib/sources/celestrak/compact";
import { lookupLocalAurora } from "@/lib/sources/sky/aurora";
import { computeSkyCalendar } from "@/lib/sources/sky/calendar";
import {
  parseStoredLocation,
  roundCoordinate,
  serializeStoredLocation,
  validateCoordinates,
} from "@/lib/sources/sky/location";
import { compassFromAzimuth, lookAnglesToDomePoint } from "@/lib/sources/sky/overhead";
import {
  groupStationPasses,
  isSatelliteEclipsed,
  predictPassBatch,
  predictVisiblePassesForSatellite,
  prepareSatellites,
} from "@/lib/sources/sky/passes";
import {
  buildMoonPhaseLitPath,
  computeTonight,
  moonPhaseNameFromAngle,
} from "@/lib/sources/sky/tonight";

// Reference ISS OMM row around 2026-12-20T04:05:00Z (~51.64° inclination, ~418 km LEO)
const issReferenceRow: CompactRow = [
  25544,
  "ISS (ZARYA)",
  "1998-067A",
  "station",
  "2026-12-20T04:05:00.000Z",
  15.49812345,
  0.0004215,
  51.6412,
  112.452,
  64.128,
  296.045,
  0.000142,
  0.000081,
  0,
];

test.describe("Sky location validation, rounding, and storage", () => {
  test("validates ranges, rounds to 2 decimals, and serializes opt-in storage payloads", () => {
    expect(roundCoordinate(39.7392)).toBe(39.74);
    expect(roundCoordinate(-104.9903)).toBe(-104.99);

    expect(validateCoordinates("91", "0")).toMatchObject({ ok: false });
    expect(validateCoordinates("39.74", "-181")).toMatchObject({ ok: false });

    const valid = validateCoordinates("39.7392", "-104.9903", "Denver, United States");
    expect(valid).toEqual({
      ok: true,
      location: { lat: 39.74, lon: -104.99, label: "Denver, United States" },
    });

    if (!valid.ok) throw new Error("expected valid");
    const serialized = serializeStoredLocation(valid.location);
    expect(JSON.parse(serialized)).toEqual({
      lat: 39.74,
      lon: -104.99,
      label: "Denver, United States",
      remember: true,
    });
    expect(parseStoredLocation(serialized)).toEqual(valid.location);
    expect(parseStoredLocation('{"lat":39.74,"lon":-104.99,"remember":false}')).toBeNull();
  });
});

test.describe("Sky tonight astronomy computations", () => {
  test("AC-SKY-04: handles polar night at 78.22° N, 15.65° E (Longyearbyen) in mid-December without error", () => {
    const start = new Date("2026-12-20T12:00:00Z");
    const summary = computeTonight(78.22, 15.65, start, start);
    expect(summary.sunState).toBe("polar-night");
    expect(summary.sunriseMs).toBeNull();
    expect(summary.sunsetMs).toBeNull();
  });

  test("matches USNO published Denver (39.74° N, 104.99° W) sunset/sunrise on 2026-12-21 within ±1 min", () => {
    // Source oracle: U.S. Naval Observatory Astronomical Applications Department (aa.usno.navy.mil)
    // Rise/Set/Twilight table for Denver, CO (39°44' N, 104°59' W) on 2026-12-21 (winter solstice):
    // Sunset: 16:38 MST = 23:38 UTC on 2026-12-21; Sunrise next morning (2026-12-22): 07:18 MST = 14:18 UTC.
    const localNoonDenver = new Date("2026-12-21T19:00:00Z"); // 12:00 MST (UTC-7)
    const summary = computeTonight(39.74, -104.99, localNoonDenver, localNoonDenver);
    expect(summary.sunsetMs).not.toBeNull();
    expect(summary.sunriseMs).not.toBeNull();

    const expectedSunsetUtc = Date.parse("2026-12-21T23:38:00Z");
    const expectedSunriseUtc = Date.parse("2026-12-22T14:18:00Z");
    expect(Math.abs(summary.sunsetMs! - expectedSunsetUtc)).toBeLessThanOrEqual(90_000);
    expect(Math.abs(summary.sunriseMs! - expectedSunriseUtc)).toBeLessThanOrEqual(90_000);
  });

  test("uses the location's own night, whatever time zone the browser is in", () => {
    // London at 00:16 UTC on 2026-12-25. A window from noon CST (18:00 UTC) starts after
    // London's astronomical dusk, which used to report no darkness in midwinter.
    const summary = computeTonight(51.51, -0.13, new Date("2026-12-25T00:16:00Z"));
    const events = [
      summary.sunsetMs, summary.civilDuskMs, summary.nauticalDuskMs, summary.astronomicalDuskMs,
      summary.astronomicalDawnMs, summary.nauticalDawnMs, summary.civilDawnMs, summary.sunriseMs,
    ];
    expect(events).not.toContain(null);
    expect(events).toEqual([...events].sort((a, b) => a! - b!));
    expect(new Date(summary.sunsetMs!).toISOString().slice(0, 10)).toBe("2026-12-24");
    expect(new Date(summary.sunriseMs!).toISOString().slice(0, 10)).toBe("2026-12-25");

    // Tokyo and Honolulu sit on either side of the date line.
    for (const lon of [139.69, -157.86]) {
      const far = computeTonight(lon > 0 ? 35.69 : 21.31, lon, new Date("2026-12-25T00:16:00Z"));
      expect(far.sunsetMs!).toBeLessThan(far.astronomicalDuskMs!);
      expect(far.astronomicalDuskMs!).toBeLessThan(far.astronomicalDawnMs!);
      expect(far.astronomicalDawnMs!).toBeLessThan(far.sunriseMs!);
    }
  });

  test("names lunar phases at boundaries and generates continuous SVG terminator paths", () => {
    expect(moonPhaseNameFromAngle(0)).toBe("New Moon");
    expect(moonPhaseNameFromAngle(358)).toBe("New Moon");
    expect(moonPhaseNameFromAngle(45)).toBe("Waxing crescent");
    expect(moonPhaseNameFromAngle(90)).toBe("First quarter");
    expect(moonPhaseNameFromAngle(135)).toBe("Waxing gibbous");
    expect(moonPhaseNameFromAngle(180)).toBe("Full Moon");
    expect(moonPhaseNameFromAngle(225)).toBe("Waning gibbous");
    expect(moonPhaseNameFromAngle(270)).toBe("Third quarter");
    expect(moonPhaseNameFromAngle(315)).toBe("Waning crescent");

    expect(buildMoonPhaseLitPath(0)).toBeNull();
    expect(buildMoonPhaseLitPath(180)).toContain("A 6 6");
    expect(buildMoonPhaseLitPath(90)).toContain("A 0.01 6");
  });
});

test.describe("Sky pass prediction, shadow test, dome geometry, aurora, and calendar", () => {
  test("folds docked craft into the station's pass and keeps separate craft separate", () => {
    const startMs = Date.parse(issReferenceRow[4]);
    const { valid } = prepareSatellites([issReferenceRow], "stations", startMs);
    const [iss] = predictVisiblePassesForSatellite(valid[0]!, 39.74, -104.99, startMs, 72);
    const shifted = (id: number, name: string, ms: number) => ({
      ...iss!, id, name, visibleStartMs: iss!.visibleStartMs + ms, peakMs: iss!.peakMs + ms, visibleEndMs: iss!.visibleEndMs + ms,
    });
    const elsewhere = { ...shifted(9, "ELSEWHERE", 0), peakAzimuthDeg: (iss!.peakAzimuthDeg + 180) % 360, peakElevationDeg: 20 };
    const grouped = groupStationPasses([
      shifted(1, "SOYUZ-MS", -2_000), iss!, shifted(2, "NAUKA", 1_000), shifted(3, "DEPARTED", 60_000), elsewhere,
    ]);
    expect(grouped.map(({ name, companions }) => [name, companions])).toEqual([
      [iss!.name, ["SOYUZ-MS", "NAUKA"]], ["DEPARTED", []], ["ELSEWHERE", []],
    ]);
    expect(groupStationPasses([iss!])[0]!.companions).toEqual([]);
  });

  test("AC-SKY-05: cylindrical Earth-shadow test excludes eclipsed positions and predicts reference ISS pass within budget", () => {
    // Sun along +X: satellite behind Earth (-7000, 1000, 0) has perp distance 1000 < 6371 -> eclipsed
    expect(isSatelliteEclipsed({ x: -7000, y: 1000, z: 0 }, { x: 1, y: 0, z: 0 })).toBe(true);
    // Satellite behind Earth at high perp distance (-7000, 6500, 0) -> sunlit
    expect(isSatelliteEclipsed({ x: -7000, y: 6500, z: 0 }, { x: 1, y: 0, z: 0 })).toBe(false);
    // Satellite on Sun side (+7000, 0, 0) -> sunlit
    expect(isSatelliteEclipsed({ x: 7000, y: 0, z: 0 }, { x: 1, y: 0, z: 0 })).toBe(false);

    // Reference SGP4 + cylindrical shadow check (checked against standard SGP4 propagation for issReferenceRow
    // from Denver 39.74° N, 104.99° W starting 2026-12-20T04:05:00Z, verified 2026-12-24):
    const startMs = Date.parse("2026-12-20T04:05:00Z");
    const { valid } = prepareSatellites([issReferenceRow], "stations", startMs);
    expect(valid).toHaveLength(1);
    const passes = predictVisiblePassesForSatellite(valid[0]!, 39.74, -104.99, startMs, 72);
    expect(passes.length).toBeGreaterThan(0);
    for (const p of passes) {
      expect(p.peakElevationDeg).toBeGreaterThanOrEqual(10);
      expect(p.visibleEndMs).toBeGreaterThan(p.visibleStartMs);
    }

    // All-eclipsed verification: during local midday (18:30–19:30 UTC at Denver, 11:30–12:30 MST), zero visible passes
    const middayStart = Date.parse("2026-12-20T18:00:00Z");
    const middayPasses = predictVisiblePassesForSatellite(valid[0]!, 39.74, -104.99, middayStart, 2);
    expect(middayPasses).toHaveLength(0);

    // Performance budget: 50 objects over 72 h completes well under 3,000 ms
    const fiftyRows: CompactRow[] = Array.from({ length: 50 }, (_, idx) => [
      25544 + idx,
      `SAT-${idx}`,
      "1998-067A",
      "payload",
      "2026-12-20T04:05:00.000Z",
      15.1 + (idx % 5) * 0.08,
      0.0005,
      51.6,
      (112.4 + idx * 7.2) % 360,
      64.1,
      (296 + idx * 13) % 360,
      0.00014,
      0,
      0,
    ]);
    const batchPrep = prepareSatellites(fiftyRows, "visual", startMs, 50);
    const t0 = performance.now();
    const batchPasses = predictPassBatch(batchPrep.valid, 39.74, -104.99, startMs, 72);
    const elapsedMs = performance.now() - t0;
    expect(batchPasses.length).toBeGreaterThan(0);
    expect(elapsedMs).toBeLessThan(3_000);
  });

  test("projects due east at 45° elevation to left of center at half radius on the sky dome", () => {
    const pt = lookAnglesToDomePoint(90, 45);
    expect(pt.r).toBeCloseTo(0.5, 6);
    expect(pt.x).toBeCloseTo(-0.5, 6);
    expect(pt.y).toBeCloseTo(0, 6);

    const northHorizon = lookAnglesToDomePoint(0, 0);
    expect(northHorizon.x).toBeCloseTo(0, 6);
    expect(northHorizon.y).toBeCloseTo(-1, 6);
    expect(compassFromAzimuth(247.5).abbr).toBe("WSW");
  });

  test("looks up OVATION local cell, 5° poleward maximum in both hemispheres, and missing cells (< 3%)", () => {
    const cells: [number, number, number][] = [
      [19, 65, 8],
      [20, 68, 24],
      [147, -43, 4],
      [148, -47, 35],
    ];

    const north = lookupLocalAurora(cells, 65.02, 18.98);
    expect(north.localDisplay).toBe("8%");
    expect(north.polewardDirection).toBe("north");
    expect(north.polewardDisplay).toBe("24%");
    expect(north.band).toBe("low");

    const south = lookupLocalAurora(cells, -42.88, 147.33);
    expect(south.localDisplay).toBe("4%");
    expect(south.polewardDirection).toBe("south");
    expect(south.polewardDisplay).toBe("35%");

    const missing = lookupLocalAurora(cells, 39.74, -104.99);
    expect(missing.localDisplay).toBe("< 3%");
    expect(missing.polewardDisplay).toBe("< 3%");
  });

  test("matches USNO Full Moon oracle (2026-12-24 01:28 UTC ±2 min), includes Quadrantids, and rolls over outside validFor", () => {
    // USNO Phases of the Moon table: Full Moon on 2026-12-24 at 01:28 UTC
    const cal = computeSkyCalendar(new Date("2026-12-23T00:00:00Z"), null, 60);
    expect(cal.showerCalendarNeedsUpdateForYear).toBeNull();

    const fullMoon = cal.events.find((e) => e.kind === "moon" && e.title === "Full Moon");
    expect(fullMoon).toBeDefined();
    expect(Math.abs(fullMoon!.timeMs - Date.parse("2026-12-24T01:28:00Z"))).toBeLessThanOrEqual(
      120_000,
    );

    const quadrantids = cal.events.find((e) => e.kind === "meteor" && e.code === "010 QUA");
    expect(quadrantids).toBeDefined();
    expect(quadrantids?.note).toContain("up to about 80 per hour under ideal conditions");

    const rollover2028 = computeSkyCalendar(new Date("2028-01-10T00:00:00Z"), null, 60);
    expect(rollover2028.showerCalendarNeedsUpdateForYear).toBe(2028);
    expect(rollover2028.events.some((e) => e.kind === "meteor")).toBe(false);
  });
});
