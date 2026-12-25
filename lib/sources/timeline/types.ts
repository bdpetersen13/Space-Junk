export type TimelinePrecision = "minute" | "hour" | "day" | "month";

export type TimelineKind =
  | "launch"
  | "event"
  | "approach"
  | "conjunction"
  | "space-weather"
  | "quake"
  | "disaster"
  | "moon"
  | "meteor"
  | "eclipse";

export type TimelineCategory =
  | "launches"
  | "events"
  | "approaches"
  | "space-weather"
  | "earth"
  | "sky";

export type TimelineItem = {
  id: string;
  at: string;
  precision: TimelinePrecision;
  kind: TimelineKind;
  title: string;
  detail?: string;
  source: string;
  href: string;
};

export const TIMELINE_PAST_MS = 24 * 3_600_000;
export const TIMELINE_FUTURE_MS = 7 * 24 * 3_600_000;

export function timelineWindow(nowMs: number): { startMs: number; endMs: number } {
  return {
    startMs: nowMs - TIMELINE_PAST_MS,
    endMs: nowMs + TIMELINE_FUTURE_MS,
  };
}

export function isWithinTimelineWindow(atMs: number, nowMs: number): boolean {
  const { startMs, endMs } = timelineWindow(nowMs);
  return Number.isFinite(atMs) && atMs >= startMs && atMs <= endMs;
}

export function categoryForTimelineKind(kind: TimelineKind): TimelineCategory {
  switch (kind) {
    case "launch":
      return "launches";
    case "event":
      return "events";
    case "approach":
    case "conjunction":
      return "approaches";
    case "space-weather":
      return "space-weather";
    case "quake":
    case "disaster":
      return "earth";
    case "moon":
    case "meteor":
    case "eclipse":
      return "sky";
  }
}
