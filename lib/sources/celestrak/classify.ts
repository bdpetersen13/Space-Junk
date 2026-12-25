import type { OrbitClass } from "./compact";

const catalogTypes = { PAY: "payload", "R/B": "rocket-body", DEB: "debris", UNK: "unknown" } as const;
export type SatcatObjectType = keyof typeof catalogTypes;

export function classify(name: string, defaultClass: OrbitClass = "unknown", satcatType?: SatcatObjectType | null): OrbitClass {
  if (satcatType) return catalogTypes[satcatType];
  if (name.includes(" DEB")) return "debris";
  if (name.includes("R/B")) return name.includes("&") ? "payload" : "rocket-body";
  return defaultClass;
}
