import type { OrbitClass } from "./compact";

type SetDefinition = { label: string; query: "GROUP" | "NAME" | "SPECIAL"; value: string; defaultClass: OrbitClass };

export const sets = {
  stations: { label: "Stations", query: "GROUP", value: "stations", defaultClass: "payload" },
  visual: { label: "Brightest", query: "GROUP", value: "visual", defaultClass: "payload" },
  active: { label: "Active satellites", query: "GROUP", value: "active", defaultClass: "payload" },
  "last-30-days": { label: "Launched in last 30 days", query: "GROUP", value: "last-30-days", defaultClass: "payload" },
  decaying: { label: "Potential decays", query: "SPECIAL", value: "DECAYING", defaultClass: "unknown" },
  "fengyun-1c-debris": { label: "Fengyun-1C", query: "GROUP", value: "fengyun-1c-debris", defaultClass: "debris" },
  "iridium-33-debris": { label: "Iridium 33", query: "GROUP", value: "iridium-33-debris", defaultClass: "debris" },
  "cosmos-2251-debris": { label: "Cosmos 2251", query: "GROUP", value: "cosmos-2251-debris", defaultClass: "debris" },
  "cosmos-1408-debris": { label: "Cosmos 1408", query: "NAME", value: "COSMOS 1408 DEB", defaultClass: "debris" },
} as const satisfies Record<string, SetDefinition>;

export type SetId = keyof typeof sets;
export type SmallSetId = Exclude<SetId, "active">;
export const setIds = Object.keys(sets) as SetId[];

export function isSetId(value: string): value is SetId {
  return Object.hasOwn(sets, value);
}
