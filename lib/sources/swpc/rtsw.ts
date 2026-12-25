import { parseSwpcTime } from "./time";

export const rtswBucketMs = 5 * 60_000;
export const rtswBucketCount = 24 * 12;
export const rtswStaleAfterMs = 15 * 60_000;

type ActiveSample = {
  observedAt: number;
  source: string;
  primary: number | null;
  secondary: number | null;
};

type RtswBucket = Pick<ActiveSample, "primary" | "secondary" | "source">;
type SourceChange = { observedAt: number; source: string; previous: string };

export type RtswSeries = {
  latestTime: number | null;
  lastActive: ActiveSample | null;
  firstBucketAt: number;
  buckets: (RtswBucket | null)[];
  sourceChanges: SourceChange[];
};

export function firstRtswBucket(latestTime: number) {
  return (Math.floor(latestTime / rtswBucketMs) - rtswBucketCount + 1) * rtswBucketMs;
}

function isReading(value: unknown): value is number | null {
  return value === null || (typeof value === "number" && Number.isFinite(value));
}

function mean(samples: ActiveSample[], field: "primary" | "secondary") {
  let count = 0;
  let sum = 0;

  for (const sample of samples) {
    const value = sample[field];
    if (value === null) continue;
    count++;
    sum += value;
  }
  return count === 0 ? null : Math.round(sum / count * 1_000) / 1_000;
}

function reduceRtsw(raw: unknown, primaryKey: string, secondaryKey: string): RtswSeries | null {
  if (!Array.isArray(raw)) return null;

  let latestTime: number | null = null;
  const active = new Map<number, ActiveSample>();
  for (const value of raw as unknown[]) {
    if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
    const row = value as Record<string, unknown>;
    const observedAt = parseSwpcTime(row.time_tag);
    const { active: isActive, source } = row;
    const primary = row[primaryKey];
    const secondary = row[secondaryKey];
    if (observedAt === null || typeof isActive !== "boolean" || typeof source !== "string" || !source.trim() ||
      !isReading(primary) || !isReading(secondary)) return null;

    latestTime = latestTime === null ? observedAt : Math.max(latestTime, observedAt);
    if (isActive && !active.has(observedAt)) active.set(observedAt, { observedAt, source, primary, secondary });
  }

  if (latestTime === null) return { latestTime, lastActive: null, firstBucketAt: 0, buckets: [], sourceChanges: [] };

  const firstBucketAt = firstRtswBucket(latestTime);
  const samples = [...active.values()].filter((sample) => sample.observedAt >= firstBucketAt)
    .sort((a, b) => a.observedAt - b.observedAt);
  const bucketSamples = Array.from({ length: rtswBucketCount }, () => [] as ActiveSample[]);
  const sourceChanges: SourceChange[] = [];
  let previous: string | undefined;
  for (const sample of samples) {
    const { observedAt, source } = sample;
    if (previous !== undefined && previous !== source) sourceChanges.push({ observedAt, source, previous });
    previous = source;
    bucketSamples[Math.floor((observedAt - firstBucketAt) / rtswBucketMs)].push(sample);
  }
  const buckets = bucketSamples.map((bucket) => {
    const latest = bucket.at(-1);
    return latest ? { primary: mean(bucket, "primary"), secondary: mean(bucket, "secondary"), source: latest.source } : null;
  });
  return { latestTime, lastActive: samples.at(-1) ?? null, firstBucketAt, buckets, sourceChanges };
}

export function parseRtswWind(raw: unknown) {
  return reduceRtsw(raw, "proton_speed", "proton_density");
}

export function parseRtswMag(raw: unknown) {
  return reduceRtsw(raw, "bt", "bz_gsm");
}
