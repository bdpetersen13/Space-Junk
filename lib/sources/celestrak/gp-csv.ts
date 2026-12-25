import type { PanelError } from "@/lib/panel-result";
import { classify } from "./classify";
import type { CompactRow } from "./compact";
import { catalogId, celestrakEpoch, decimal, readCsv } from "./csv";
import { sets, type SetId } from "./sets";

const gpColumns = [
  "OBJECT_NAME", "OBJECT_ID", "EPOCH", "MEAN_MOTION", "ECCENTRICITY", "INCLINATION",
  "RA_OF_ASC_NODE", "ARG_OF_PERICENTER", "MEAN_ANOMALY", "EPHEMERIS_TYPE",
  "CLASSIFICATION_TYPE", "NORAD_CAT_ID", "ELEMENT_SET_NO", "REV_AT_EPOCH", "BSTAR",
  "MEAN_MOTION_DOT", "MEAN_MOTION_DDOT",
] as const;

export type ElementRows = { rows: CompactRow[]; newestEpoch: string | null; dropped: number };

function schema(detail = "CelesTrak GP returned unexpected CSV columns."): PanelError {
  return { status: "error", kind: "schema", detail };
}

export function parseGpCsv(input: string, set: SetId): { status: "ready"; data: ElementRows } | PanelError {
  const csv = readCsv(input);
  if (!csv) return { status: "error", kind: "parse", detail: "CelesTrak GP returned unreadable CSV." };
  const [header, ...records] = csv;
  if (!header || !gpColumns.every((key) => header.includes(key)) || new Set(header).size !== header.length) return schema();
  const indexes = header as (typeof gpColumns)[number][];
  const index = Object.fromEntries(indexes.map((key, position) => [key, position])) as Record<(typeof gpColumns)[number], number>;

  const rows: CompactRow[] = [];
  let newestEpoch: string | null = null;
  let newestAt = -Infinity;
  for (const cells of records) {
    if (cells.length !== header.length) continue;
    const id = catalogId(cells[index.NORAD_CAT_ID]);
    const name = cells[index.OBJECT_NAME].trim();
    const epoch = celestrakEpoch(cells[index.EPOCH]);
    const n = decimal(cells[index.MEAN_MOTION]);
    const e = decimal(cells[index.ECCENTRICITY]);
    const i = decimal(cells[index.INCLINATION]);
    const raan = decimal(cells[index.RA_OF_ASC_NODE]);
    const argp = decimal(cells[index.ARG_OF_PERICENTER]);
    const m = decimal(cells[index.MEAN_ANOMALY]);
    const bstar = decimal(cells[index.BSTAR]);
    const ndot = decimal(cells[index.MEAN_MOTION_DOT]);
    const nddot = decimal(cells[index.MEAN_MOTION_DDOT]);
    if (!id || !name || !epoch || n <= 0 || e < 0 || e >= 1 || i < 0 || i > 180 ||
        ![n, e, i, raan, argp, m, bstar, ndot, nddot].every(Number.isFinite)) continue;
    const orbitClass = id === 25544 || id === 48274 ? "station" : classify(name, sets[set].defaultClass);
    rows.push([id, name, cells[index.OBJECT_ID], orbitClass, epoch, n, e, i, raan, argp, m, bstar, ndot, nddot]);
    const at = Date.parse(epoch);
    if (at > newestAt) {
      newestAt = at;
      newestEpoch = epoch;
    }
  }
  const dropped = records.length - rows.length;
  if (dropped > records.length / 100) return schema(`CelesTrak GP returned ${dropped} invalid element records out of ${records.length}.`);
  return { status: "ready", data: { rows, newestEpoch, dropped } };
}
