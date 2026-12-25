import type { PanelError } from "@/lib/panel-result";
import { classifyLaunchStatus, type LaunchStatusInfo, type RawEnumEntry } from "./enums";

export type LaunchImage = {
  url: string;
  thumbnailUrl: string | null;
  credit: string | null;
  licenseName: string | null;
  licenseUrl: string | null;
};

export type LaunchMission = {
  name: string;
  description: string | null;
  type: string | null;
  orbitName: string | null;
  orbitAbbrev: string | null;
};

export type LaunchPad = {
  name: string;
  location: string | null;
  shortLocation: string | null;
  latitude: number | null;
  longitude: number | null;
};

export type LaunchVideoLink = {
  url: string;
  title: string | null;
  publisher: string | null;
  priority: number;
  live: boolean;
};

export type LaunchRecord = {
  id: string;
  name: string;
  title: string;
  status: LaunchStatusInfo;
  lastUpdated: string | null;
  net: string;
  netMs: number;
  netPrecision: RawEnumEntry | null;
  windowStart: string | null;
  windowEnd: string | null;
  provider: string | null;
  rocket: string | null;
  mission: LaunchMission | null;
  pad: LaunchPad | null;
  image: LaunchImage | null;
  probability: number | null;
  weatherConcerns: string | null;
  failReason: string | null;
  webcastLive: boolean;
  orbitalLaunchAttemptCountYear: number | null;
  vidUrls: LaunchVideoLink[];
};

const HERO_CUTOFF_MS = 2 * 3_600_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function cleanString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function parseIso(value: unknown): string | null {
  const str = cleanString(value);
  return str && Number.isFinite(Date.parse(str)) ? str : null;
}

function parseCoordinate(value: unknown, min: number, max: number): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (typeof value === "string" && value.trim().length === 0) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= min && parsed <= max ? parsed : null;
}

export function parseEnumEntry(value: unknown): RawEnumEntry | null {
  if (!isRecord(value)) return null;
  const { id, name, abbrev } = value;
  if (typeof id !== "number" || !Number.isInteger(id)) return null;
  const cleanName = cleanString(name);
  const cleanAbbrev = typeof abbrev === "string" ? abbrev.trim() : null;
  if (!cleanName || cleanAbbrev === null) return null;
  return { id, name: cleanName, abbrev: cleanAbbrev };
}

export function parseImage(value: unknown): LaunchImage | null {
  if (!isRecord(value)) return null;
  const url = cleanString(value.image_url) ?? cleanString(value.thumbnail_url);
  if (!url) return null;
  const license = isRecord(value.license) ? value.license : null;
  return {
    url,
    thumbnailUrl: cleanString(value.thumbnail_url),
    credit: cleanString(value.credit),
    licenseName: license ? cleanString(license.name) : null,
    licenseUrl: license ? cleanString(license.link) : null,
  };
}

function parseMission(value: unknown): LaunchMission | null {
  if (!isRecord(value)) return null;
  const name = cleanString(value.name);
  if (!name) return null;
  const rawType = value.type;
  const type = typeof rawType === "string"
    ? cleanString(rawType)
    : isRecord(rawType)
      ? cleanString(rawType.name)
      : null;
  const orbit = isRecord(value.orbit) ? value.orbit : null;
  return {
    name,
    description: cleanString(value.description),
    type,
    orbitName: orbit ? cleanString(orbit.name) : null,
    orbitAbbrev: orbit ? cleanString(orbit.abbrev) : null,
  };
}

function shortenLocation(location: string | null): string | null {
  if (!location) return null;
  const parts = location.split(",").map((part) => part.trim()).filter(Boolean);
  return parts[0] ?? location;
}

function parsePad(value: unknown): LaunchPad | null {
  if (!isRecord(value)) return null;
  const name = cleanString(value.name);
  if (!name) return null;
  const locationObj = isRecord(value.location) ? value.location : null;
  const location = locationObj ? cleanString(locationObj.name) : null;
  return {
    name,
    location,
    shortLocation: shortenLocation(location),
    latitude: parseCoordinate(value.latitude, -90, 90),
    longitude: parseCoordinate(value.longitude, -180, 180),
  };
}

export function parseVideoLinks(value: unknown): LaunchVideoLink[] {
  if (!Array.isArray(value)) return [];
  const links: LaunchVideoLink[] = [];
  for (const entry of value) {
    if (!isRecord(entry)) continue;
    const url = cleanString(entry.url);
    if (!url || !/^https?:\/\//i.test(url)) continue;
    links.push({
      url,
      title: cleanString(entry.title),
      publisher: cleanString(entry.publisher) ?? cleanString(entry.source),
      priority: typeof entry.priority === "number" && Number.isFinite(entry.priority) ? entry.priority : 999,
      live: Boolean(entry.live),
    });
  }
  return links.sort((a, b) => a.priority - b.priority);
}

function splitLaunchTitle(fullName: string): string {
  const pipe = fullName.indexOf("|");
  if (pipe === -1) return fullName;
  const payload = fullName.slice(pipe + 1).trim();
  return payload || fullName;
}

function parseLaunchItem(raw: unknown): LaunchRecord | null {
  if (!isRecord(raw)) return null;
  const id = cleanString(raw.id);
  const name = cleanString(raw.name);
  const net = parseIso(raw.net);
  const rawStatus = parseEnumEntry(raw.status);
  if (!id || !name || !net || !rawStatus) return null;

  let netPrecision: RawEnumEntry | null = null;
  if (raw.net_precision !== null && raw.net_precision !== undefined) {
    netPrecision = parseEnumEntry(raw.net_precision);
    if (!netPrecision) return null;
  }

  const provider = isRecord(raw.launch_service_provider)
    ? cleanString(raw.launch_service_provider.name)
    : null;
  const rocketConfig = isRecord(raw.rocket) && isRecord(raw.rocket.configuration)
    ? raw.rocket.configuration
    : null;
  const rocket = rocketConfig
    ? cleanString(rocketConfig.full_name) ?? cleanString(rocketConfig.name)
    : null;

  const rawProb = raw.probability;
  const probability = typeof rawProb === "number" && Number.isFinite(rawProb) && rawProb >= 0 && rawProb <= 100
    ? Math.round(rawProb)
    : null;

  const rawYtd = raw.orbital_launch_attempt_count_year;
  const orbitalLaunchAttemptCountYear = typeof rawYtd === "number" && Number.isInteger(rawYtd) && rawYtd > 0
    ? rawYtd
    : null;

  return {
    id,
    name,
    title: splitLaunchTitle(name),
    status: classifyLaunchStatus(rawStatus),
    lastUpdated: parseIso(raw.last_updated),
    net,
    netMs: Date.parse(net),
    netPrecision,
    windowStart: parseIso(raw.window_start),
    windowEnd: parseIso(raw.window_end),
    provider,
    rocket,
    mission: parseMission(raw.mission),
    pad: parsePad(raw.pad),
    image: parseImage(raw.image),
    probability,
    weatherConcerns: cleanString(raw.weather_concerns),
    failReason: cleanString(raw.failreason),
    webcastLive: Boolean(raw.webcast_live),
    orbitalLaunchAttemptCountYear,
    vidUrls: parseVideoLinks(raw.vid_urls),
  };
}

export function extractPaginatedResults(raw: unknown, sourceLabel: string): unknown[] | PanelError {
  if (!isRecord(raw) || typeof raw.count !== "number" || !Number.isFinite(raw.count) || !Array.isArray(raw.results)) {
    return {
      status: "error",
      kind: "schema",
      detail: `${sourceLabel} returned an unexpected page format.`,
    };
  }
  return raw.results;
}

export function parseLaunchList(raw: unknown, sourceLabel = "Launch Library 2"): LaunchRecord[] | PanelError {
  const results = extractPaginatedResults(raw, sourceLabel);
  if (!Array.isArray(results)) return results;

  const launches: LaunchRecord[] = [];
  for (const entry of results) {
    const parsed = parseLaunchItem(entry);
    if (!parsed) {
      return {
        status: "error",
        kind: "schema",
        detail: `${sourceLabel} returned a launch record with missing required fields.`,
      };
    }
    launches.push(parsed);
  }
  return launches;
}

export function selectHeroLaunch(launches: readonly LaunchRecord[], nowMs: number): LaunchRecord | null {
  const cutoff = nowMs - HERO_CUTOFF_MS;
  return launches.find((launch) => launch.status.heroEligible && launch.netMs > cutoff) ?? null;
}

export function mergeDetailedHero(
  hero: LaunchRecord,
  detailedList: readonly LaunchRecord[] | null,
): LaunchRecord {
  if (!detailedList || detailedList.length === 0) return hero;
  const match = detailedList.find((item) => item.id === hero.id);
  if (!match) return hero;
  return {
    ...hero,
    vidUrls: match.vidUrls.length > 0 ? match.vidUrls : hero.vidUrls,
    probability: match.probability ?? hero.probability,
    weatherConcerns: match.weatherConcerns ?? hero.weatherConcerns,
    webcastLive: match.webcastLive || hero.webcastLive,
  };
}

export function readYearToDateAttempts(
  previousLaunches: readonly LaunchRecord[],
): { year: number; count: number } | null {
  const latest = previousLaunches[0];
  if (!latest || latest.orbitalLaunchAttemptCountYear === null) return null;
  return {
    year: new Date(latest.netMs).getUTCFullYear(),
    count: latest.orbitalLaunchAttemptCountYear,
  };
}
