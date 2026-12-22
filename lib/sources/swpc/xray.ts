import { parseSwpcTime } from "./time";

export type XrayRange = "1d" | "7d";
// Offset in seconds from startsAt keeps the full flux value within the cache budget.
export type FluxPoint = [offset: number, flux: number];
export type XraySeries = {
  startsAt: number;
  endsAt: number;
  dayPeak: FluxPoint;
  long: FluxPoint[];
  short: FluxPoint[];
};

const minute = 60_000;
const sampling = {
  "1d": { minutes: 1_440, long: 1, short: 5 },
  "7d": { minutes: 10_080, long: 10, short: 30 },
} satisfies Record<XrayRange, { minutes: number; long: number; short: number }>;

export const flareBands = [
  { letter: "A", base: 1e-8 },
  { letter: "B", base: 1e-7 },
  { letter: "C", base: 1e-6 },
  { letter: "M", base: 1e-5 },
  { letter: "X", base: 1e-4 },
] as const;

export function fluxClass(flux: number) {
  const band = flareBands.findLast(({ base }) => flux >= base) ?? flareBands[0];
  return `${band.letter}${(flux / band.base).toFixed(1)}`;
}

export function formatFlareClass(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = /^([ABCMX])(\d+(?:\.\d+)?)$/.exec(value.trim().toUpperCase());
  if (!match) return null;
  const amount = Number(match[2]);
  return Number.isFinite(amount) ? `${match[1]}${amount.toFixed(1)}` : null;
}

export function isStrongFlare(value: string) {
  return /^[CMX]/.test(value);
}

function sample(readings: [number, number][], startsAt: number, endsAt: number, interval: number): FluxPoint[] {
  const buckets = new Map<number, FluxPoint>();
  for (const [time, flux] of readings) {
    if (time <= startsAt || time > endsAt) continue;
    const bucket = Math.floor((endsAt - time) / (interval * minute));
    const offset = (time - startsAt) / 1_000;
    const previous = buckets.get(bucket);
    if (!previous || previous[0] <= offset) buckets.set(bucket, [offset, flux]);
  }
  return [...buckets.values()].sort(([left], [right]) => left - right);
}

export function parseXray(raw: unknown, range: XrayRange): XraySeries | null {
  if (!Array.isArray(raw)) return null;
  const long: [number, number][] = [];
  const short: [number, number][] = [];
  let endsAt = -Infinity;
  for (const entry of raw as unknown[]) {
    if (entry === null || typeof entry !== "object" ||
        !("energy" in entry) || !("time_tag" in entry) || !("flux" in entry)) continue;
    const { energy, time_tag, flux } = entry;
    if (typeof time_tag !== "string" || !time_tag.endsWith("Z") ||
        typeof flux !== "number" || !Number.isFinite(flux) || flux <= 0) continue;
    const time = parseSwpcTime(time_tag);
    if (time === null) continue;
    if (energy === "0.1-0.8nm") {
      long.push([time, flux]);
      endsAt = Math.max(endsAt, time);
    } else if (energy === "0.05-0.4nm") {
      short.push([time, flux]);
    }
  }
  if (!long.length) return null;
  const resolution = sampling[range];
  const startsAt = endsAt - resolution.minutes * minute;
  const dayStartsAt = Math.floor(endsAt / 86_400_000) * 86_400_000;
  let dayPeak: FluxPoint = [0, 0];
  for (const [time, flux] of long) {
    if (time >= dayStartsAt && flux > dayPeak[1]) dayPeak = [(time - startsAt) / 1_000, flux];
  }
  return {
    startsAt,
    endsAt,
    dayPeak,
    long: sample(long, startsAt, endsAt, resolution.long),
    short: sample(short, startsAt, endsAt, resolution.short),
  };
}
