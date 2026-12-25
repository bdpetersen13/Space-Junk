import type { RawEnumEntry } from "@/lib/sources/ll2/enums";
import type { SpaceflightEvent } from "@/lib/sources/ll2/events";
import { selectHeroLaunch, type LaunchRecord } from "@/lib/sources/ll2/launches";
import {
  isWithinTimelineWindow,
  type TimelineItem,
  type TimelinePrecision,
} from "./types";

export const LAUNCH_TIMELINE_CAP = 5;
export const EVENT_TIMELINE_CAP = 5;

// Verified mission.type names from LL2 2.3.0 config/mission_types (contracts/launches-crew.md §1).
export const NOTABLE_LAUNCH_MISSION_TYPES: ReadonlySet<string> = new Set([
  "Human Exploration",
  "Astrophysics",
  "Planetary Science",
  "Heliophysics",
  "Earth Science",
  "Lunar Exploration",
  "Robotic Exploration",
  "Test Flight",
  "Resupply",
]);

export function mapLl2Precision(precision: RawEnumEntry | null): TimelinePrecision {
  if (!precision) return "minute";
  switch (precision.id) {
    case 0:
    case 1:
      return "minute";
    case 2:
      return "hour";
    case 3:
    case 4:
    case 5:
    case 6:
      return "day";
    default:
      return "month";
  }
}

export function buildLaunchTimelineItems(
  launches: readonly LaunchRecord[] | null | undefined,
  nowMs: number,
): TimelineItem[] {
  if (!launches || launches.length === 0) return [];
  const hero = selectHeroLaunch(launches, nowMs);

  const eligible = launches.filter((launch) => {
    if (!isWithinTimelineWindow(launch.netMs, nowMs)) return false;
    if (hero && launch.id === hero.id) return true;
    const missionType = launch.mission?.type;
    return Boolean(missionType && NOTABLE_LAUNCH_MISSION_TYPES.has(missionType));
  });

  const sorted = [...eligible].sort(
    (a, b) => a.netMs - b.netMs || a.id.localeCompare(b.id),
  );

  // Guarantee the hero launch stays inside the cap when it is in the window.
  let capped = sorted.slice(0, LAUNCH_TIMELINE_CAP);
  if (
    hero &&
    isWithinTimelineWindow(hero.netMs, nowMs) &&
    !capped.some((item) => item.id === hero.id)
  ) {
    capped = [hero, ...capped.slice(0, LAUNCH_TIMELINE_CAP - 1)].sort(
      (a, b) => a.netMs - b.netMs || a.id.localeCompare(b.id),
    );
  }

  return capped.map((launch) => {
    const isPast = launch.netMs < nowMs && !launch.status.heroEligible;
    const detailParts = [
      launch.rocket,
      launch.mission?.type,
      launch.pad?.shortLocation ?? launch.provider,
    ].filter(Boolean);

    return {
      id: `ll2-launch:${launch.id}`,
      at: new Date(launch.netMs).toISOString(),
      precision: mapLl2Precision(launch.netPrecision),
      kind: "launch",
      title: isPast ? `Launched: ${launch.title}` : launch.title,
      detail: detailParts.length > 0 ? detailParts.join(" · ") : undefined,
      source: "Launch Library 2",
      href: hero && launch.id === hero.id ? "/panels/launches-next" : "/panels/launches-upcoming",
    };
  });
}

export function buildEventTimelineItems(
  events: readonly SpaceflightEvent[] | null | undefined,
  nowMs: number,
): TimelineItem[] {
  if (!events || events.length === 0) return [];

  return events
    .filter((event) => isWithinTimelineWindow(event.dateMs, nowMs))
    .sort((a, b) => a.dateMs - b.dateMs || a.id.localeCompare(b.id))
    .slice(0, EVENT_TIMELINE_CAP)
    .map((event) => {
      const detailParts = [event.type, event.location].filter(Boolean);
      return {
        id: `ll2-event:${event.id}`,
        at: new Date(event.dateMs).toISOString(),
        precision: mapLl2Precision(event.datePrecision),
        kind: "event",
        title: event.name,
        detail: detailParts.length > 0 ? detailParts.join(" · ") : undefined,
        source: "Launch Library 2",
        href: "/panels/crew-events",
      };
    });
}
