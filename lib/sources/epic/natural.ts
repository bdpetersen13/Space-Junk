import type { PanelResult } from "@/lib/panel-result";

export type EpicFrame = {
  id: string;
  image: string;
  capturedAt: string;
  latitude: number;
  longitude: number;
};
type EpicDay = { date: string; frames: [EpicFrame, ...EpicFrame[]] };

const schema = { status: "error", kind: "schema", detail: "NASA EPIC returned an unexpected natural-color frame format." } as const;

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

function readFrame(row: unknown): EpicFrame | null {
  const metadata = record(row);
  const coords = record(metadata?.centroid_coordinates);
  const { lat, lon } = coords ?? {};
  const { identifier, image, date } = metadata ?? {};
  if (typeof identifier !== "string" || !identifier.trim() ||
      typeof image !== "string" || !/^[a-z0-9_-]+$/i.test(image) ||
      typeof date !== "string" || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(date) ||
      typeof lat !== "number" || !Number.isFinite(lat) || Math.abs(lat) > 90 ||
      typeof lon !== "number" || !Number.isFinite(lon) || Math.abs(lon) > 180) return null;

  const capturedAt = `${date.replace(" ", "T")}Z`;
  const parsed = Date.parse(capturedAt);
  if (!Number.isFinite(parsed) || new Date(parsed).toISOString().slice(0, 19) !== capturedAt.slice(0, 19)) return null;
  return { id: identifier, image, capturedAt, latitude: lat, longitude: lon };
}

export function parseEpicNatural(raw: unknown): PanelResult<EpicDay> {
  if (!Array.isArray(raw)) return schema;
  const unique = new Map<string, EpicFrame>();
  for (const row of raw) {
    const frame = readFrame(row);
    if (!frame) return schema;
    unique.set(frame.id, frame);
  }
  const ordered = [...unique.values()].sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));
  const date = ordered.at(-1)?.capturedAt.slice(0, 10);
  if (!date) return { status: "empty" };
  const [first, ...rest] = ordered.filter(({ capturedAt }) => capturedAt.startsWith(date));
  return { status: "ready", data: { date, frames: [first, ...rest] } };
}

export function epicImagePath({ capturedAt, image }: EpicFrame) {
  const date = capturedAt.slice(0, 10).replaceAll("-", "/");
  return `natural/${date}/jpg/${image}.jpg`;
}
