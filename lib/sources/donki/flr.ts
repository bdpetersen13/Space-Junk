import { formatFlareClass } from "../swpc/xray";
import { asRecord, dateTime, eventLink, nonempty } from "./event-fields";

export type DonkiFlare = {
  id: string;
  beginAt: number | null;
  maxAt: number | null;
  endAt: number | null;
  maxClass: string;
  location: string | null;
  link: string | null;
};

export function parseDonkiFlares(raw: unknown): DonkiFlare[] | null {
  if (!Array.isArray(raw)) return null;
  const flares = new Map<string, DonkiFlare>();
  for (const entry of raw as unknown[]) {
    const row = asRecord(entry);
    if (!row) return null;
    const id = nonempty(row.flrID);
    const maxClass = formatFlareClass(row.classType);
    const beginAt = dateTime(row.beginTime);
    const maxAt = dateTime(row.peakTime);
    if (!id || !maxClass || (beginAt === null && maxAt === null)) return null;
    flares.set(id, {
      id, beginAt, maxAt, maxClass,
      endAt: dateTime(row.endTime),
      location: nonempty(row.sourceLocation),
      link: eventLink(row.link),
    });
  }
  return [...flares.values()].sort((left, right) => (right.maxAt ?? right.beginAt ?? 0) - (left.maxAt ?? left.beginAt ?? 0));
}
