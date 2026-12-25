import { expect, test } from "@playwright/test";
import { spotlightManifest } from "../../app/panels/deep-space-spotlight/manifest";
import { formatDishType, parseDsnConfig } from "../../lib/sources/dsn/config";
import { parseDsnFeed } from "../../lib/sources/dsn/feed";
import {
  classifyDishTargets,
  complexDaylight,
  countDistinctSpacecraft,
  formatComplexLocalTime,
  formatDataRate,
  resolveSpacecraftName,
} from "../../lib/sources/dsn/format";
import {
  parseExoplanetMethods,
  parseExoplanetTotal,
  parseExoplanetYears,
} from "../../lib/sources/exoplanets/tap";
import {
  formatDistanceAu,
  formatDistanceKm,
  formatLightTime,
  parseHorizonsObserver,
} from "../../lib/sources/horizons/observer";
import { parseMarsRawFeed } from "../../lib/sources/mars/raw";
import {
  dsnAc01FeedXml,
  dsnConfigFixtureXml,
  dsnJunoFeedXml,
  horizonsNoEphemerisResponse,
  makeHorizonsResponse,
  marsCuriosityFixture,
  marsPerseveranceFixture,
  tapMethodsFixture,
  tapTotalFixture,
  tapVotableErrorXml,
  tapYearsFixture,
} from "../fixtures/deep-space/example";

test("DSN feed preserves sibling station-dish grouping order and enforces AC-DSP-01, AC-DSP-02, and AC-DSP-03", () => {
  const feed = parseDsnFeed(dsnAc01FeedXml);
  expect("stations" in feed).toBe(true);
  if (!("stations" in feed)) return;

  expect(feed.stations.map((s) => `${s.name}:${s.dishes.length}`)).toEqual([
    "gdscc:3",
    "mdscc:2",
    "cdscc:1",
  ]);
  // AC-DSP-01: JWST and VGR1 (on two dishes) count as 2 distinct real spacecraft; DSN and TEST excluded
  expect(countDistinctSpacecraft(feed.stations)).toBe(2);

  // Empty windSpeed="" parses cleanly as null, and inactive signals are dropped
  expect(feed.stations[0].dishes[1].windSpeedKmH).toBeNull();
  expect(feed.stations[0].dishes[0].signals).toHaveLength(3);

  // AC-DSP-02: -1 ranges are suppressed to null
  for (const station of feed.stations) {
    for (const dish of station.dishes) {
      for (const target of dish.targets) {
        expect(target.uplegRangeKm).toBeNull();
        expect(target.downlegRangeKm).toBeNull();
        expect(target.rtltSeconds).toBeNull();
      }
    }
  }

  const config = parseDsnConfig(dsnConfigFixtureXml);
  expect("spacecraftNames" in config).toBe(true);
  if (!("spacecraftNames" in config)) return;

  // AC-DSP-03: case-insensitive mapping (JNO -> jno -> Juno)
  expect(resolveSpacecraftName("JNO", config)).toEqual({ label: "Juno", unknownCode: false });
  const junoFeed = parseDsnFeed(dsnJunoFeedXml);
  if ("stations" in junoFeed) {
    const classified = classifyDishTargets(junoFeed.stations[0].dishes[0], config);
    expect(classified).toEqual({
      kind: "spacecraft",
      targets: [{ code: "JNO", label: "Juno", unknownCode: false }],
    });
  }

  // Placeholders and idle dishes classify distinctly
  expect(classifyDishTargets(feed.stations[0].dishes[1], config)).toEqual({
    kind: "placeholder",
    activity: "Engineering Upgrades",
  });
  expect(classifyDishTargets(feed.stations[0].dishes[2], config)).toEqual({ kind: "idle" });

  // Dish type labels and data rates
  expect(formatDishType("70M")).toBe("70 m");
  expect(formatDishType("34M")).toBe("34 m");
  expect(formatDishType("34MHEF")).toBe("34 m (high efficiency)");
  expect(formatDataRate(28_000_000, "down")).toBe("28 Mbps");
  expect(formatDataRate(40_000, "down")).toBe("40 kbps");
  expect(formatDataRate(160, "down")).toBe("160 bps");
  expect(formatDataRate(0, "up")).toBe("carrier");

  // Local time and day/night calculation
  const noonUtc = Date.UTC(2026, 11, 20, 12, 0, 0);
  expect(formatComplexLocalTime(noonUtc, -28_800_000)).toBe("04:00 local (UTC−8)");
  expect(complexDaylight("gdscc", noonUtc, config).state).toBe("Night");
  expect(complexDaylight("mdscc", noonUtc, config).state).toBe("Day");
});

test("DSN feed rejects missing stations, dish-before-station order, and missing required attributes as schema errors", () => {
  const noStation = parseDsnFeed("<dsn><timestamp>100</timestamp></dsn>");
  expect("status" in noStation && noStation.kind === "schema").toBe(true);

  const dishFirst = parseDsnFeed(
    '<dsn><dish name="DSS14" activity="Idle" /><station name="gdscc" friendlyName="Goldstone" timeUTC="100" timeZoneOffset="0" /></dsn>',
  );
  expect("status" in dishFirst && dishFirst.kind === "schema").toBe(true);

  const missingSignalActive = parseDsnFeed(
    '<dsn><station name="gdscc" friendlyName="Goldstone" timeUTC="100" timeZoneOffset="0" /><dish name="DSS14" activity="Track"><downSignal dataRate="100" /></dish></dsn>',
  );
  expect("status" in missingSignalActive && missingSignalActive.kind === "schema").toBe(true);

  const badXml = parseDsnFeed("<dsn><station></dsn>");
  expect("status" in badXml && badXml.kind === "parse").toBe(true);
});

test("Horizons observer parser checks Voyager 1 light-time within 1 s, AC-DSP-04 light-day badge, and error detection", () => {
  const voyager1 = parseHorizonsObserver(makeHorizonsResponse("-31", 173.478124970796, 12.0980743), "Voyager 1");
  expect("deltaAu" in voyager1).toBe(true);
  if (!("deltaAu" in voyager1)) return;

  // Contract value: 24 h 2 min 46 s = 86,566 s (must match within 1 s)
  const expectedSeconds = 24 * 3600 + 2 * 60 + 46;
  expect(Math.abs(voyager1.lightTimeSeconds - expectedSeconds)).toBeLessThanOrEqual(1);
  expect(formatLightTime(voyager1.lightTimeSeconds)).toBe("24 h 3 min");
  expect(voyager1.beyondOneLightDay).toBe(true);
  expect(formatDistanceAu(voyager1.deltaAu)).toBe("173.48 au");
  expect(formatDistanceKm(voyager1.distanceKm)).toBe("25.95 B km");

  // AC-DSP-04: 172.0 au is below 173.145 au -> no Beyond one light-day badge
  const closer = parseHorizonsObserver(makeHorizonsResponse("-31", 172.0, 12.0), "Voyager 1");
  expect("beyondOneLightDay" in closer && closer.beyondOneLightDay).toBe(false);

  // Format tiers under 1 hour and under 1 minute
  expect(formatLightTime(6.07601139234632 * 499.004784)).toBe("50 min 32 s");
  expect(formatLightTime(0.10938661617034 * 499.004784)).toBe("54.6 s");
  expect(formatDistanceAu(0.0113815)).toBe("0.0114 au");

  // Horizons error inside result -> schema error with excerpt
  const err = parseHorizonsObserver(horizonsNoEphemerisResponse, "Voyager 1");
  expect("status" in err && err.kind === "schema").toBe(true);
  if ("status" in err) {
    expect(err.detail).toContain("No ephemeris for target");
  }
});

test("Exoplanet TAP parser reads totals, methods, years, and maps VOTable errors to schema", () => {
  expect(parseExoplanetTotal(JSON.stringify(tapTotalFixture))).toBe(6488);

  const methods = parseExoplanetMethods(JSON.stringify(tapMethodsFixture));
  expect(Array.isArray(methods)).toBe(true);
  if (Array.isArray(methods)) {
    expect(methods[0]).toEqual({ method: "Transit", count: 4803 });
    expect(methods[1]).toEqual({ method: "Radial Velocity", count: 1207 });
  }

  const years = parseExoplanetYears(JSON.stringify(tapYearsFixture));
  expect(Array.isArray(years)).toBe(true);
  if (Array.isArray(years)) {
    expect(years[0]).toEqual({ year: 2026, count: 399 });
  }

  const votable = parseExoplanetTotal(tapVotableErrorXml);
  expect(typeof votable === "object" && votable.kind === "schema").toBe(true);
  if (typeof votable === "object") {
    expect(votable.detail).toContain("ORA-00904");
  }
});

test("Mars raw-image parser normalizes zoneless UTC timestamps and Spotlight manifest entries are complete", () => {
  const percy = parseMarsRawFeed(marsPerseveranceFixture, "mars2020");
  expect("images" in percy).toBe(true);
  if ("images" in percy) {
    expect(percy.latestSol).toBe(2073);
    expect(percy.images).toHaveLength(2);
    expect(percy.images[0].takenAtUtc).toBe("2026-12-20T01:39:25.382Z");
  }

  const curiosity = parseMarsRawFeed(marsCuriosityFixture, "msl");
  expect("images" in curiosity).toBe(true);
  if ("images" in curiosity) {
    expect(curiosity.latestSol).toBe(5108);
    expect(curiosity.images[0].smallUrl).toContain("-thm.jpg");
  }

  expect(spotlightManifest).toHaveLength(8);
  for (const entry of spotlightManifest) {
    expect(entry.alt.length).toBeGreaterThan(10);
    expect(entry.alt.length).toBeLessThanOrEqual(200);
    expect(entry.credit.length).toBeGreaterThan(10);
    expect(entry.articleUrl).toMatch(/^https:\/\//);
    expect(entry.summary.length).toBeGreaterThan(20);
  }
});
