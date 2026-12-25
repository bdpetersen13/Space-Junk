import {
  NextGlobalSolarEclipse,
  NextLunarEclipse,
  NextMoonQuarter,
  SearchGlobalSolarEclipse,
  SearchLunarEclipse,
  SearchMoonQuarter,
} from "astronomy-engine";
import {
  IMO_2027_VALID_FOR,
  meteorShowers2027,
  type MeteorShowerEntry,
} from "@/app/panels/sky-calendar/meteor-showers";
import {
  isWithinTimelineWindow,
  timelineWindow,
  type TimelineItem,
} from "./types";

const MOON_QUARTER_TITLES = [
  "New Moon",
  "First Quarter",
  "Full Moon",
  "Last Quarter",
] as const;

export function buildMoonPhaseTimelineItems(nowMs: number): TimelineItem[] {
  const { startMs, endMs } = timelineWindow(nowMs);
  const items: TimelineItem[] = [];

  let mq = SearchMoonQuarter(new Date(startMs));
  while (mq.time.date.getTime() <= endMs) {
    const timeMs = mq.time.date.getTime();
    if (timeMs >= startMs) {
      const title = MOON_QUARTER_TITLES[mq.quarter] ?? "New Moon";
      items.push({
        id: `sky-moon:${mq.quarter}:${timeMs}`,
        at: new Date(timeMs).toISOString(),
        precision: "minute",
        kind: "moon",
        title,
        detail: timeMs < nowMs ? "Lunar phase reached" : "Lunar phase",
        source: "Computed (astronomy-engine)",
        href: "/panels/sky-calendar",
      });
    }
    mq = NextMoonQuarter(mq);
  }

  return items;
}

function parseShowerPeakUtcMs(shower: MeteorShowerEntry): {
  peakMs: number;
  hasExplicitHour: boolean;
} | null {
  if (shower.peakNoteUtc) {
    const hmMatch = /(\d{1,2})h(?:\s*(\d{1,2})m)?\s*UTC/i.exec(shower.peakNoteUtc);
    if (hmMatch) {
      const hh = hmMatch[1].padStart(2, "0");
      const mm = (hmMatch[2] ?? "00").padStart(2, "0");
      const parsed = Date.parse(`${shower.peakDate}T${hh}:${mm}:00Z`);
      if (Number.isFinite(parsed)) {
        return { peakMs: parsed, hasExplicitHour: true };
      }
    }
  }
  const fallback = Date.parse(`${shower.peakDate}T00:00:00Z`);
  return Number.isFinite(fallback)
    ? { peakMs: fallback, hasExplicitHour: false }
    : null;
}

export function buildMeteorShowerTimelineItems(
  nowMs: number,
  showers: readonly MeteorShowerEntry[] = meteorShowers2027,
  validForYear: number = IMO_2027_VALID_FOR,
): TimelineItem[] {
  const items: TimelineItem[] = [];

  for (const shower of showers) {
    if (shower.validFor !== validForYear) continue;
    const parsed = parseShowerPeakUtcMs(shower);
    if (!parsed) continue;
    if (new Date(parsed.peakMs).getUTCFullYear() !== validForYear) continue;
    if (!isWithinTimelineWindow(parsed.peakMs, nowMs)) continue;

    const zhrLabel =
      shower.zhr === "Var"
        ? "Variable ZHR"
        : `ZHR ~${shower.zhr}${shower.zhrPlus ? "+" : ""}/h`;
    const isPast = parsed.peakMs < nowMs;

    items.push({
      id: `imo-meteor:${shower.code}:${shower.peakDate}`,
      at: new Date(parsed.peakMs).toISOString(),
      precision: parsed.hasExplicitHour ? "hour" : "day",
      kind: "meteor",
      title: isPast ? `${shower.name} peak passed` : `${shower.name} peak`,
      detail: shower.peakNoteUtc ? `${zhrLabel} · ${shower.peakNoteUtc}` : zhrLabel,
      source: "IMO Meteor Shower Calendar",
      href: "/panels/sky-calendar",
    });
  }

  return items.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

function capitalize(word: string): string {
  return word.length > 0 ? word[0].toUpperCase() + word.slice(1) : word;
}

export function buildGlobalEclipseTimelineItems(nowMs: number): TimelineItem[] {
  const { startMs, endMs } = timelineWindow(nowMs);
  const items: TimelineItem[] = [];

  let solar = SearchGlobalSolarEclipse(new Date(startMs));
  while (solar.peak.date.getTime() <= endMs) {
    const peakMs = solar.peak.date.getTime();
    if (peakMs >= startMs) {
      const label = `${capitalize(String(solar.kind))} solar eclipse`;
      items.push({
        id: `sky-eclipse:solar:${peakMs}`,
        at: new Date(peakMs).toISOString(),
        precision: "minute",
        kind: "eclipse",
        title: peakMs < nowMs ? `${label} peaked` : label,
        detail: "Global peak",
        source: "Computed (astronomy-engine)",
        href: "/panels/sky-calendar",
      });
    }
    solar = NextGlobalSolarEclipse(solar.peak);
  }

  let lunar = SearchLunarEclipse(new Date(startMs));
  while (lunar.peak.date.getTime() <= endMs) {
    const peakMs = lunar.peak.date.getTime();
    if (peakMs >= startMs) {
      const label = `${capitalize(String(lunar.kind))} lunar eclipse`;
      items.push({
        id: `sky-eclipse:lunar:${peakMs}`,
        at: new Date(peakMs).toISOString(),
        precision: "minute",
        kind: "eclipse",
        title: peakMs < nowMs ? `${label} peaked` : label,
        detail: "Global peak",
        source: "Computed (astronomy-engine)",
        href: "/panels/sky-calendar",
      });
    }
    lunar = NextLunarEclipse(lunar.peak);
  }

  return items.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}
