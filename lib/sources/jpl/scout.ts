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

export const SCOUT_SIGNATURE_VERSION = "1.2";

export type ScoutObject = {
  objectName: string;
  neoScore: number;
  phaScore: number | null;
  h: number | null;
  nObs: number;
  arcDays: number | null;
  rating: number | null;
  caDistLd: number | null;
  vInfKmS: number | null;
  lastRun: string | null;
};

export type ScoutSummary = {
  count: number;
  lastRun: string | null;
  objects: ScoutObject[];
};

export function parseScoutSummary(raw: unknown): SelectResult<ScoutSummary> {
  const source = "JPL Scout";
  const record = asRecord(raw);
  if (!record) return jplSchemaError(source);

  const signatureError = checkSignature(record, SCOUT_SIGNATURE_VERSION, source);
  if (signatureError) return signatureError;

  const count = parseRowCount(record.count);
  if (count === undefined) return jplSchemaError(source, "missing count");
  if (count === 0) {
    return { ok: true, data: { count: 0, lastRun: null, objects: [] } };
  }

  if (!Array.isArray(record.data) || record.data.length === 0) {
    return jplSchemaError(source, "missing data array");
  }

  const objects: ScoutObject[] = [];
  let dropped = 0;
  let latestRun: string | null = null;

  for (const item of record.data) {
    const obj = asRecord(item);
    if (!obj) {
      dropped++;
      continue;
    }

    const rawName = obj.objectName;
    const neoScore = parseFiniteNumber(obj.neoScore);
    const phaScore = parseNullableNumber(obj.phaScore);
    const h = parseNullableNumber(obj.H);
    const nObs = parseNonNegativeInt(obj.nObs);
    const arcDays = parseNullableNumber(obj.arc);
    const rating = parseNullableNumber(obj.rating);
    const caDistLd = parseNullableNumber(obj.caDist);
    const vInfKmS = parseNullableNumber(obj.vInf);

    if (
      typeof rawName !== "string" ||
      !rawName.trim() ||
      neoScore === undefined ||
      neoScore < 0 ||
      neoScore > 100 ||
      !phaScore.ok ||
      (phaScore.value !== null && (phaScore.value < 0 || phaScore.value > 100)) ||
      !h.ok ||
      nObs === undefined ||
      !arcDays.ok ||
      (arcDays.value !== null && arcDays.value < 0) ||
      !rating.ok ||
      !caDistLd.ok ||
      (caDistLd.value !== null && caDistLd.value < 0) ||
      !vInfKmS.ok
    ) {
      dropped++;
      continue;
    }

    const lastRun = typeof obj.lastRun === "string" && obj.lastRun.trim() ? obj.lastRun.trim() : null;
    if (lastRun && (latestRun === null || lastRun > latestRun)) {
      latestRun = lastRun;
    }

    objects.push({
      objectName: rawName.trim(),
      neoScore,
      phaScore: phaScore.value,
      h: h.value,
      nObs,
      arcDays: arcDays.value,
      rating: rating.value,
      caDistLd: caDistLd.value,
      vInfKmS: vInfKmS.value,
      lastRun,
    });
  }

  if (exceedsDropThreshold(dropped, record.data.length) || objects.length === 0) {
    return jplSchemaError(source, "too many invalid rows");
  }

  objects.sort(
    (a, b) =>
      b.neoScore - a.neoScore ||
      (b.phaScore ?? -1) - (a.phaScore ?? -1) ||
      a.objectName.localeCompare(b.objectName),
  );

  return {
    ok: true,
    data: {
      count,
      lastRun: latestRun,
      objects,
    },
  };
}
