import "server-only";
import { cache } from "react";
import type { PanelError } from "@/lib/panel-result";
import { fetchSource, type SourceError, type SourceResult } from "@/lib/server/fetch-source";
import { parseAstronautsInSpace, type AstronautInSpace } from "@/lib/sources/ll2/astronauts";
import { ll2Endpoints, type Ll2EndpointKey } from "@/lib/sources/ll2/budget";
import { parseSpaceflightEvents, type SpaceflightEvent } from "@/lib/sources/ll2/events";
import {
  mergeDetailedHero,
  parseLaunchList,
  selectHeroLaunch,
  type LaunchRecord,
} from "@/lib/sources/ll2/launches";
import { parseStations, type ActiveStation } from "@/lib/sources/ll2/stations";

const SOURCE_NAME = "Launch Library 2";
const DEFAULT_BASE_URL = "https://ll.thespacedevs.com/2.3.0";

export type Ll2ListResult<T> =
  | SourceResult<T[]>
  | { status: "empty"; retrievedAt: number };

function resolveLl2Url(path: string): URL | SourceError {
  const base = (process.env.LL2_BASE_URL ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  const target = `${base}/${path.replace(/^\/+/, "")}`;
  if (!URL.canParse(target)) {
    return {
      status: "error",
      kind: "request",
      detail: "The Launch Library 2 endpoint is invalid.",
      retrievedAt: Date.now(),
    };
  }
  return new URL(target);
}

async function fetchLl2List<T>(
  key: Ll2EndpointKey,
  parser: (raw: unknown, sourceLabel: string) => T[] | PanelError,
  revalidateOnRead = true,
): Promise<Ll2ListResult<T>> {
  const spec = ll2Endpoints[key];
  const url = resolveLl2Url(spec.path);
  if ("status" in url) return url;

  const result = await fetchSource(url, {
    provider: "ll2",
    source: SOURCE_NAME,
    tag: spec.tag,
    revalidate: spec.revalidate,
    expectedStatus: 200,
    revalidateOnRead,
    selectVersion: "1",
    select(raw) {
      const parsed = parser(raw, SOURCE_NAME);
      return Array.isArray(parsed) ? { ok: true, data: parsed } : parsed;
    },
  });

  if (result.status === "error") return result;
  if (result.data.length === 0) return { status: "empty", retrievedAt: result.retrievedAt };
  return result;
}

export const getUpcoming10 = cache(
  (revalidateOnRead = true): Promise<Ll2ListResult<LaunchRecord>> =>
    fetchLl2List("upcoming10", parseLaunchList, revalidateOnRead),
);

export const getNextDetailed = cache(
  (revalidateOnRead = true): Promise<Ll2ListResult<LaunchRecord>> =>
    fetchLl2List("nextDetailed", parseLaunchList, revalidateOnRead),
);

export const getPrevious10 = cache(
  (revalidateOnRead = true): Promise<Ll2ListResult<LaunchRecord>> =>
    fetchLl2List("previous10", parseLaunchList, revalidateOnRead),
);

export const getEvents10 = cache(
  (revalidateOnRead = true): Promise<Ll2ListResult<SpaceflightEvent>> =>
    fetchLl2List("events10", parseSpaceflightEvents, revalidateOnRead),
);

export const getStations = cache(
  (revalidateOnRead = true): Promise<Ll2ListResult<ActiveStation>> =>
    fetchLl2List("stations", parseStations, revalidateOnRead),
);

export const getAstronautsInSpace = cache(
  (revalidateOnRead = true): Promise<Ll2ListResult<AstronautInSpace>> =>
    fetchLl2List("astronautsInSpace", parseAstronautsInSpace, revalidateOnRead),
);

export type HeroLaunchResult =
  | {
      status: "ready";
      data: LaunchRecord;
      retrievedAt: number;
      webcastsUnavailable: boolean;
    }
  | { status: "empty"; retrievedAt: number }
  | SourceError;

export async function getHeroLaunch(nowMs: number, revalidateOnRead = true): Promise<HeroLaunchResult> {
  const [upcoming, detailed] = await Promise.all([
    getUpcoming10(revalidateOnRead),
    getNextDetailed(revalidateOnRead),
  ]);

  if (upcoming.status === "error") return upcoming;
  if (upcoming.status === "empty") return upcoming;

  const candidate = selectHeroLaunch(upcoming.data, nowMs);
  if (!candidate) {
    return { status: "empty", retrievedAt: upcoming.retrievedAt };
  }

  const webcastsUnavailable = detailed.status === "error";
  const merged = detailed.status === "ready"
    ? mergeDetailedHero(candidate, detailed.data)
    : candidate;

  return {
    status: "ready",
    data: merged,
    retrievedAt: upcoming.retrievedAt,
    webcastsUnavailable,
  };
}
