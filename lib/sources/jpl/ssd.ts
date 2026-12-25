import type { PanelError } from "@/lib/panel-result";

export type SelectResult<T> = { ok: true; data: T } | PanelError;

export function jplSchemaError(source: string, reason?: string): PanelError {
  return {
    status: "error",
    kind: "schema",
    detail: reason ? `${source} returned an unexpected response format (${reason}).` : `${source} returned an unexpected response format.`,
  };
}

export function asRecord(value: unknown): Record<string, unknown> | undefined {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return undefined;
}

export function checkSignature(
  payload: Record<string, unknown>,
  expectedVersion: string,
  source: string,
): PanelError | null {
  const signature = asRecord(payload.signature);
  if (!signature || typeof signature.version !== "string" || !signature.version.trim()) {
    return jplSchemaError(source, "missing signature");
  }
  if (signature.version !== expectedVersion) {
    console.warn(`[JPL SSD] ${source} signature version ${signature.version} differs from contract ${expectedVersion}.`);
  }
  return null;
}

export function parseRowCount(value: unknown): number | undefined {
  if (typeof value === "number") {
    return Number.isSafeInteger(value) && value >= 0 ? value : undefined;
  }
  if (typeof value === "string" && /^\d+$/.test(value.trim())) {
    const parsed = Number(value.trim());
    return Number.isSafeInteger(parsed) ? parsed : undefined;
  }
  return undefined;
}

export function columns(
  fields: unknown,
  required: readonly string[],
  source: string,
): { ok: true; map: Map<string, number> } | PanelError {
  if (!Array.isArray(fields) || fields.some((field) => typeof field !== "string")) {
    return jplSchemaError(source, "invalid fields array");
  }
  const map = new Map<string, number>();
  for (let index = 0; index < fields.length; index++) {
    const name = fields[index] as string;
    if (map.has(name)) {
      return jplSchemaError(source, `duplicate column ${name}`);
    }
    map.set(name, index);
  }
  for (const name of required) {
    if (!map.has(name)) {
      return jplSchemaError(source, `missing column ${name}`);
    }
  }
  return { ok: true, map };
}

export function readCell(row: readonly unknown[], map: ReadonlyMap<string, number>, name: string): unknown {
  const index = map.get(name);
  return index === undefined ? undefined : row[index];
}

export function parseFiniteNumber(value: unknown): number | undefined {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return undefined;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

export function parseNullableNumber(value: unknown): { ok: true; value: number | null } | { ok: false } {
  if (value === null || value === undefined) return { ok: true, value: null };
  if (typeof value === "string" && !value.trim()) return { ok: true, value: null };
  const parsed = parseFiniteNumber(value);
  return parsed === undefined ? { ok: false } : { ok: true, value: parsed };
}

export function parseNonNegativeInt(value: unknown): number | undefined {
  const parsed = parseFiniteNumber(value);
  return parsed !== undefined && Number.isInteger(parsed) && parsed >= 0 ? parsed : undefined;
}

export function exceedsDropThreshold(droppedRows: number, totalRows: number): boolean {
  return totalRows > 0 && droppedRows / totalRows > 0.1;
}
