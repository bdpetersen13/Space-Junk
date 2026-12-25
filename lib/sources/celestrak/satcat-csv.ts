import type { PanelError, PanelResult } from "@/lib/panel-result";
import type { SatcatObjectType } from "./classify";
import type { OrbitResponseError } from "./compact";
import { catalogId, readCsv } from "./csv";

export type SatcatRecord = {
  id: number;
  name: string;
  intdes: string | null;
  objectType: SatcatObjectType | null;
  owner: string | null;
  launchDate: string | null;
  launchSite: string | null;
  opsStatus: string | null;
};

export type SatcatResponse = {
  status: "ready"; data: SatcatRecord; retrievedAt: string;
} | { status: "empty"; retrievedAt: string } | OrbitResponseError;

const columns = ["OBJECT_NAME", "OBJECT_ID", "NORAD_CAT_ID", "OBJECT_TYPE", "OPS_STATUS_CODE", "OWNER", "LAUNCH_DATE", "LAUNCH_SITE"] as const;
const schemaError: PanelError = { status: "error", kind: "schema", detail: "CelesTrak SATCAT returned an unexpected record format." };

export function parseSatcatCsv(body: string, id: number): PanelResult<SatcatRecord> {
  const csv = readCsv(body);
  if (!csv) return { status: "error", kind: "parse", detail: "CelesTrak SATCAT returned unreadable CSV." };
  const [header, ...rows] = csv;
  if (!header || !columns.every((key) => header.includes(key)) || new Set(header).size !== header.length) return schemaError;
  const idx = Object.fromEntries(columns.map((key) => [key, header.indexOf(key)])) as Record<(typeof columns)[number], number>;

  for (const row of rows) {
    if (row.length !== header.length || catalogId(row[idx.NORAD_CAT_ID]) === null) return schemaError;
    if (catalogId(row[idx.NORAD_CAT_ID]) !== id) continue;
    const cell = (key: (typeof columns)[number]) => row[idx[key]].trim() || null;
    const name = cell("OBJECT_NAME");
    const objectType = cell("OBJECT_TYPE");
    if (!name || (objectType !== null && objectType !== "PAY" && objectType !== "R/B" && objectType !== "DEB" && objectType !== "UNK")) return schemaError;
    return {
      status: "ready",
      data: {
        id, name, objectType, intdes: cell("OBJECT_ID"), owner: cell("OWNER"), launchDate: cell("LAUNCH_DATE"),
        launchSite: cell("LAUNCH_SITE"), opsStatus: cell("OPS_STATUS_CODE"),
      },
    };
  }
  return { status: "empty" };
}
