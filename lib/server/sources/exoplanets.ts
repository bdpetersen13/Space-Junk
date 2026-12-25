import "server-only";
import { cache } from "react";
import type { PanelError } from "@/lib/panel-result";
import { fetchSource, type SourceError, type SourceResult } from "@/lib/server/fetch-source";
import {
  EXOPLANET_ADQL,
  parseExoplanetMethods,
  parseExoplanetTotal,
  parseExoplanetYears,
  type ExoplanetMethodCount,
  type ExoplanetYearCount,
} from "@/lib/sources/exoplanets/tap";

const DEFAULT_TAP_URL = "https://exoplanetarchive.ipac.caltech.edu/TAP/sync";

export const exoplanetTags = {
  total: "exo-total",
  methods: "exo-methods",
  years: "exo-years",
} as const;

function buildTapUrl(adql: string): URL | SourceError {
  const base = process.env.EXOPLANET_TAP_URL ?? DEFAULT_TAP_URL;
  if (!URL.canParse(base)) {
    return {
      status: "error",
      kind: "request",
      detail: "The NASA Exoplanet Archive TAP endpoint is invalid.",
      retrievedAt: Date.now(),
    };
  }
  const url = new URL(base);
  url.searchParams.set("query", adql);
  url.searchParams.set("format", "json");
  return url;
}

async function fetchTapQuery<T>(
  adql: string,
  tag: string,
  parser: (body: string) => T | PanelError,
  revalidateOnRead = true,
): Promise<SourceResult<T>> {
  const url = buildTapUrl(adql);
  if ("status" in url) return url;

  return fetchSource(url, {
    provider: "exoplanets",
    source: "NASA Exoplanet Archive",
    tag,
    revalidate: 86_400,
    mode: "text",
    expectedStatus: 200,
    revalidateOnRead,
    selectVersion: "1",
    select(raw) {
      const parsed = parser(String(raw));
      if (typeof parsed === "object" && parsed !== null && "status" in parsed) {
        return parsed;
      }
      return { ok: true, data: parsed as T };
    },
  });
}

export const getExoplanetTotal = cache((revalidateOnRead = true) =>
  fetchTapQuery(EXOPLANET_ADQL.total, exoplanetTags.total, parseExoplanetTotal, revalidateOnRead),
);

export const getExoplanetMethods = cache((revalidateOnRead = true) =>
  fetchTapQuery(EXOPLANET_ADQL.methods, exoplanetTags.methods, parseExoplanetMethods, revalidateOnRead),
);

export const getExoplanetYears = cache((revalidateOnRead = true) =>
  fetchTapQuery(EXOPLANET_ADQL.years, exoplanetTags.years, parseExoplanetYears, revalidateOnRead),
);

export type ExoplanetCensusData = {
  total: number;
  methods: ExoplanetMethodCount[];
  years: ExoplanetYearCount[] | null;
  yearsError: SourceError | null;
};

export type ExoplanetCensusResult =
  | { status: "ready"; data: ExoplanetCensusData; retrievedAt: number }
  | { status: "empty"; retrievedAt: number }
  | SourceError;

export const getExoplanetCensus = cache(async (revalidateOnRead = true): Promise<ExoplanetCensusResult> => {
  const [total, methods, years] = await Promise.all([
    getExoplanetTotal(revalidateOnRead),
    getExoplanetMethods(revalidateOnRead),
    getExoplanetYears(revalidateOnRead),
  ]);

  if (total.status === "error") return total;
  if (methods.status === "error") return methods;

  if (total.data === 0 && methods.data.length === 0) {
    return { status: "empty", retrievedAt: total.retrievedAt };
  }

  return {
    status: "ready",
    data: {
      total: total.data,
      methods: methods.data,
      years: years.status === "ready" ? years.data : null,
      yearsError: years.status === "error" ? years : null,
    },
    retrievedAt: total.retrievedAt,
  };
});
