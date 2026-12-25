import { expect, test } from "@playwright/test";
import {
  formatAstronautNamesHeading,
  groupAstronautsByAgency,
  parseAstronautsInSpace,
} from "../../lib/sources/ll2/astronauts";
import {
  computeLl2HourlyRequests,
  LL2_MAX_REQUESTS_PER_HOUR,
  ll2Endpoints,
} from "../../lib/sources/ll2/budget";
import { buildCountdownModel } from "../../lib/sources/ll2/countdown";
import {
  classifyLaunchStatus,
  formatPrecisionDisplay,
} from "../../lib/sources/ll2/enums";
import { parseSpaceflightEvents } from "../../lib/sources/ll2/events";
import {
  mergeDetailedHero,
  parseLaunchList,
  readYearToDateAttempts,
  selectHeroLaunch,
} from "../../lib/sources/ll2/launches";
import {
  formatCrewHeadline,
  formatStationBreakdown,
  parseStations,
  totalOnboardCrew,
} from "../../lib/sources/ll2/stations";
import {
  activeStationsFixture,
  astronautsInSpaceFixture,
  detailedNextLaunch,
  ll2Page,
  ll2Precisions,
  ll2Statuses,
  makeLaunch,
  monthPrecisionLaunch,
  pastNetStillGoLaunch,
  recentLaunchesFixture,
  upcomingEventsFixture,
  upcomingInFlightThenGo,
} from "../fixtures/ll2/example";

const fixedNow = Date.parse("2026-12-20T06:27:19Z");

test("AC-LNC-01 and all 17 precision ids format honestly without fake seconds", () => {
  const monthDisplay = formatPrecisionDisplay(
    "2027-01-01T00:00:00Z",
    ll2Precisions.month,
    "TBD",
    fixedNow,
  );
  expect(monthDisplay.primary).toBe("NET January 2027");
  expect(monthDisplay.hasCountdown).toBe(false);
  expect(monthDisplay.showExactTimestamps).toBe(false);

  const exactNet = "2026-12-20T20:59:29Z";
  expect(formatPrecisionDisplay(exactNet, ll2Precisions.second, "Go", fixedNow).primary).toBe("T − 14:32:10");
  expect(formatPrecisionDisplay(exactNet, ll2Precisions.minute, "Go", fixedNow).primary).toBe("T − 14:32:10");

  // TBD, TBC, and Hold suppress seconds and note date confirmation
  for (const status of ["TBD", "TBC", "Hold"]) {
    const held = formatPrecisionDisplay(exactNet, ll2Precisions.second, status, fixedNow);
    expect(held.primary).toBe("T − 14:32");
    expect(held.confirmDateNote).toBe(true);
  }

  expect(formatPrecisionDisplay("2026-12-20T12:15:00Z", ll2Precisions.hour, "Go", fixedNow).primary).toBe("T − about 6 h");
  expect(formatPrecisionDisplay("2026-12-21T09:00:00Z", ll2Precisions.morning, "Go", fixedNow).primary).toBe("Morning of Dec 21, 2026");
  expect(formatPrecisionDisplay("2026-12-21T15:00:00Z", ll2Precisions.afternoon, "Go", fixedNow).primary).toBe("Afternoon of Dec 21, 2026");
  expect(formatPrecisionDisplay("2026-12-23T00:00:00Z", ll2Precisions.day, "Go", fixedNow).primary).toBe("NET Dec 23, 2026 · in 3 days");
  expect(formatPrecisionDisplay("2026-12-21T00:00:00Z", ll2Precisions.week, "Go", fixedNow).primary).toBe("NET week of Dec 21, 2026");
  expect(formatPrecisionDisplay("2027-02-01T00:00:00Z", ll2Precisions.q1, "Go", fixedNow).primary).toBe("NET Q1 2027");
  expect(formatPrecisionDisplay("2027-05-01T00:00:00Z", ll2Precisions.q2, "Go", fixedNow).primary).toBe("NET Q2 2027");
  expect(formatPrecisionDisplay("2027-08-01T00:00:00Z", ll2Precisions.q3, "Go", fixedNow).primary).toBe("NET Q3 2027");
  expect(formatPrecisionDisplay("2027-11-01T00:00:00Z", ll2Precisions.q4, "Go", fixedNow).primary).toBe("NET Q4 2027");
  expect(formatPrecisionDisplay("2027-03-01T00:00:00Z", ll2Precisions.h1, "Go", fixedNow).primary).toBe("NET H1 2027");
  expect(formatPrecisionDisplay("2027-09-01T00:00:00Z", ll2Precisions.h2, "Go", fixedNow).primary).toBe("NET H2 2027");
  expect(formatPrecisionDisplay("2027-01-01T00:00:00Z", ll2Precisions.year, "Go", fixedNow).primary).toBe("NET 2027");
  expect(formatPrecisionDisplay("2027-10-01T00:00:00Z", ll2Precisions.fiscalYear, "Go", fixedNow).primary).toBe("NET FY 2027");
  expect(formatPrecisionDisplay("2028-01-01T00:00:00Z", ll2Precisions.decade, "Go", fixedNow).primary).toBe("NET 2020s");

  // Unknown precision id or mismatched abbrev falls back to verbatim name with no countdown
  const unknown = formatPrecisionDisplay(
    "2027-06-01T00:00:00Z",
    { id: 99, name: "Late Summer Window", abbrev: "LSW" },
    "Go",
    fixedNow,
  );
  expect(unknown.primary).toBe("Late Summer Window");
  expect(unknown.hasCountdown).toBe(false);

  const mismatched = formatPrecisionDisplay(
    "2027-06-01T00:00:00Z",
    { id: 0, name: "Changed Precision", abbrev: "WRONG" },
    "Go",
    fixedNow,
  );
  expect(mismatched.primary).toBe("Changed Precision");
  expect(mismatched.hasCountdown).toBe(false);
});

test("AC-LNC-05: past T-0 while still Go never renders negative countdown numbers", () => {
  const launch = pastNetStillGoLaunch(fixedNow);
  const display = formatPrecisionDisplay(launch.net, launch.net_precision, launch.status.abbrev, fixedNow);
  expect(display.primary).toBe("Launch time reached · awaiting update");
});

test("classifies all 9 launch statuses and AC-LNC-06 skips In Flight for hero selection", () => {
  expect(classifyLaunchStatus(ll2Statuses.go).heroEligible).toBe(true);
  expect(classifyLaunchStatus(ll2Statuses.tbd).heroEligible).toBe(true);
  expect(classifyLaunchStatus(ll2Statuses.tbc).heroEligible).toBe(true);
  expect(classifyLaunchStatus(ll2Statuses.hold).heroEligible).toBe(true);
  expect(classifyLaunchStatus(ll2Statuses.inFlight).heroEligible).toBe(false);
  expect(classifyLaunchStatus(ll2Statuses.deployed).heroEligible).toBe(false);
  expect(classifyLaunchStatus(ll2Statuses.success).heroEligible).toBe(false);
  expect(classifyLaunchStatus(ll2Statuses.failure).heroEligible).toBe(false);
  expect(classifyLaunchStatus(ll2Statuses.partialFailure).heroEligible).toBe(false);
  expect(classifyLaunchStatus({ id: 1, name: "Unexpected", abbrev: "WRONG" }).heroEligible).toBe(false);

  const now = Date.parse("2026-12-24T06:27:19Z");
  const parsed = parseLaunchList(upcomingInFlightThenGo(now));
  expect(Array.isArray(parsed)).toBe(true);
  if (!Array.isArray(parsed)) return;

  const hero = selectHeroLaunch(parsed, now);
  expect(hero?.id).toBe("launch-starlink-15-21");
  expect(hero?.title).toBe("Starlink Group 15-21");

  // Also skips launches whose net is more than 2 hours in the past
  const staleGo = parseLaunchList(ll2Page([
    makeLaunch({ id: "too-old", net: new Date(now - 3 * 3_600_000).toISOString(), status: ll2Statuses.go }),
  ]));
  expect(Array.isArray(staleGo)).toBe(true);
  if (Array.isArray(staleGo)) {
    expect(selectHeroLaunch(staleGo, now)).toBeNull();
  }
});

test("handles null mission, merges matching detailed webcasts, and reads year-to-date launch count", () => {
  const nullMissionList = parseLaunchList(ll2Page([
    makeLaunch({ id: "null-mission", mission: null, probability: -1, weather_concerns: "   " }),
    monthPrecisionLaunch,
  ]));
  expect(Array.isArray(nullMissionList)).toBe(true);
  if (!Array.isArray(nullMissionList)) return;

  expect(nullMissionList[0].mission).toBeNull();
  expect(nullMissionList[0].probability).toBeNull();
  expect(nullMissionList[0].weatherConcerns).toBeNull();

  const detailed = parseLaunchList(detailedNextLaunch({ id: "null-mission" }));
  expect(Array.isArray(detailed)).toBe(true);
  if (Array.isArray(detailed)) {
    const merged = mergeDetailedHero(nullMissionList[0], detailed);
    expect(merged.vidUrls).toHaveLength(1);
    expect(merged.vidUrls[0].url).toBe("https://www.youtube.com/watch?v=starlink1521");

    // Non-matching detailed launch id does not attach wrong webcast URLs
    const unmatched = mergeDetailedHero(nullMissionList[1], detailed);
    expect(unmatched.vidUrls).toHaveLength(0);
  }

  const recent = parseLaunchList(recentLaunchesFixture);
  expect(Array.isArray(recent)).toBe(true);
  if (Array.isArray(recent)) {
    expect(readYearToDateAttempts(recent)).toEqual({ year: 2026, count: 283 });
    expect(recent[1].failReason).toContain("Flight termination system");
  }
});

test("AC-LNC-02 and AC-LNC-03: filters non-humans/deceased and discloses station vs astronaut count difference", () => {
  const stations = parseStations(activeStationsFixture);
  expect(Array.isArray(stations)).toBe(true);
  if (!Array.isArray(stations)) return;

  expect(totalOnboardCrew(stations)).toBe(13);
  expect(formatCrewHeadline(stations)).toBe("13 people aboard two stations");
  expect(formatStationBreakdown(stations)).toBe("ISS 7 · Tiangong 6");
  expect(stations[0]).toEqual({
    name: "International Space Station",
    shortName: "ISS",
    status: "Active",
    onboardCrew: 7,
    expeditions: ["Expedition 75"],
    dockedVehicles: 6,
  });

  const astronauts = parseAstronautsInSpace(astronautsInSpaceFixture);
  expect(Array.isArray(astronauts)).toBe(true);
  if (!Array.isArray(astronauts)) return;

  expect(astronauts).toHaveLength(10);
  expect(astronauts.map((a) => a.name)).not.toContain("Starman");
  expect(astronauts.map((a) => a.name)).not.toContain("Laika");
  expect(formatAstronautNamesHeading(astronauts.length, totalOnboardCrew(stations))).toBe(
    "Names (10 of 13 listed by Launch Library 2)",
  );

  const groups = groupAstronautsByAgency(astronauts);
  expect(groups.map((g) => `${g.agency}:${g.members.length}`)).toEqual([
    "NASA:3",
    "CSA:1",
    "RFSA:3",
    "CNSA:3",
  ]);
});

test("parses upcoming spaceflight events and rejects malformed LL2 payloads as schema errors", () => {
  const events = parseSpaceflightEvents(upcomingEventsFixture);
  expect(Array.isArray(events)).toBe(true);
  if (Array.isArray(events)) {
    expect(events).toHaveLength(3);
    expect(events[0].name).toBe("Crew-13 Crew Dragon Relocation");
    expect(events[0].type).toBe("Spacecraft Relocation");
    expect(events[0].vidUrls).toHaveLength(1);
    expect(events[1].type).toBe("Flyby");
  }

  const badStation = parseStations(ll2Page([{ name: "Broken", status: { name: "Active" }, onboard_crew: "7", docked_vehicles: 2 }]));
  expect("status" in badStation && badStation.status === "error" && badStation.kind === "schema").toBe(true);
});

test("enforces the LL2 steady-state request budget at or below 8 requests per hour", () => {
  expect(Object.keys(ll2Endpoints)).toHaveLength(6);
  const hourly = computeLl2HourlyRequests(ll2Endpoints);
  expect(hourly).toBe(8);
  expect(hourly).toBeLessThanOrEqual(LL2_MAX_REQUESTS_PER_HOUR);
});

test("builds Countdown branches with a fake clock for exact, hour, held, past T-0, and coarse precisions", () => {
  const net = "2026-12-20T20:59:29Z";

  const exact = buildCountdownModel({
    net,
    precisionId: 0,
    statusAbbrev: "Go",
    nowMs: fixedNow,
    includeLocalTime: true,
    localTimeZone: "America/Los_Angeles",
  });
  expect(exact.display.primary).toBe("T − 14:32:10");
  expect(exact.ticksEveryMs).toBe(1_000);
  expect(exact.utcScheduleLine).toBe("Dec 20, 2026 · 20:59:29 UTC");
  expect(exact.localTimeText).toContain("your time:");
  expect(exact.accessibleScheduleLabel).toBe("Launch scheduled for Dec 20, 2026 at 20:59 UTC");
  expect(exact.confirmNoteText).toBeNull();

  const held = buildCountdownModel({
    net,
    precisionId: 1,
    statusAbbrev: "Hold",
    nowMs: fixedNow,
  });
  expect(held.display.primary).toBe("T − 14:32");
  expect(held.ticksEveryMs).toBe(15_000);
  expect(held.utcScheduleLine).toBe("Dec 20, 2026 · 20:59 UTC");
  expect(held.confirmNoteText).toBe("Date to be confirmed");

  const approxHour = buildCountdownModel({
    net: "2026-12-20T12:10:00Z",
    precisionId: 2,
    statusAbbrev: "Go",
    nowMs: fixedNow,
  });
  expect(approxHour.display.primary).toBe("T − about 6 h");
  expect(approxHour.ticksEveryMs).toBe(60_000);
  expect(approxHour.utcScheduleLine).toBe("Dec 20, 2026 · 12:00 UTC (approx.)");

  const reached = buildCountdownModel({
    net: "2026-12-20T06:20:00Z",
    precisionId: 0,
    statusAbbrev: "Go",
    nowMs: fixedNow,
  });
  expect(reached.display.primary).toBe("Launch time reached · awaiting update");
  expect(reached.ticksEveryMs).toBeNull();

  const month = buildCountdownModel({
    net: "2027-01-01T00:00:00Z",
    precisionId: 7,
    statusAbbrev: "TBD",
    nowMs: fixedNow,
  });
  expect(month.display.primary).toBe("NET January 2027");
  expect(month.ticksEveryMs).toBeNull();
  expect(month.utcScheduleLine).toBeNull();
  expect(month.confirmNoteText).toBe("Date to be confirmed");
});

