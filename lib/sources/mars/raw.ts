import type { PanelError } from "@/lib/panel-result";

export type MarsRoverId = "mars2020" | "msl";

export type MarsRawImage = {
  id: string;
  sol: number;
  takenAtUtc: string;
  takenAtMs: number;
  instrument: string;
  smallUrl: string;
  largeUrl: string;
  title: string | null;
  caption: string | null;
  credit: string;
  sampleType: string | null;
  link: string | null;
};

export type MarsRoverFeed = {
  rover: MarsRoverId;
  latestSol: number | null;
  images: MarsRawImage[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function cleanString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function normalizeUtcTimestamp(raw: unknown): { iso: string; ms: number } | null {
  const str = cleanString(raw);
  if (!str) return null;
  const hasZone = /Z$|[+-]\d{2}:\d{2}$/i.test(str);
  const withZone = hasZone ? str : `${str}Z`;
  const ms = Date.parse(withZone);
  if (!Number.isFinite(ms)) return null;
  return { iso: new Date(ms).toISOString(), ms };
}

function isHttpUrl(value: string | null): value is string {
  return value !== null && /^https?:\/\//i.test(value);
}

export function parseMarsRawFeed(
  raw: unknown,
  rover: MarsRoverId,
  maxItems = 6,
): MarsRoverFeed | PanelError {
  if (!isRecord(raw) || !Array.isArray(raw.images)) {
    return {
      status: "error",
      kind: "schema",
      detail: `NASA Mars raw-image feed (${rover}) returned an unexpected response format.`,
    };
  }

  const parsedImages: MarsRawImage[] = [];
  for (const item of raw.images) {
    if (!isRecord(item)) {
      return {
        status: "error",
        kind: "schema",
        detail: `NASA Mars raw-image feed (${rover}) contained a non-object image entry.`,
      };
    }

    const rawId = item.imageid;
    const id = typeof rawId === "number" && Number.isFinite(rawId) ? String(rawId) : cleanString(rawId);
    const sol = typeof item.sol === "number" && Number.isInteger(item.sol) && item.sol >= 0 ? item.sol : null;
    const timestamp = normalizeUtcTimestamp(item.date_taken_utc);
    const camera = isRecord(item.camera) ? item.camera : null;
    const instrument = camera ? cleanString(camera.instrument) : null;
    const files = isRecord(item.image_files) ? item.image_files : null;
    const smallUrl = files ? cleanString(files.small) : null;
    const largeUrl = files ? cleanString(files.large) ?? cleanString(files.medium) ?? smallUrl : null;

    if (!id || sol === null || !timestamp || !instrument || !isHttpUrl(smallUrl) || !isHttpUrl(largeUrl)) {
      return {
        status: "error",
        kind: "schema",
        detail: `NASA Mars raw-image feed (${rover}) returned an image missing required metadata.`,
      };
    }

    parsedImages.push({
      id,
      sol,
      takenAtUtc: timestamp.iso,
      takenAtMs: timestamp.ms,
      instrument,
      smallUrl,
      largeUrl,
      title: cleanString(item.title),
      caption: cleanString(item.caption),
      credit: cleanString(item.credit) ?? "NASA/JPL-Caltech",
      sampleType: cleanString(item.sample_type),
      link: isHttpUrl(cleanString(item.link)) ? cleanString(item.link) : null,
    });
  }

  const nonThumbnails = parsedImages.filter(
    (image) => image.sampleType?.toLowerCase() !== "thumbnail",
  );
  const candidates = nonThumbnails.length > 0 ? nonThumbnails : parsedImages;
  const fullFirst = [
    ...candidates.filter((image) => image.sampleType?.toLowerCase() === "full"),
    ...candidates.filter((image) => image.sampleType?.toLowerCase() !== "full"),
  ];
  const selected = fullFirst.slice(0, maxItems);
  const latestSol = selected.length > 0
    ? Math.max(...selected.map((image) => image.sol))
    : null;

  return {
    rover,
    latestSol,
    images: selected,
  };
}
