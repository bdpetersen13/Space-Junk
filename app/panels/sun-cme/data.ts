import "server-only";
import { getCmes30d } from "@/lib/server/sources/donki";

export function getCoronalMassEjections(now: Date) {
  return getCmes30d(now);
}
