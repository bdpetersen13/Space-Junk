import {
  asRecord,
  checkSignature,
  exceedsDropThreshold,
  jplSchemaError,
  parseFiniteNumber,
  parseNonNegativeInt,
  parseNullableNumber,
  parseRowCount,
  type SelectResult,
} from "./ssd";

export const SENTRY_SIGNATURE_VERSION = "2.0";
const TEN_YEARS_MS = 10 * 365.25 * 86_400_000;

export type SentryRow = {
  des: string;
  fullname: string;
  range: string;
  psCum: number;
  psMax: number;
  tsMax: number | null;
  ip: number;
  nImp: number;
  diameterMeters: number | null;
  h: number | null;
  vInfKmS: number | null;
  lastObs: string;
};

export type SentrySummary = {
  count: number;
  aboveZeroCount: number;
  highest: {
    des: string;
    fullname: string;
    psCum: number;
    range: string;
  } | null;
  rows: SentryRow[];
};

const oddsNumber = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export function formatImpactOdds(ip: number): string {
  if (!Number.isFinite(ip) || ip <= 0) return "—";
  if (ip >= 1) return "1 in 1";
  const rawN = 1 / ip;
  if (rawN < 10) {
    return `1 in ${Math.max(1, Math.round(rawN))}`;
  }
  const factor = Math.pow(10, Math.floor(Math.log10(rawN)) - 1);
  const rounded = Math.round(rawN / factor) * factor;
  return `1 in ${oddsNumber.format(rounded)}`;
}

export function isSentryObservationStale(lastObs: string, nowMs: number): boolean {
  const datePart = lastObs.trim().split(".")[0] ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return false;
  const obsMs = Date.parse(`${datePart}T00:00:00Z`);
  return Number.isFinite(obsMs) && nowMs - obsMs > TEN_YEARS_MS;
}

function formatPalermoValue(value: number): string {
  const fixed = Math.abs(value).toFixed(2);
  return value < 0 ? `−${fixed}` : fixed;
}

function formatYearRangePhrase(range: string): string {
  const trimmed = range.trim();
  const parts = trimmed.split("-");
  if (parts.length === 2 && parts[0] === parts[1]) {
    return `possible impact year ${parts[0]}`;
  }
  if (parts.length === 2 && parts[0] && parts[1]) {
    return `possible impact years ${parts[0]}–${parts[1]}`;
  }
  return `possible impact year ${trimmed}`;
}

export function buildSentrySummarySentence(summary: SentrySummary): string {
  if (!summary.highest) {
    return "No objects are currently listed in the Sentry impact risk table.";
  }
  const palermo = formatPalermoValue(summary.highest.psCum);
  const label = summary.highest.fullname || summary.highest.des;
  const rangePhrase = formatYearRangePhrase(summary.highest.range);
  const tail =
    summary.aboveZeroCount === 0
      ? "None above 0."
      : summary.aboveZeroCount === 1
        ? "1 object above 0."
        : `${summary.aboveZeroCount} objects above 0.`;
  return `Highest cumulative Palermo value right now: ${palermo} (${label}, ${rangePhrase}). ${tail}`;
}

export function parseSentrySummary(raw: unknown): SelectResult<SentrySummary> {
  const source = "JPL Sentry";
  const record = asRecord(raw);
  if (!record) return jplSchemaError(source);

  const signatureError = checkSignature(record, SENTRY_SIGNATURE_VERSION, source);
  if (signatureError) return signatureError;

  const count = parseRowCount(record.count);
  if (count === undefined) return jplSchemaError(source, "missing count");
  if (count === 0) {
    return {
      ok: true,
      data: { count: 0, aboveZeroCount: 0, highest: null, rows: [] },
    };
  }

  if (!Array.isArray(record.data) || record.data.length === 0) {
    return jplSchemaError(source, "missing data array");
  }

  const valid: SentryRow[] = [];
  let dropped = 0;

  for (const item of record.data) {
    const obj = asRecord(item);
    if (!obj) {
      dropped++;
      continue;
    }

    const rawDes = obj.des;
    const rawRange = obj.range;
    const rawLastObs = obj.last_obs;
    const psCum = parseFiniteNumber(obj.ps_cum);
    const psMax = parseFiniteNumber(obj.ps_max);
    const ip = parseFiniteNumber(obj.ip);
    const nImp = parseNonNegativeInt(obj.n_imp);
    const tsMax = parseNullableNumber(obj.ts_max);
    const diameterKm = parseNullableNumber(obj.diameter);
    const h = parseNullableNumber(obj.h);
    const vInfKmS = parseNullableNumber(obj.v_inf);

    if (
      typeof rawDes !== "string" ||
      !rawDes.trim() ||
      typeof rawRange !== "string" ||
      !rawRange.trim() ||
      typeof rawLastObs !== "string" ||
      !rawLastObs.trim() ||
      psCum === undefined ||
      psMax === undefined ||
      ip === undefined ||
      ip < 0 ||
      nImp === undefined ||
      !tsMax.ok ||
      (tsMax.value !== null && (!Number.isInteger(tsMax.value) || tsMax.value < 0)) ||
      !diameterKm.ok ||
      (diameterKm.value !== null && diameterKm.value <= 0) ||
      !h.ok ||
      !vInfKmS.ok
    ) {
      dropped++;
      continue;
    }

    const des = rawDes.trim();
    const fullname = typeof obj.fullname === "string" && obj.fullname.trim() ? obj.fullname.trim() : des;

    valid.push({
      des,
      fullname,
      range: rawRange.trim(),
      psCum,
      psMax,
      tsMax: tsMax.value,
      ip,
      nImp,
      diameterMeters: diameterKm.value !== null ? diameterKm.value * 1_000 : null,
      h: h.value,
      vInfKmS: vInfKmS.value,
      lastObs: rawLastObs.trim(),
    });
  }

  if (exceedsDropThreshold(dropped, record.data.length) || valid.length === 0) {
    return jplSchemaError(source, "too many invalid rows");
  }

  valid.sort((a, b) => b.psCum - a.psCum || b.psMax - a.psMax || a.des.localeCompare(b.des));
  const aboveZeroCount = valid.filter((row) => row.psCum > 0).length;
  const first = valid[0];

  return {
    ok: true,
    data: {
      count,
      aboveZeroCount,
      highest: first
        ? {
            des: first.des,
            fullname: first.fullname,
            psCum: first.psCum,
            range: first.range,
          }
        : null,
      rows: valid.slice(0, 10),
    },
  };
}
