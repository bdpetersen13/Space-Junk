import "server-only";
import { cache } from "react";
import type { PanelResult } from "@/lib/panel-result";
import { fetchSource, type SourceError, type SourceResult } from "@/lib/server/fetch-source";
import {
  joinCadPha,
  parseApophisCad,
  parseCadPhaDesignations,
  parseCadResponse,
  type CadApproach,
  type CadRow,
} from "@/lib/sources/jpl/cad";
import { parseFireballResponse, type FireballEvent } from "@/lib/sources/jpl/fireball";
import { parseSbdbResponse, type SbdbLookupResult } from "@/lib/sources/jpl/sbdb";
import { parseScoutSummary, type ScoutSummary } from "@/lib/sources/jpl/scout";
import { parseSentrySummary, type SentrySummary } from "@/lib/sources/jpl/sentry";

export const JPL_CAD_60D_TAG = "jpl-cad-60d";
export const JPL_CAD_PHA_60D_TAG = "jpl-cad-pha-60d";
export const JPL_CAD_APOPHIS_TAG = "jpl-cad-apophis";
export const JPL_SENTRY_TAG = "jpl-sentry";
export const JPL_SCOUT_TAG = "jpl-scout";
export const JPL_FIREBALL_TAG = "jpl-fireball";
export const JPL_SBDB_TAG = "jpl-sbdb";

const DEFAULT_JPL_SSD_BASE_URL = "https://ssd-api.jpl.nasa.gov";

function buildJplUrl(pathAndQuery: string): URL | SourceError {
  const base = (process.env.JPL_SSD_BASE_URL ?? DEFAULT_JPL_SSD_BASE_URL).trim();
  const normalizedBase = base.endsWith("/") ? base.slice(0, -1) : base;
  const candidate = `${normalizedBase}/${pathAndQuery}`;
  if (!URL.canParse(candidate)) {
    return {
      status: "error",
      kind: "request",
      detail: "The JPL SSD endpoint is invalid.",
      retrievedAt: Date.now(),
    };
  }
  return new URL(candidate);
}

function normalizeJplResult<T>(result: SourceResult<T>): SourceResult<T> {
  if (result.status === "error" && result.kind === "http" && /\bHTTP 503\b/.test(result.detail)) {
    return {
      ...result,
      detail: "JPL SSD service temporarily unavailable (HTTP 503).",
    };
  }
  return result;
}

export async function getCad60d(): Promise<SourceResult<CadRow[]>> {
  const url = buildJplUrl("cad.api?dist-max=10LD&date-min=now&date-max=%2B60&diameter=true&fullname=true&sort=date");
  if ("status" in url) return url;
  const result = await fetchSource(url, {
    source: "JPL",
    provider: "jpl-ssd",
    tag: JPL_CAD_60D_TAG,
    revalidate: 3_600,
    select: parseCadResponse,
    selectVersion: "jpl-cad-60d-v1",
  });
  return normalizeJplResult(result);
}

export async function getCadPha60d(): Promise<SourceResult<string[]>> {
  const url = buildJplUrl("cad.api?dist-max=10LD&date-min=now&date-max=%2B60&pha=true");
  if ("status" in url) return url;
  const result = await fetchSource(url, {
    source: "JPL",
    provider: "jpl-ssd",
    tag: JPL_CAD_PHA_60D_TAG,
    revalidate: 3_600,
    select: parseCadPhaDesignations,
    selectVersion: "jpl-cad-pha-60d-v1",
  });
  return normalizeJplResult(result);
}

export type CloseApproachesData = {
  approaches: CadApproach[];
  phaAvailable: boolean;
  retrievedAt: number;
};

export const getCloseApproaches = cache(async (): Promise<PanelResult<CloseApproachesData>> => {
  const [cadResult, phaResult] = await Promise.all([getCad60d(), getCadPha60d()]);
  if (cadResult.status === "error") return cadResult;
  if (cadResult.data.length === 0) return { status: "empty" };

  const phaList = phaResult.status === "ready" ? phaResult.data : null;
  const joined = joinCadPha(cadResult.data, phaList);
  return {
    status: "ready",
    data: {
      approaches: joined.approaches,
      phaAvailable: joined.phaAvailable,
      retrievedAt: cadResult.retrievedAt,
    },
  };
});

export const getApophis = cache(async (): Promise<SourceResult<CadRow>> => {
  const url = buildJplUrl("cad.api?des=99942&date-min=2029-01-01&date-max=2029-12-31&dist-max=0.01&fullname=true");
  if ("status" in url) return url;
  const result = await fetchSource(url, {
    source: "JPL",
    provider: "jpl-ssd",
    tag: JPL_CAD_APOPHIS_TAG,
    revalidate: 86_400,
    select: parseApophisCad,
    selectVersion: "jpl-cad-apophis-v1",
  });
  return normalizeJplResult(result);
});

export const getSentry = cache(async (): Promise<SourceResult<SentrySummary>> => {
  const url = buildJplUrl("sentry.api");
  if ("status" in url) return url;
  const result = await fetchSource(url, {
    source: "JPL",
    provider: "jpl-ssd",
    tag: JPL_SENTRY_TAG,
    revalidate: 21_600,
    select: parseSentrySummary,
    selectVersion: "jpl-sentry-v1",
  });
  return normalizeJplResult(result);
});

export const getScout = cache(async (): Promise<SourceResult<ScoutSummary>> => {
  const url = buildJplUrl("scout.api");
  if ("status" in url) return url;
  const result = await fetchSource(url, {
    source: "JPL",
    provider: "jpl-ssd",
    tag: JPL_SCOUT_TAG,
    revalidate: 3_600,
    select: parseScoutSummary,
    selectVersion: "jpl-scout-v1",
  });
  return normalizeJplResult(result);
});

export const getFireballs = cache(async (): Promise<SourceResult<FireballEvent[]>> => {
  const url = buildJplUrl("fireball.api?limit=10");
  if ("status" in url) return url;
  const result = await fetchSource(url, {
    source: "JPL",
    provider: "jpl-ssd",
    tag: JPL_FIREBALL_TAG,
    revalidate: 21_600,
    select: parseFireballResponse,
    selectVersion: "jpl-fireball-v1",
  });
  return normalizeJplResult(result);
});

export const getSbdb = cache(async (designation: string): Promise<SourceResult<SbdbLookupResult>> => {
  const clean = designation.trim();
  const url = buildJplUrl(`sbdb.api?sstr=${encodeURIComponent(clean)}&phys-par=true`);
  if ("status" in url) return url;
  const result = await fetchSource(url, {
    source: "JPL",
    provider: "jpl-ssd",
    tag: JPL_SBDB_TAG,
    revalidate: 86_400,
    select: parseSbdbResponse,
    selectVersion: "jpl-sbdb-v1",
  });
  return normalizeJplResult(result);
});
