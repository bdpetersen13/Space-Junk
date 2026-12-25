import { expect, test } from "@playwright/test";
import {
  buildOverviewAlerts,
  deduplicateAndSortAlerts,
  qualifyGdacsAlerts,
  qualifyNhcAlerts,
  qualifySwpcAlerts,
  qualifySwpcScales,
  qualifyUsgsAlerts,
} from "@/lib/sources/alerts/rules";
import { parseGdacs } from "@/lib/sources/gdacs/events";
import { parseCadResponse } from "@/lib/sources/jpl/cad";
import { parseSpaceflightEvents } from "@/lib/sources/ll2/events";
import { parseLaunchList } from "@/lib/sources/ll2/launches";
import { parseAlerts } from "@/lib/sources/swpc/alerts";
import { parseScales } from "@/lib/sources/swpc/scales";
import {
  buildCadTimelineItems,
  buildEventTimelineItems,
  buildGdacsTimelineItems,
  buildGlobalEclipseTimelineItems,
  buildKpForecastTimelineItems,
  buildLaunchTimelineItems,
  buildMeteorShowerTimelineItems,
  buildMoonPhaseTimelineItems,
  buildSocratesTimelineItems,
  buildUsgsTimelineItems,
} from "@/lib/sources/timeline";
import {
  parseWallIntervalParam,
  parseWallScenesParam,
  resolveWallConfig,
} from "@/lib/sources/wall/params";
import { ll2Page, ll2Statuses, makeLaunch, upcomingEventsFixture } from "../fixtures/ll2/example";

const FIXED_NOW_MS = Date.parse("2026-12-23T12:00:00Z");

test("qualifies SWPC current scales >= 1 and formats verbatim scale text", () => {
  const raw = {
    "-1": {
      DateStamp: "2026-12-22",
      TimeStamp: "00:00:00",
      R: { Scale: "0", Text: "none", MinorProb: null, MajorProb: null },
      S: { Scale: "0", Text: "none", Prob: null },
      G: { Scale: "0", Text: "none" },
    },
    "0": {
      DateStamp: "2026-12-23",
      TimeStamp: "00:00:00",
      R: { Scale: "1", Text: "minor", MinorProb: "15", MajorProb: "1" },
      S: { Scale: "0", Text: "none", Prob: "1" },
      G: { Scale: "3", Text: "strong" },
    },
    "1": {
      DateStamp: "2026-12-24",
      TimeStamp: "00:00:00",
      R: { Scale: "0", Text: "none", MinorProb: "10", MajorProb: "1" },
      S: { Scale: "0", Text: "none", Prob: "1" },
      G: { Scale: "1", Text: "minor" },
    },
    "2": {
      DateStamp: "2026-12-25",
      TimeStamp: "00:00:00",
      R: { Scale: "0", Text: "none", MinorProb: "5", MajorProb: "1" },
      S: { Scale: "0", Text: "none", Prob: "1" },
      G: { Scale: "0", Text: "none" },
    },
    "3": {
      DateStamp: "2026-12-26",
      TimeStamp: "00:00:00",
      R: { Scale: "0", Text: "none", MinorProb: "5", MajorProb: "1" },
      S: { Scale: "0", Text: "none", Prob: "1" },
      G: { Scale: "0", Text: "none" },
    },
  };

  const parsed = parseScales(raw);
  expect(parsed).not.toBeNull();
  const qualified = qualifySwpcScales(parsed!.current);
  expect(qualified).toHaveLength(2);
  expect(qualified.map((a) => a.headline)).toEqual([
    "Ongoing: R1 (minor) radio blackout",
    "Ongoing: G3 (strong) geomagnetic storm",
  ]);
  expect(qualified.find((a) => a.swpcScale === "G")?.tone).toBe("error");
  expect(qualified.find((a) => a.swpcScale === "R")?.tone).toBe("warning");
});

test("qualifies SWPC WAT/WAR alerts in last 24 h with G/S/R >= 1 and suppresses CANCEL serials", () => {
  const alertsRaw = [
    {
      product_id: "WATA20",
      issue_datetime: "2026-12-23 09:00:00.000",
      message:
        "Space Weather Message Code: WATA20\nSerial Number: 101\nIssue Time: 2026 Dec 23 0900 UTC\n\nWATCH: Geomagnetic Storm Category G2 Predicted",
    },
    {
      product_id: "WARK05",
      issue_datetime: "2026-12-23 08:00:00.000",
      message:
        "Space Weather Message Code: WARK05\nSerial Number: 5466\nIssue Time: 2026 Dec 23 0800 UTC\n\nWARNING: Geomagnetic Storm Category G1 Expected",
    },
    {
      product_id: "WARK05",
      issue_datetime: "2026-12-23 08:30:00.000",
      message:
        "Space Weather Message Code: WARK05\nSerial Number: 5467\nIssue Time: 2026 Dec 23 0830 UTC\nCANCEL WARNING: Geomagnetic Storm Category G1 Expected\nCancel Serial Number: 5466",
    },
    {
      product_id: "WARK04",
      issue_datetime: "2026-12-23 10:00:00.000",
      message:
        "Space Weather Message Code: WARK04\nSerial Number: 900\nIssue Time: 2026 Dec 23 1000 UTC\n\nWARNING: Geomagnetic K-index of 4 expected",
    },
    {
      product_id: "WATA20",
      issue_datetime: "2026-12-21 10:00:00.000",
      message:
        "Space Weather Message Code: WATA20\nSerial Number: 99\nIssue Time: 2026 Dec 21 1000 UTC\n\nWATCH: Geomagnetic Storm Category G1 Predicted",
    },
  ];

  const parsed = parseAlerts(alertsRaw);
  expect(parsed).not.toBeNull();
  const qualified = qualifySwpcAlerts(parsed, FIXED_NOW_MS);
  expect(qualified).toHaveLength(1);
  expect(qualified[0]?.headline).toBe("WATCH: Geomagnetic Storm Category G2 Predicted");
  expect(qualified[0]?.level).toBe(2);
  expect(qualified[0]?.kind).toBe("watch");
});

test("enforces GDACS strict string boolean iscurrent === 'true' and Red alert level", () => {
  const geojson = {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: { type: "Point", coordinates: [28.9, 41.0] },
        properties: {
          eventid: 101,
          eventtype: "EQ",
          name: "Red current quake",
          alertlevel: "Red",
          iscurrent: "true",
          fromdate: "2026-12-23T08:00:00Z",
          severitydata: { severitytext: "Magnitude 7.1M, Depth:12km" },
        },
      },
      {
        type: "Feature",
        geometry: { type: "Point", coordinates: [29.0, 41.1] },
        properties: {
          eventid: 102,
          eventtype: "EQ",
          name: "Boolean true quake (must be ignored)",
          alertlevel: "Red",
          iscurrent: true,
          fromdate: "2026-12-23T09:00:00Z",
          severitydata: { severitytext: "Magnitude 7.2M" },
        },
      },
      {
        type: "Feature",
        geometry: { type: "Point", coordinates: [30.0, 41.2] },
        properties: {
          eventid: 103,
          eventtype: "FL",
          name: "Orange current flood",
          alertlevel: "Orange",
          iscurrent: "true",
          fromdate: "2026-12-23T10:00:00Z",
        },
      },
    ],
  };

  const parsed = parseGdacs(geojson);
  expect(Array.isArray(parsed)).toBe(true);
  const fromParsed = qualifyGdacsAlerts(parsed as Exclude<typeof parsed, { status: "error" }>);
  expect(fromParsed).toHaveLength(1);
  expect(fromParsed[0]?.headline).toBe("Red current quake · Magnitude 7.1M, Depth:12km");
  expect(fromParsed[0]?.level).toBe(3);

  // Direct candidate check with boolean true vs string "true"
  const direct = qualifyGdacsAlerts([
    {
      id: "EQ-201",
      name: "Non-string current",
      alert: "Red",
      severity: "M 7.0",
      startedAt: FIXED_NOW_MS,
      updatedAt: null,
      href: "https://www.gdacs.org/",
      iscurrent: true,
    },
    {
      id: "EQ-202",
      name: "String false",
      alert: "Red",
      severity: "M 7.0",
      startedAt: FIXED_NOW_MS,
      updatedAt: null,
      href: "https://www.gdacs.org/",
      iscurrent: "false",
    },
  ]);
  expect(direct).toHaveLength(0);
});

test("qualifies NHC hurricanes and USGS PAGER orange/red quakes, deduplicates same-day scale watches, and orders by level then time", () => {
  const nhc = qualifyNhcAlerts([
    {
      id: "al092026",
      name: "Helene",
      classification: "HU",
      longitude: -84.2,
      latitude: 27.5,
      intensityKt: 115,
      pressureMb: 952,
      movementDegrees: 15,
      movementMph: 16,
      updatedAt: FIXED_NOW_MS - 3_600_000,
      advisoryUrl: "https://www.nhc.noaa.gov/text/MIATCPAT4.shtml",
      forecastUrl: null,
    },
    {
      id: "al102026",
      name: "Isaac",
      classification: "TS",
      longitude: -50.0,
      latitude: 18.0,
      intensityKt: 55,
      pressureMb: 996,
      movementDegrees: 280,
      movementMph: 12,
      updatedAt: FIXED_NOW_MS - 1_800_000,
      advisoryUrl: null,
      forecastUrl: null,
    },
  ]);
  expect(nhc).toHaveLength(1);
  expect(nhc[0]?.headline).toBe("Helene: hurricane, 115 kt");
  expect(nhc[0]?.level).toBe(2);

  const usgs = qualifyUsgsAlerts(
    [
      {
        id: "us1",
        title: "M 6.9 - 40 km W of Coquimbo, Chile",
        longitude: -71.7,
        latitude: -30.0,
        depthKm: 25,
        magnitude: 6.9,
        magnitudeType: "mww",
        place: "40 km W of Coquimbo, Chile",
        time: FIXED_NOW_MS - 1_200_000,
        href: "https://earthquake.usgs.gov/earthquakes/eventpage/us1",
        alert: "orange",
        tsunami: false,
        felt: 120,
      },
      {
        id: "us2",
        title: "M 6.1 - Yellow PAGER",
        longitude: 0,
        latitude: 0,
        depthKm: 10,
        magnitude: 6.1,
        magnitudeType: "mww",
        place: "Mid-Atlantic Ridge",
        time: FIXED_NOW_MS - 600_000,
        href: "https://earthquake.usgs.gov/earthquakes/eventpage/us2",
        alert: "yellow",
        tsunami: false,
        felt: null,
      },
    ],
    FIXED_NOW_MS,
  );
  expect(usgs).toHaveLength(1);
  expect(usgs[0]?.headline).toBe("M 6.9 - 40 km W of Coquimbo, Chile · PAGER orange");

  // Same-day G2 ongoing suppresses same-day G1/G2 watch, but keeps WARNING and keeps tomorrow's watch
  const swpcAlerts = parseAlerts([
    {
      product_id: "WATA20",
      issue_datetime: "2026-12-23 06:00:00.000",
      message:
        "Space Weather Message Code: WATA20\nSerial Number: 200\n\nWATCH: Geomagnetic Storm Category G1 Predicted\nHighest Storm Level Predicted by Day:\nDec 23  G1 (Minor)",
    },
    {
      product_id: "WATA20",
      issue_datetime: "2026-12-23 07:00:00.000",
      message:
        "Space Weather Message Code: WATA20\nSerial Number: 201\n\nWATCH: Geomagnetic Storm Category G1 Predicted\nHighest Storm Level Predicted by Day:\nDec 24  G1 (Minor)",
    },
  ]);

  const combined = buildOverviewAlerts({
    nowMs: FIXED_NOW_MS,
    swpcCurrentScales: {
      at: Date.parse("2026-12-23T00:00:00Z"),
      levels: { R: 0, S: 0, G: 2 },
      texts: { R: "none", S: "none", G: "moderate" },
      probabilities: { radioMinor: null, radioMajor: null, radiation: null },
    },
    swpcAlerts,
    nhcStorms: [
      {
        id: "al092026",
        name: "Helene",
        classification: "HU",
        longitude: -84.2,
        latitude: 27.5,
        intensityKt: 115,
        pressureMb: 952,
        movementDegrees: 15,
        movementMph: 16,
        updatedAt: FIXED_NOW_MS - 1_000,
        advisoryUrl: null,
        forecastUrl: null,
      },
    ],
    usgsSignificantQuakes: [
      {
        id: "us-red",
        title: "M 7.4 - Kermadec Islands",
        longitude: -177.5,
        latitude: -30.2,
        depthKm: 32,
        magnitude: 7.4,
        magnitudeType: "mww",
        place: "Kermadec Islands",
        time: FIXED_NOW_MS - 7_200_000,
        href: "https://earthquake.usgs.gov/earthquakes/eventpage/us-red",
        alert: "red",
        tsunami: true,
        felt: 50,
      },
    ],
  });

  // Serial 200 (Dec 23 G1 watch) suppressed by Ongoing G2 on Dec 23; Serial 201 (Dec 24 G1 watch) kept!
  expect(combined.map((a) => a.id)).toEqual([
    "usgs:us-red:red", // level 3
    "nhc:al092026", // level 2, newer issuedAt
    "swpc-scale:G:2:2026-12-23", // level 2, older issuedAt
    "swpc-alert:WATA20:201", // level 1
  ]);
  expect(deduplicateAndSortAlerts([])).toEqual([]);
});

test("matches USNO Full Moon oracle on 2026-12-24 at 01:28 UTC within ±2 minutes", () => {
  const oracleUtcMs = Date.parse("2026-12-24T01:28:00Z");
  const moonItems = buildMoonPhaseTimelineItems(FIXED_NOW_MS);
  const fullMoon = moonItems.find((item) => item.title === "Full Moon");
  expect(fullMoon).toBeDefined();

  const computedMs = Date.parse(fullMoon!.at);
  const diffMs = Math.abs(computedMs - oracleUtcMs);
  expect(diffMs).toBeLessThanOrEqual(2 * 60_000);
});

test("enforces timeline window clipping (-24 h to +7 d) and per-source caps", () => {
  // Launches: hero Communications launch + allowlisted Human Exploration launches, capped at 5
  const rawLaunches = parseLaunchList(
    ll2Page([
      makeLaunch({
        id: "hero-comm",
        name: "Falcon 9 | Starlink Hero",
        status: ll2Statuses.go,
        net: new Date(FIXED_NOW_MS + 3_600_000).toISOString(),
        mission: { name: "Starlink Hero", description: null, type: "Communications", orbit: null },
      }),
      makeLaunch({
        id: "other-comm-ignored",
        name: "Falcon 9 | Starlink Later",
        status: ll2Statuses.go,
        net: new Date(FIXED_NOW_MS + 2 * 3_600_000).toISOString(),
        mission: { name: "Starlink Later", description: null, type: "Communications", orbit: null },
      }),
      ...Array.from({ length: 6 }, (_, i) =>
        makeLaunch({
          id: `science-${i}`,
          name: `Rocket | Science Mission ${i}`,
          status: ll2Statuses.go,
          net: new Date(FIXED_NOW_MS + (i + 3) * 3_600_000).toISOString(),
          mission: { name: `Science ${i}`, description: null, type: "Planetary Science", orbit: null },
        }),
      ),
      makeLaunch({
        id: "outside-window",
        name: "Rocket | Too Far Ahead",
        status: ll2Statuses.go,
        net: new Date(FIXED_NOW_MS + 9 * 86_400_000).toISOString(),
        mission: { name: "Far", description: null, type: "Human Exploration", orbit: null },
      }),
    ]),
  );
  expect(Array.isArray(rawLaunches)).toBe(true);
  const launchItems = buildLaunchTimelineItems(
    rawLaunches as Exclude<typeof rawLaunches, { status: "error" }>,
    FIXED_NOW_MS,
  );
  expect(launchItems).toHaveLength(5);
  expect(launchItems.some((item) => item.id === "ll2-launch:hero-comm")).toBe(true);
  expect(launchItems.some((item) => item.id === "ll2-launch:other-comm-ignored")).toBe(false);
  expect(launchItems.some((item) => item.id === "ll2-launch:outside-window")).toBe(false);

  // Events: clips Boeing Starliner-1 Docking in 2027-01-31 (outside +7d)
  const parsedEvents = parseSpaceflightEvents(upcomingEventsFixture);
  expect(Array.isArray(parsedEvents)).toBe(true);
  const eventItems = buildEventTimelineItems(
    parsedEvents as Exclude<typeof parsedEvents, { status: "error" }>,
    FIXED_NOW_MS,
  );
  expect(eventItems.map((e) => e.title)).toEqual([
    "Crew-13 Crew Dragon Relocation",
    "Solar Orbiter Venus Flyby",
  ]);

  // JPL CAD: filters dist <= 5 LD and caps at 5
  const cadParsed = parseCadResponse({
    signature: { version: "1.5", source: "NASA/JPL SBDB Close Approach Data API" },
    count: "2",
    fields: ["des", "orbit_id", "jd", "cd", "dist", "dist_min", "dist_max", "v_rel", "v_inf", "t_sigma_f", "h", "diameter", "diameter_sigma", "fullname"],
    data: [
      ["2026 YP", "1", "2461402.9", "2026-Dec-27 10:02", "0.00362", "0.00360", "0.00364", "9.12", "9.05", "< 00:01", "25.4", null, null, "  (2026 YP)"],
      ["2026 FAR", "2", "2461403.9", "2026-Dec-28 10:02", "0.01800", "0.01790", "0.01810", "11.0", "10.9", "< 00:01", "23.1", null, null, "  (2026 FAR)"],
    ],
  });
  expect("ok" in cadParsed && cadParsed.ok).toBe(true);
  if ("ok" in cadParsed) {
    const cadItems = buildCadTimelineItems(cadParsed.data, FIXED_NOW_MS);
    expect(cadItems).toHaveLength(1);
    expect(cadItems[0]?.title).toBe("2026 YP");
  }

  // SOCRATES: cap 1 after >= 0.5 km/s filter
  const socratesItems = buildSocratesTimelineItems(
    [
      {
        primary: { id: 1, name: "FORMATION A", status: "+" },
        secondary: { id: 2, name: "FORMATION B", status: "+" },
        tca: FIXED_NOW_MS + 3_600_000,
        rangeKm: 0.002,
        relativeSpeedKmS: 0.1,
        maxProbability: 1e-3,
        dilutionKm: 0.1,
      },
      {
        primary: { id: 10, name: "STARLINK-1001", status: "+" },
        secondary: { id: 20, name: "COSMOS 2251 DEB", status: "-" },
        tca: FIXED_NOW_MS + 7_200_000,
        rangeKm: 0.009,
        relativeSpeedKmS: 14.3,
        maxProbability: 2.1e-4,
        dilutionKm: 0.05,
      },
      {
        primary: { id: 30, name: "OTHER SAT", status: "+" },
        secondary: { id: 40, name: "OTHER DEB", status: "-" },
        tca: FIXED_NOW_MS + 10_800_000,
        rangeKm: 0.05,
        relativeSpeedKmS: 11.2,
        maxProbability: 1e-5,
        dilutionKm: 0.2,
      },
    ],
    FIXED_NOW_MS,
  );
  expect(socratesItems).toHaveLength(1);
  expect(socratesItems[0]?.detail).toContain("9 m · 14.3 km/s");

  // SWPC Kp forecast: predicted G1+ episodes capped at 2
  const kpItems = buildKpForecastTimelineItems(
    [
      { at: FIXED_NOW_MS, kp: 5.0, kind: "estimated", scale: "G1" },
      { at: FIXED_NOW_MS + 3 * 3_600_000, kp: 4.67, kind: "predicted", scale: "G1" },
      { at: FIXED_NOW_MS + 6 * 3_600_000, kp: 5.0, kind: "predicted", scale: "G1" },
      { at: FIXED_NOW_MS + 9 * 3_600_000, kp: 2.33, kind: "predicted", scale: null },
      { at: FIXED_NOW_MS + 12 * 3_600_000, kp: 6.0, kind: "predicted", scale: "G2" },
      { at: FIXED_NOW_MS + 15 * 3_600_000, kp: 2.0, kind: "predicted", scale: null },
      { at: FIXED_NOW_MS + 18 * 3_600_000, kp: 5.0, kind: "predicted", scale: "G1" },
    ],
    FIXED_NOW_MS,
  );
  expect(kpItems).toHaveLength(2);
  expect(kpItems.map((i) => i.title)).toEqual([
    "G1 storm conditions forecast",
    "G2 storm conditions forecast",
  ]);

  // GDACS & USGS caps (3 each, past 24 h only)
  const gdacsItems = buildGdacsTimelineItems(
    Array.from({ length: 5 }, (_, i) => ({
      id: `EQ-${i}`,
      type: "EQ" as const,
      name: `Event ${i}`,
      alert: i % 2 === 0 ? ("Red" as const) : ("Orange" as const),
      longitude: 0,
      latitude: 0,
      severity: "M 6.0",
      startedAt: FIXED_NOW_MS - (i + 1) * 3_600_000,
      endedAt: null,
      updatedAt: null,
      href: "https://www.gdacs.org/",
    })),
    FIXED_NOW_MS,
  );
  expect(gdacsItems).toHaveLength(3);

  const usgsItems = buildUsgsTimelineItems(
    Array.from({ length: 5 }, (_, i) => ({
      id: `q-${i}`,
      longitude: 0,
      latitude: 0,
      depthKm: 12,
      magnitude: 6.0 + i * 0.2,
      magnitudeType: "mww",
      place: `Region ${i}`,
      time: FIXED_NOW_MS - (i + 1) * 3_600_000,
      href: "https://earthquake.usgs.gov/",
      alert: null,
      tsunami: false,
      felt: null,
    })),
    FIXED_NOW_MS,
  );
  expect(usgsItems).toHaveLength(3);

  // Meteor showers: Quadrantids peak 2027-01-04 appears when now is 2026-12-30
  const showersNearNewYear = buildMeteorShowerTimelineItems(Date.parse("2026-12-30T00:00:00Z"));
  expect(showersNearNewYear.map((s) => s.title)).toEqual(["Quadrantids peak"]);

  // Global eclipses: August 2, 2027 total solar eclipse appears in window around 2027-07-29
  const eclipsesAug2027 = buildGlobalEclipseTimelineItems(Date.parse("2027-07-29T00:00:00Z"));
  expect(eclipsesAug2027.some((e) => e.title.toLowerCase().includes("solar eclipse"))).toBe(true);
});

test("parses and clamps /wall query parameters with safe defaults", () => {
  expect(parseWallIntervalParam(undefined)).toBeNull();
  expect(parseWallIntervalParam("invalid")).toBeNull();
  expect(parseWallIntervalParam("-10")).toBeNull();
  expect(parseWallIntervalParam("0")).toBeNull();
  expect(parseWallIntervalParam("5")).toBe(20);
  expect(parseWallIntervalParam("60")).toBe(60);
  expect(parseWallIntervalParam("900")).toBe(300);

  expect(parseWallScenesParam(undefined)).toEqual([
    "overview",
    "orbit",
    "earth",
    "sun",
    "near-earth",
    "deep-space",
    "launches-crew",
    "sky",
  ]);
  expect(parseWallScenesParam("sun,orbit,sun")).toEqual(["sun", "orbit"]);
  expect(parseWallScenesParam("bogus,unknown")).toEqual([
    "overview",
    "orbit",
    "earth",
    "sun",
    "near-earth",
    "deep-space",
    "launches-crew",
    "sky",
  ]);

  const defaultConfig = resolveWallConfig({});
  expect(defaultConfig.scenes.find((s) => s.slug === "overview")?.durationSeconds).toBe(45);
  expect(defaultConfig.scenes.find((s) => s.slug === "orbit")?.durationSeconds).toBe(60);
  expect(defaultConfig.scenes.find((s) => s.slug === "earth")?.durationSeconds).toBe(60);

  const customConfig = resolveWallConfig({ interval: "15", scenes: "earth,sky" });
  expect(customConfig.scenes).toEqual([
    { slug: "earth", durationSeconds: 20 },
    { slug: "sky", durationSeconds: 20 },
  ]);
});
