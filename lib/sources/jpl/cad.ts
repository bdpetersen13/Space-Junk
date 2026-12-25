import {
  asRecord,
  checkSignature,
  columns,
  exceedsDropThreshold,
  jplSchemaError,
  parseFiniteNumber,
  parseNullableNumber,
  parseRowCount,
  readCell,
  type SelectResult,
} from "./ssd";

export const CAD_SIGNATURE_VERSION = "1.5";
export const AU_TO_KM = 149_597_870.7;
export const LD_TO_KM = 384_400;
export const TDB_TO_UTC_OFFSET_MS = 69_184;

const MONTHS: Record<string, number> = {
  Jan: 0,
  Feb: 1,
  Mar: 2,
  Apr: 3,
  May: 4,
  Jun: 5,
  Jul: 6,
  Aug: 7,
  Sep: 8,
  Oct: 9,
  Nov: 10,
  Dec: 11,
};

const CAD_DATE_RE = /^(\d{4})-([A-Z][a-z]{2})-(\d{2})\s+(\d{2}):(\d{2})(?::(\d{2}))?$/;

const REQUIRED_CAD_COLUMNS = [
  "des",
  "cd",
  "dist",
  "dist_min",
  "dist_max",
  "v_rel",
  "v_inf",
  "t_sigma_f",
  "h",
] as const;

export type CadSizeEstimate =
  | {
      kind: "measured";
      meters: number;
      sigmaMeters: number | null;
    }
  | {
      kind: "estimated";
      minMeters: number;
      maxMeters: number;
    };

export type CadRow = {
  des: string;
  fullname: string;
  orbitId: string | null;
  cdTdb: string;
  tdbMs: number;
  approxUtcMs: number;
  approxUtcMinuteMs: number;
  distAu: number;
  distMinAu: number;
  distMaxAu: number;
  distKm: number;
  distMinKm: number;
  distMaxKm: number;
  distLd: number;
  distMinLd: number;
  distMaxLd: number;
  wideUncertainty: boolean;
  vRelKmS: number;
  vInfKmS: number;
  tSigmaF: string;
  h: number;
  size: CadSizeEstimate;
};

export type CadApproach = CadRow & {
  pha: boolean | null;
};

export function parseCadTdb(cd: string): { tdbMs: number; approxUtcMs: number; approxUtcMinuteMs: number } | undefined {
  const match = CAD_DATE_RE.exec(cd.trim());
  if (!match) return undefined;
  const year = Number(match[1]);
  const month = MONTHS[match[2]];
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] ? Number(match[6]) : 0;
  if (month === undefined) return undefined;
  const tdbMs = Date.UTC(year, month, day, hour, minute, second);
  const check = new Date(tdbMs);
  if (
    !Number.isFinite(tdbMs) ||
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month ||
    check.getUTCDate() !== day ||
    check.getUTCHours() !== hour ||
    check.getUTCMinutes() !== minute
  ) {
    return undefined;
  }
  const approxUtcMs = tdbMs - TDB_TO_UTC_OFFSET_MS;
  const approxUtcMinuteMs = Math.round(approxUtcMs / 60_000) * 60_000;
  return { tdbMs, approxUtcMs, approxUtcMinuteMs };
}

export function estimateDiameterRangeMeters(h: number): { minMeters: number; maxMeters: number } {
  const scale = Math.pow(10, -h / 5) * 1_000;
  const minMeters = (1329 / Math.sqrt(0.25)) * scale;
  const maxMeters = (1329 / Math.sqrt(0.05)) * scale;
  return { minMeters, maxMeters };
}

export function auToKm(au: number): number {
  return au * AU_TO_KM;
}

export function kmToLd(km: number): number {
  return km / LD_TO_KM;
}

export function parseCadResponse(raw: unknown): SelectResult<CadRow[]> {
  const source = "JPL CAD";
  const record = asRecord(raw);
  if (!record) return jplSchemaError(source);

  const signatureError = checkSignature(record, CAD_SIGNATURE_VERSION, source);
  if (signatureError) return signatureError;

  const count = parseRowCount(record.count);
  if (count === undefined) return jplSchemaError(source, "missing count");
  if (count === 0) return { ok: true, data: [] };

  const columnMap = columns(record.fields, REQUIRED_CAD_COLUMNS, source);
  if ("status" in columnMap) return columnMap;
  if (!Array.isArray(record.data) || record.data.length === 0) {
    return jplSchemaError(source, "missing data rows");
  }

  const fieldCount = (record.fields as unknown[]).length;
  const rows: CadRow[] = [];
  let dropped = 0;

  for (const entry of record.data) {
    if (!Array.isArray(entry) || entry.length !== fieldCount) {
      dropped++;
      continue;
    }

    const rawDes = readCell(entry, columnMap.map, "des");
    const rawCd = readCell(entry, columnMap.map, "cd");
    const rawTSigmaF = readCell(entry, columnMap.map, "t_sigma_f");
    if (typeof rawDes !== "string" || !rawDes.trim() || typeof rawCd !== "string") {
      dropped++;
      continue;
    }

    const parsedTime = parseCadTdb(rawCd);
    const distAu = parseFiniteNumber(readCell(entry, columnMap.map, "dist"));
    const distMinAu = parseFiniteNumber(readCell(entry, columnMap.map, "dist_min"));
    const distMaxAu = parseFiniteNumber(readCell(entry, columnMap.map, "dist_max"));
    const vRelKmS = parseFiniteNumber(readCell(entry, columnMap.map, "v_rel"));
    const vInfKmS = parseFiniteNumber(readCell(entry, columnMap.map, "v_inf"));
    const h = parseFiniteNumber(readCell(entry, columnMap.map, "h"));
    const diameterKm = parseNullableNumber(readCell(entry, columnMap.map, "diameter"));
    const diameterSigmaKm = parseNullableNumber(readCell(entry, columnMap.map, "diameter_sigma"));

    if (
      !parsedTime ||
      distAu === undefined ||
      distAu <= 0 ||
      distMinAu === undefined ||
      distMinAu < 0 ||
      distMaxAu === undefined ||
      distMaxAu < distMinAu ||
      vRelKmS === undefined ||
      vRelKmS < 0 ||
      vInfKmS === undefined ||
      vInfKmS < 0 ||
      h === undefined ||
      !diameterKm.ok ||
      (diameterKm.value !== null && diameterKm.value <= 0) ||
      !diameterSigmaKm.ok ||
      (diameterSigmaKm.value !== null && diameterSigmaKm.value < 0)
    ) {
      dropped++;
      continue;
    }

    const des = rawDes.trim();
    const rawFullname = readCell(entry, columnMap.map, "fullname");
    const fullname = typeof rawFullname === "string" && rawFullname.trim() ? rawFullname.trim() : des;
    const rawOrbitId = readCell(entry, columnMap.map, "orbit_id");
    const orbitId = typeof rawOrbitId === "string" && rawOrbitId.trim() ? rawOrbitId.trim() : null;
    const tSigmaF = typeof rawTSigmaF === "string" && rawTSigmaF.trim() ? rawTSigmaF.trim() : "—";

    const distKm = auToKm(distAu);
    const distMinKm = auToKm(distMinAu);
    const distMaxKm = auToKm(distMaxAu);
    const distLd = kmToLd(distKm);
    const distMinLd = kmToLd(distMinKm);
    const distMaxLd = kmToLd(distMaxKm);
    const wideUncertainty = (distMaxAu - distMinAu) / distAu > 0.1;

    const size: CadSizeEstimate =
      diameterKm.value !== null
        ? {
            kind: "measured",
            meters: diameterKm.value * 1_000,
            sigmaMeters: diameterSigmaKm.value !== null ? diameterSigmaKm.value * 1_000 : null,
          }
        : {
            kind: "estimated",
            ...estimateDiameterRangeMeters(h),
          };

    rows.push({
      des,
      fullname,
      orbitId,
      cdTdb: rawCd.trim(),
      ...parsedTime,
      distAu,
      distMinAu,
      distMaxAu,
      distKm,
      distMinKm,
      distMaxKm,
      distLd,
      distMinLd,
      distMaxLd,
      wideUncertainty,
      vRelKmS,
      vInfKmS,
      tSigmaF,
      h,
      size,
    });
  }

  if (exceedsDropThreshold(dropped, record.data.length) || rows.length === 0) {
    return jplSchemaError(source, "too many invalid rows");
  }

  return { ok: true, data: rows };
}

export function parseCadPhaDesignations(raw: unknown): SelectResult<string[]> {
  const source = "JPL CAD PHA";
  const record = asRecord(raw);
  if (!record) return jplSchemaError(source);

  const signatureError = checkSignature(record, CAD_SIGNATURE_VERSION, source);
  if (signatureError) return signatureError;

  const count = parseRowCount(record.count);
  if (count === undefined) return jplSchemaError(source, "missing count");
  if (count === 0) return { ok: true, data: [] };

  const columnMap = columns(record.fields, ["des"], source);
  if ("status" in columnMap) return columnMap;
  if (!Array.isArray(record.data) || record.data.length === 0) {
    return jplSchemaError(source, "missing data rows");
  }

  const fieldCount = (record.fields as unknown[]).length;
  const designations = new Set<string>();
  let dropped = 0;

  for (const entry of record.data) {
    if (!Array.isArray(entry) || entry.length !== fieldCount) {
      dropped++;
      continue;
    }
    const rawDes = readCell(entry, columnMap.map, "des");
    if (typeof rawDes !== "string" || !rawDes.trim()) {
      dropped++;
      continue;
    }
    designations.add(rawDes.trim());
  }

  if (exceedsDropThreshold(dropped, record.data.length) || designations.size === 0) {
    return jplSchemaError(source, "too many invalid rows");
  }

  return { ok: true, data: Array.from(designations) };
}

export function joinCadPha(
  rows: readonly CadRow[],
  phaDesignations: readonly string[] | null,
): { approaches: CadApproach[]; phaAvailable: boolean } {
  if (phaDesignations === null) {
    return {
      approaches: rows.map((row) => ({ ...row, pha: null })),
      phaAvailable: false,
    };
  }
  const phaSet = new Set(phaDesignations);
  return {
    approaches: rows.map((row) => ({ ...row, pha: phaSet.has(row.des) })),
    phaAvailable: true,
  };
}

export function parseApophisCad(raw: unknown): SelectResult<CadRow> {
  const parsed = parseCadResponse(raw);
  if ("status" in parsed) return parsed;
  const apophis = parsed.data.find((row) => row.des === "99942" || row.fullname.includes("Apophis")) ?? parsed.data[0];
  if (!apophis) {
    return jplSchemaError("JPL CAD Apophis", "missing Apophis 2029 close-approach row");
  }
  return { ok: true, data: apophis };
}
