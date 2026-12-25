import type { CompactRow, ElementsResponse, OrbitClass } from "@/lib/sources/celestrak/compact";
import { sets, type SetId } from "@/lib/sources/celestrak/sets";
import { elements } from "@/lib/sources/orbit/elements";
import type { OrbitPosition, SetFrame } from "./propagation-types";

export { setIds } from "@/lib/sources/celestrak/sets";
export function setLabel(set: SetId) {
  const label = sets[set].label;
  return set.endsWith("-debris") ? `${label} debris` : label;
}
export const classes = ["station", "payload", "rocket-body", "debris", "unknown"] as const;
export const classNames = {
  station: "Station", payload: "Payload", "rocket-body": "Rocket body", debris: "Debris", unknown: "Unknown",
} satisfies Record<OrbitClass, string>;
export const classCounts = {
  station: "Stations", payload: "Payloads", "rocket-body": "Rocket bodies", debris: "Debris", unknown: "Unknown",
} satisfies Record<OrbitClass, string>;
export const bands = { all: "All", leo: "LEO", meo: "MEO", geo: "GEO", other: "Other" } as const;
export type Band = keyof typeof bands;
export type OrbitObject = {
  id: number;
  row: CompactRow;
  name: string;
  class: OrbitClass;
  set: SetId;
  band: Exclude<Band, "all">;
  position?: OrbitPosition;
};

export type SetData = {
  status: ElementsResponse["status"] | "loading";
  result?: ElementsResponse;
  ready?: Extract<ElementsResponse, { status: "ready" }>;
};

export function mergeObjects(catalog: Partial<Record<SetId, Map<number, OrbitObject>>>, frames: SetFrame[], enabled: SetId[]) {
  const objects = new Map<number, OrbitObject>();
  for (const set of enabled) {
    const entries = catalog[set];
    if (!entries) continue;
    const frame = frames.find((item) => item.set === set);
    const positions = new Map<number, OrbitPosition>();
    if (frame) {
      frame.ids.forEach((id, i) => positions.set(id, {
        lat: frame.lat[i], lng: frame.lng[i], altitude: frame.altKm[i], speed: frame.speed[i],
      }));
    }
    for (const object of entries.values()) {
      const previous = objects.get(object.id);
      const position = positions.get(object.id);
      if (!previous || (!previous.position && position)) objects.set(object.id, { ...object, position });
    }
  }
  return [...objects.values()];
}

export function makeCatalog(rows: CompactRow[], set: SetId) {
  return new Map(rows.map((row) => {
    const [id, name, , objectClass] = row;
    const object: OrbitObject = { id, row, name, class: objectClass, set, band: elements(row).band };
    return [id, object];
  }));
}

export const utc = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
});
export const shortUtc = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC", hour: "2-digit", minute: "2-digit",
});
export const rounded = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });
