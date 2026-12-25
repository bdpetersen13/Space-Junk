import "server-only";
import { cache } from "react";
import { fetchSource, type SourceError, type SourceResult } from "@/lib/server/fetch-source";
import {
  HORIZONS_FLEET,
  parseHorizonsObserver,
  type FleetSpacecraftSpec,
  type SpacecraftDistance,
} from "@/lib/sources/horizons/observer";

const DEFAULT_HORIZONS_URL = "https://ssd.jpl.nasa.gov/api/horizons.api";

export function horizonsTag(id: string): string {
  return `horizons-range-${id}`;
}

function nextUtcDay(ymd: string): string {
  const [year, month, day] = ymd.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + 1));
  return date.toISOString().slice(0, 10);
}

function buildHorizonsUrl(base: string, id: string, todayUtc: string): URL | SourceError {
  if (!URL.canParse(base)) {
    return {
      status: "error",
      kind: "request",
      detail: "The JPL Horizons endpoint is invalid.",
      retrievedAt: Date.now(),
    };
  }
  const stopUtc = nextUtcDay(todayUtc);
  const q = (val: string) => `%27${encodeURIComponent(val)}%27`;
  const query = [
    "format=json",
    `COMMAND=${q(id)}`,
    `OBJ_DATA=${q("NO")}`,
    `MAKE_EPHEM=${q("YES")}`,
    `EPHEM_TYPE=${q("OBSERVER")}`,
    `CENTER=${q("500@399")}`,
    `START_TIME=${q(todayUtc)}`,
    `STOP_TIME=${q(stopUtc)}`,
    `STEP_SIZE=${q("1d")}`,
    `QUANTITIES=${q("20")}`,
  ].join("&");

  const separator = base.includes("?") ? "&" : "?";
  return new URL(`${base}${separator}${query}`);
}

export const getSpacecraftDistance = cache(
  async (
    craft: FleetSpacecraftSpec,
    todayUtc: string,
    revalidateOnRead = true,
  ): Promise<SourceResult<SpacecraftDistance>> => {
    const base = process.env.HORIZONS_API_URL ?? DEFAULT_HORIZONS_URL;
    const url = buildHorizonsUrl(base, craft.id, todayUtc);
    if ("status" in url) return url;

    return fetchSource(url, {
      provider: "horizons",
      source: "JPL Horizons",
      tag: horizonsTag(craft.id),
      revalidate: 86_400,
      timeoutMs: 20_000,
      expectedStatus: 200,
      revalidateOnRead,
      selectVersion: "1",
      select(raw) {
        const parsed = parseHorizonsObserver(raw, craft.matchName);
        return "status" in parsed ? parsed : { ok: true, data: parsed };
      },
    });
  },
);

export function getVoyager1Distance(todayUtc: string, revalidateOnRead = true) {
  return getSpacecraftDistance(HORIZONS_FLEET[0], todayUtc, revalidateOnRead);
}

export type FleetRowResult = {
  craft: FleetSpacecraftSpec;
  result: SourceResult<SpacecraftDistance>;
};

export type FleetDistancesResult =
  | { status: "ready"; rows: FleetRowResult[]; retrievedAt: number }
  | SourceError;

export const getFleetDistances = cache(
  async (todayUtc: string, revalidateOnRead = true): Promise<FleetDistancesResult> => {
    const rows: FleetRowResult[] = [];
    // Fetch sequentially per JPL Horizons guidance to avoid HTTP 503 overload.
    for (const craft of HORIZONS_FLEET) {
      const result = await getSpacecraftDistance(craft, todayUtc, revalidateOnRead);
      rows.push({ craft, result });
    }

    const firstReady = rows.find((row) => row.result.status === "ready");
    if (!firstReady) {
      const firstError = rows[0]?.result;
      if (firstError && firstError.status === "error") return firstError;
      return {
        status: "error",
        kind: "request",
        detail: "Could not load JPL Horizons spacecraft distances.",
        retrievedAt: Date.now(),
      };
    }

    return {
      status: "ready",
      rows,
      retrievedAt: firstReady.result.retrievedAt,
    };
  },
);
