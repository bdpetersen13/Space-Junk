import type { PanelError } from "@/lib/panel-result";

export const EXOPLANET_ADQL = {
  total: "select count(*) as n from pscomppars",
  methods: "select discoverymethod, count(*) as n from pscomppars group by discoverymethod",
  years: "select disc_year, count(*) as n from pscomppars where disc_year>=2024 group by disc_year",
} as const;

export type ExoplanetMethodCount = {
  method: string;
  count: number;
};

export type ExoplanetYearCount = {
  year: number;
  count: number;
};

export function extractVotableError(body: string): PanelError | null {
  if (!body.includes("QUERY_STATUS") && !body.includes("<VOTABLE")) return null;
  const infoMatch = body.match(
    /<INFO[^>]*\bname=["']QUERY_STATUS["'][^>]*\bvalue=["']ERROR["'][^>]*>([\s\S]*?)<\/INFO>/i,
  ) ?? body.match(
    /<INFO[^>]*\bvalue=["']ERROR["'][^>]*\bname=["']QUERY_STATUS["'][^>]*>([\s\S]*?)<\/INFO>/i,
  );
  if (!infoMatch) return null;
  const message = infoMatch[1].replace(/\s+/g, " ").trim() || "TAP query failed.";
  return {
    status: "error",
    kind: "schema",
    detail: `NASA Exoplanet Archive query error: ${message.slice(0, 220)}`,
  };
}

function parseTapRows(rawBody: string): Record<string, unknown>[] | PanelError {
  const votableError = extractVotableError(rawBody);
  if (votableError) return votableError;

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return {
      status: "error",
      kind: "parse",
      detail: "NASA Exoplanet Archive returned unreadable JSON.",
    };
  }

  if (!Array.isArray(parsed) || !parsed.every((row) => Boolean(row) && typeof row === "object" && !Array.isArray(row))) {
    return {
      status: "error",
      kind: "schema",
      detail: "NASA Exoplanet Archive returned an unexpected TAP row structure.",
    };
  }

  return parsed as Record<string, unknown>[];
}

function readNonNegativeInt(value: unknown): number | null {
  const num = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : Number.NaN;
  return Number.isInteger(num) && num >= 0 ? num : null;
}

export function parseExoplanetTotal(rawBody: string): number | PanelError {
  const rows = parseTapRows(rawBody);
  if ("status" in rows) return rows;
  if (rows.length !== 1) {
    return {
      status: "error",
      kind: "schema",
      detail: "NASA Exoplanet Archive returned an unexpected total count row.",
    };
  }
  const count = readNonNegativeInt(rows[0].n);
  if (count === null) {
    return {
      status: "error",
      kind: "schema",
      detail: "NASA Exoplanet Archive total count was not an integer.",
    };
  }
  return count;
}

export function parseExoplanetMethods(rawBody: string): ExoplanetMethodCount[] | PanelError {
  const rows = parseTapRows(rawBody);
  if ("status" in rows) return rows;

  const methods: ExoplanetMethodCount[] = [];
  for (const row of rows) {
    const method = typeof row.discoverymethod === "string" ? row.discoverymethod.trim() : "";
    const count = readNonNegativeInt(row.n);
    if (!method || count === null) {
      return {
        status: "error",
        kind: "schema",
        detail: "NASA Exoplanet Archive returned an invalid discovery-method row.",
      };
    }
    methods.push({ method, count });
  }
  return methods.sort((a, b) => b.count - a.count || a.method.localeCompare(b.method));
}

export function parseExoplanetYears(rawBody: string): ExoplanetYearCount[] | PanelError {
  const rows = parseTapRows(rawBody);
  if ("status" in rows) return rows;

  const years: ExoplanetYearCount[] = [];
  for (const row of rows) {
    const year = readNonNegativeInt(row.disc_year);
    const count = readNonNegativeInt(row.n);
    if (year === null || year < 1980 || count === null) {
      return {
        status: "error",
        kind: "schema",
        detail: "NASA Exoplanet Archive returned an invalid discovery-year row.",
      };
    }
    years.push({ year, count });
  }
  return years.sort((a, b) => b.year - a.year);
}
