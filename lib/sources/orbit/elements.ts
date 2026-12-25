import type { CompactRow } from "@/lib/sources/celestrak/compact";

export type AltitudeBand = "leo" | "meo" | "geo" | "other";

const gravity = 398_600.4418;
const earthRadius = 6_378.137;

export function elements(row: CompactRow) {
  const [, , , , , motion, eccentricity] = row;
  const n = motion * 2 * Math.PI / 86_400;
  const axis = Math.cbrt(gravity / (n * n));
  const perigeeKm = axis * (1 - eccentricity) - earthRadius;
  const apogeeKm = axis * (1 + eccentricity) - earthRadius;
  let band: AltitudeBand = "other";
  if (perigeeKm >= 0 && apogeeKm < 2_000) band = "leo";
  else if (perigeeKm >= 35_586 && apogeeKm <= 35_986) band = "geo";
  else if (perigeeKm >= 2_000 && apogeeKm < 35_586) band = "meo";
  return { perigeeKm, apogeeKm, periodMinutes: 1_440 / motion, band };
}

export function epochAge(now: number, epoch: number | string) {
  const elapsed = now - (typeof epoch === "string" ? Date.parse(epoch) : epoch);
  const hours = Math.abs(elapsed) / 3_600_000;
  if (!Number.isFinite(hours)) return "age unavailable";
  if (hours < 1) return elapsed < 0 ? "in less than 1 h" : "less than 1 h old";
  const duration = hours < 24 ? `${Math.floor(hours)} h` : `${Math.floor(hours / 24)} d`;
  return elapsed < 0 ? `in ${duration}` : `${duration} old`;
}
