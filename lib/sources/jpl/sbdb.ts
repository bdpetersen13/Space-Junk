import type { PanelError } from "@/lib/panel-result";
import {
  asRecord,
  checkSignature,
  jplSchemaError,
  parseFiniteNumber,
  parseNonNegativeInt,
  parseNullableNumber,
  type SelectResult,
} from "./ssd";

export const SBDB_SIGNATURE_VERSION = "1.3";

export type SbdbPhysParam = {
  value: number;
  sigma: number | null;
  units: string | null;
};

export type SbdbRecord = {
  des: string;
  fullname: string;
  neo: boolean;
  pha: boolean;
  orbitClassName: string | null;
  orbitClassCode: string | null;
  orbitId: string | null;
  moidAu: number | null;
  dataArcDays: number | null;
  nObsUsed: number | null;
  lastObs: string | null;
  h: SbdbPhysParam | null;
  diameterKm: SbdbPhysParam | null;
  jplUrl: string;
};

export type SbdbLookupResult =
  | { found: true; record: SbdbRecord }
  | { found: false; detail: string };

export type SbdbResponse =
  | { status: "ready"; data: SbdbRecord; retrievedAt: string }
  | { status: "empty"; detail: string; retrievedAt: string }
  | (PanelError & { retrievedAt: string });

const VALID_DESIGNATION_RE = /^[A-Za-z0-9 ]{1,40}$/;

export function isValidSbdbDesignation(des: string): boolean {
  const trimmed = des.trim();
  return trimmed.length > 0 && trimmed.length <= 40 && VALID_DESIGNATION_RE.test(des);
}

function readPhysParam(entries: unknown, targetName: string): SbdbPhysParam | null | "invalid" {
  if (entries === undefined || entries === null) return null;
  if (!Array.isArray(entries)) return "invalid";
  for (const rawEntry of entries) {
    const entry = asRecord(rawEntry);
    if (!entry || typeof entry.name !== "string") continue;
    if (entry.name !== targetName) continue;
    if (entry.value === null || entry.value === undefined || String(entry.value).trim() === "") {
      return null;
    }
    const value = parseFiniteNumber(entry.value);
    const sigma = parseNullableNumber(entry.sigma);
    if (value === undefined || !sigma.ok) return "invalid";
    const units = typeof entry.units === "string" && entry.units.trim() ? entry.units.trim() : null;
    return { value, sigma: sigma.value, units };
  }
  return null;
}

export function parseSbdbResponse(raw: unknown): SelectResult<SbdbLookupResult> {
  const source = "JPL SBDB";
  const record = asRecord(raw);
  if (!record) return jplSchemaError(source);

  const signatureError = checkSignature(record, SBDB_SIGNATURE_VERSION, source);
  if (signatureError) return signatureError;

  if (!record.object && (typeof record.message === "string" || Array.isArray(record.list))) {
    return {
      ok: true,
      data: {
        found: false,
        detail: "Object not yet listed in the JPL Small-Body Database.",
      },
    };
  }

  const object = asRecord(record.object);
  if (!object || typeof object.des !== "string" || !object.des.trim()) {
    return jplSchemaError(source, "missing object metadata");
  }

  const des = object.des.trim();
  const fullname = typeof object.fullname === "string" && object.fullname.trim() ? object.fullname.trim() : des;
  const neo = Boolean(object.neo);
  const pha = Boolean(object.pha);

  const orbitClass = asRecord(object.orbit_class);
  const orbitClassName =
    orbitClass && typeof orbitClass.name === "string" && orbitClass.name.trim() ? orbitClass.name.trim() : null;
  const orbitClassCode =
    orbitClass && typeof orbitClass.code === "string" && orbitClass.code.trim() ? orbitClass.code.trim() : null;

  const orbit = asRecord(record.orbit);
  const orbitId =
    typeof object.orbit_id === "string" && object.orbit_id.trim()
      ? object.orbit_id.trim()
      : orbit && typeof orbit.orbit_id === "string" && orbit.orbit_id.trim()
        ? orbit.orbit_id.trim()
        : null;

  const moid = orbit ? parseNullableNumber(orbit.moid) : { ok: true as const, value: null };
  const dataArc = orbit ? parseNullableNumber(orbit.data_arc) : { ok: true as const, value: null };
  if (!moid.ok || !dataArc.ok) {
    return jplSchemaError(source, "invalid orbit parameters");
  }

  let nObsUsed: number | null = null;
  if (orbit && orbit.n_obs_used !== undefined && orbit.n_obs_used !== null && String(orbit.n_obs_used).trim() !== "") {
    const parsedObs = parseNonNegativeInt(orbit.n_obs_used);
    if (parsedObs === undefined) return jplSchemaError(source, "invalid n_obs_used");
    nObsUsed = parsedObs;
  }

  const lastObs =
    orbit && typeof orbit.last_obs === "string" && orbit.last_obs.trim() ? orbit.last_obs.trim() : null;

  const h = readPhysParam(record.phys_par, "H");
  const diameterKm = readPhysParam(record.phys_par, "diameter");
  if (h === "invalid" || diameterKm === "invalid") {
    return jplSchemaError(source, "invalid phys_par");
  }

  return {
    ok: true,
    data: {
      found: true,
      record: {
        des,
        fullname,
        neo,
        pha,
        orbitClassName,
        orbitClassCode,
        orbitId,
        moidAu: moid.value,
        dataArcDays: dataArc.value,
        nObsUsed,
        lastObs,
        h,
        diameterKm,
        jplUrl: `https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=${encodeURIComponent(des)}`,
      },
    },
  };
}
