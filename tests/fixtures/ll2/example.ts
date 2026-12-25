export function ll2Page<T>(results: T[], count = results.length) {
  return { count, next: null, previous: null, results };
}

export const ll2Statuses = {
  go: { id: 1, name: "Go for Launch", abbrev: "Go", description: "Current T-0 confirmed by official or reliable sources." },
  tbd: { id: 2, name: "To Be Determined", abbrev: "TBD", description: "Current date is a placeholder or rough estimation." },
  success: { id: 3, name: "Launch Successful", abbrev: "Success", description: "The launch vehicle successfully inserted its payload(s)." },
  failure: { id: 4, name: "Launch Failure", abbrev: "Failure", description: "The launch vehicle did not reach orbit." },
  hold: { id: 5, name: "On Hold", abbrev: "Hold", description: "The countdown has been paused." },
  inFlight: { id: 6, name: "Launch in Flight", abbrev: "In Flight", description: "The launch vehicle has lifted off." },
  partialFailure: { id: 7, name: "Launch was a Partial Failure", abbrev: "Partial Failure", description: "Payload did not reach targeted orbit." },
  tbc: { id: 8, name: "To Be Confirmed", abbrev: "TBC", description: "Awaiting official confirmation." },
  deployed: { id: 9, name: "Payload Deployed", abbrev: "Deployed", description: "Payload deployed." },
} as const;

export const ll2Precisions = {
  second: { id: 0, name: "Second", abbrev: "SEC" },
  minute: { id: 1, name: "Minute", abbrev: "MIN" },
  hour: { id: 2, name: "Hour", abbrev: "HR" },
  morning: { id: 3, name: "Morning", abbrev: "AM" },
  afternoon: { id: 4, name: "Afternoon", abbrev: "PM" },
  day: { id: 5, name: "Day", abbrev: "DAY" },
  week: { id: 6, name: "Week", abbrev: "WK" },
  month: { id: 7, name: "Month", abbrev: "M" },
  q1: { id: 8, name: "Quarter 1", abbrev: "Q1" },
  q2: { id: 9, name: "Quarter 2", abbrev: "Q2" },
  q3: { id: 10, name: "Quarter 3", abbrev: "Q3" },
  q4: { id: 11, name: "Quarter 4", abbrev: "Q4" },
  h1: { id: 12, name: "Year Half 1", abbrev: "H1" },
  h2: { id: 13, name: "Year Half 2", abbrev: "H2" },
  year: { id: 14, name: "Year", abbrev: "Y" },
  fiscalYear: { id: 15, name: "Fiscal Year", abbrev: "FY" },
  decade: { id: 16, name: "Decade", abbrev: "DEC" },
} as const;

export function makeLaunch(overrides: Record<string, unknown> = {}) {
  return {
    id: "launch-starlink-15-21",
    url: "https://ll.thespacedevs.com/2.3.0/launches/launch-starlink-15-21/",
    name: "Falcon 9 Block 5 | Starlink Group 15-21",
    slug: "falcon-9-block-5-starlink-group-15-21",
    status: ll2Statuses.go,
    last_updated: "2026-12-23T05:31:00Z",
    net: "2026-12-24T20:59:29Z",
    net_precision: ll2Precisions.second,
    window_start: "2026-12-24T20:59:00Z",
    window_end: "2026-12-24T21:29:00Z",
    image: {
      image_url: "/assets/mission-patches/launches-crew.webp",
      thumbnail_url: "/assets/mission-patches/launches-crew.webp",
      credit: "SpaceX",
      license: {
        name: "CC BY-NC 2.0",
        link: "https://creativecommons.org/licenses/by-nc/2.0/",
      },
    },
    probability: 85,
    weather_concerns: "Cumulus Cloud Rule",
    failreason: null,
    launch_service_provider: { id: 121, name: "SpaceX", abbrev: "SpX" },
    rocket: {
      configuration: {
        name: "Falcon 9",
        full_name: "Falcon 9 Block 5",
        variant: "Block 5",
      },
    },
    mission: {
      name: "Starlink Group 15-21",
      description: "A batch of satellites for the Starlink mega-constellation.",
      type: "Communications",
      orbit: { name: "Low Earth Orbit", abbrev: "LEO" },
    },
    pad: {
      name: "Space Launch Complex 40",
      latitude: 28.56194122,
      longitude: -80.57735736,
      location: { name: "Cape Canaveral SFS, FL, USA" },
    },
    webcast_live: false,
    orbital_launch_attempt_count_year: 284,
    ...overrides,
  };
}

export function upcomingInFlightThenGo(nowMs = Date.parse("2026-12-24T06:27:19Z")) {
  const inFlightNet = new Date(nowMs - 15 * 60_000).toISOString();
  const goNet = new Date(nowMs + (14 * 3600 + 32 * 60 + 10) * 1_000).toISOString();
  const windowEnd = new Date(nowMs + (15 * 3600 + 2 * 60 + 10) * 1_000).toISOString();
  return ll2Page([
    makeLaunch({
      id: "launch-amazon-leo-04",
      name: "Falcon 9 Block 5 | Amazon Leo (LF-04)",
      status: ll2Statuses.inFlight,
      net: inFlightNet,
      window_start: inFlightNet,
      window_end: inFlightNet,
    }),
    makeLaunch({
      id: "launch-starlink-15-21",
      name: "Falcon 9 Block 5 | Starlink Group 15-21",
      status: ll2Statuses.go,
      net: goNet,
      window_start: goNet,
      window_end: windowEnd,
    }),
  ]);
}

export function detailedNextLaunch(overrides: Record<string, unknown> = {}) {
  return ll2Page([
    makeLaunch({
      vid_urls: [
        {
          priority: 10,
          source: "youtube.com",
          publisher: "SpaceX",
          title: "Starlink Mission Webcast",
          url: "https://www.youtube.com/watch?v=starlink1521",
          live: false,
        },
      ],
      ...overrides,
    }),
  ]);
}

export const monthPrecisionLaunch = makeLaunch({
  id: "launch-new-glenn-2",
  name: "New Glenn | Blue Ring Pathfinder 2",
  status: ll2Statuses.tbd,
  net: "2027-01-01T00:00:00Z",
  net_precision: ll2Precisions.month,
  window_start: "2027-01-01T00:00:00Z",
  window_end: "2027-01-31T23:59:59Z",
  probability: null,
  weather_concerns: null,
  launch_service_provider: { id: 141, name: "Blue Origin", abbrev: "BO" },
  rocket: { configuration: { name: "New Glenn", full_name: "New Glenn" } },
});

export function pastNetStillGoLaunch(nowMs = Date.now()) {
  const net = new Date(nowMs - 5 * 60_000).toISOString();
  return makeLaunch({
    id: "launch-awaiting-liftoff",
    name: "Electron | Owl The Way Up",
    status: ll2Statuses.go,
    net,
    net_precision: ll2Precisions.second,
    window_start: net,
    window_end: new Date(nowMs + 25 * 60_000).toISOString(),
  });
}

export const recentLaunchesFixture = ll2Page([
  makeLaunch({
    id: "recent-1",
    name: "Falcon 9 Block 5 | NROL-149",
    status: ll2Statuses.success,
    net: "2026-12-22T14:10:00Z",
    orbital_launch_attempt_count_year: 283,
    failreason: null,
  }),
  makeLaunch({
    id: "recent-2",
    name: "Kairos | Flight 3",
    status: ll2Statuses.failure,
    net: "2026-12-18T02:00:00Z",
    launch_service_provider: { id: 1020, name: "Space One", abbrev: "SO" },
    rocket: { configuration: { name: "Kairos", full_name: "Kairos" } },
    orbital_launch_attempt_count_year: 280,
    failreason: "Flight termination system triggered during first-stage burn.",
  }),
  makeLaunch({
    id: "recent-3",
    name: "Hyperbola-1 | Commercial Ride",
    status: ll2Statuses.partialFailure,
    net: "2026-12-15T07:30:00Z",
    launch_service_provider: { id: 274, name: "i-Space", abbrev: "iSpace" },
    rocket: { configuration: { name: "Hyperbola-1", full_name: "Hyperbola-1" } },
    orbital_launch_attempt_count_year: 278,
    failreason: "Upper stage placed payload into a lower-than-planned orbit.",
  }),
]);

export const activeStationsFixture = ll2Page([
  {
    id: 4,
    url: "https://ll.thespacedevs.com/2.3.0/space_stations/4/",
    name: "International Space Station",
    status: { id: 1, name: "Active" },
    orbit: "Low Earth Orbit",
    onboard_crew: 7,
    docked_vehicles: 6,
    active_expeditions: [
      { id: 175, url: "https://ll.thespacedevs.com/2.3.0/expeditions/175/", name: "Expedition 75", start: "2026-09-15T00:00:00Z", end: null },
    ],
  },
  {
    id: 19,
    url: "https://ll.thespacedevs.com/2.3.0/space_stations/19/",
    name: "Tiangong space station",
    status: { id: 1, name: "Active" },
    orbit: "Low Earth Orbit",
    onboard_crew: 6,
    docked_vehicles: 2,
    active_expeditions: [
      { id: 301, url: "https://ll.thespacedevs.com/2.3.0/expeditions/301/", name: "Shenzhou 23", start: "2026-06-10T00:00:00Z", end: null },
      { id: 302, url: "https://ll.thespacedevs.com/2.3.0/expeditions/302/", name: "Shenzhou 24", start: "2026-12-12T00:00:00Z", end: null },
    ],
  },
]);

function makeAstronaut(
  id: number,
  name: string,
  agencyAbbrev: string,
  options: { typeName?: string; statusName?: string; dateOfDeath?: string | null } = {},
) {
  return {
    id,
    url: `https://ll.thespacedevs.com/2.3.0/astronauts/${id}/`,
    name,
    status: { id: options.statusName === "Deceased" ? 11 : 1, name: options.statusName ?? "Active" },
    type: { id: options.typeName === "Non-Human" ? 7 : 2, name: options.typeName ?? "Government" },
    in_space: true,
    agency: { id: id + 100, name: agencyAbbrev, abbrev: agencyAbbrev },
    date_of_death: options.dateOfDeath ?? null,
    image: null,
  };
}

export const astronautsInSpaceFixture = ll2Page([
  makeAstronaut(1, "Jessica Watkins", "NASA"),
  makeAstronaut(2, "Luke Delaney", "NASA"),
  makeAstronaut(3, "Anil Menon", "NASA"),
  makeAstronaut(4, "Joshua Kutryk", "CSA"),
  makeAstronaut(5, "Anna Kikina", "RFSA"),
  makeAstronaut(6, "Pyotr Dubrov", "RFSA"),
  makeAstronaut(7, "Sergey Teteryatnikov", "RFSA"),
  makeAstronaut(8, "Tang Hongbo", "CNSA"),
  makeAstronaut(9, "Zhu Yangzhu", "CNSA"),
  makeAstronaut(10, "Wu Yi", "CNSA"),
  makeAstronaut(998, "Starman", "SpX", { typeName: "Non-Human", statusName: "Active" }),
  makeAstronaut(999, "Laika", "RFSA", { typeName: "Non-Human", statusName: "Deceased", dateOfDeath: "1957-11-03" }),
]);

export const upcomingEventsFixture = ll2Page([
  {
    id: 501,
    url: "https://ll.thespacedevs.com/2.3.0/events/501/",
    name: "Crew-13 Crew Dragon Relocation",
    slug: "crew-13-crew-dragon-relocation",
    type: { id: 20, name: "Spacecraft Relocation" },
    description: "Crew-13 Dragon relocates from the forward port to the zenith port of Harmony.",
    date: "2026-12-24T11:20:00Z",
    date_precision: ll2Precisions.minute,
    location: "International Space Station",
    webcast_live: false,
    info_urls: [
      { priority: 10, title: "NASA Station Blog", url: "https://www.nasa.gov/blogs/spacestation/" },
    ],
    vid_urls: [
      { priority: 10, title: "NASA+ Relocation Coverage", url: "https://plus.nasa.gov/" },
    ],
  },
  {
    id: 502,
    url: "https://ll.thespacedevs.com/2.3.0/events/502/",
    name: "Solar Orbiter Venus Flyby",
    slug: "solar-orbiter-venus-flyby",
    type: { id: 8, name: "Flyby" },
    description: "Gravity-assist flyby of Venus to incline Solar Orbiter's heliocentric orbit.",
    date: "2026-12-26T00:00:00Z",
    date_precision: ll2Precisions.day,
    location: "Venus",
    webcast_live: false,
    info_urls: [
      { priority: 10, title: "ESA Solar Orbiter", url: "https://www.esa.int/Science_Exploration/Space_Science/Solar_Orbiter" },
    ],
    vid_urls: [],
  },
  {
    id: 503,
    url: "https://ll.thespacedevs.com/2.3.0/events/503/",
    name: "Boeing Starliner-1 Docking",
    slug: "boeing-starliner-1-docking",
    type: { id: 2, name: "Docking" },
    description: "Starliner-1 docks with the International Space Station.",
    date: "2027-01-31T00:00:00Z",
    date_precision: ll2Precisions.day,
    location: "International Space Station",
    webcast_live: false,
    info_urls: [],
    vid_urls: [],
  },
]);
