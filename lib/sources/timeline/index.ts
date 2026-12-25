import type { MeteorShowerEntry } from "@/app/panels/sky-calendar/meteor-showers";
import type { SocratesPair } from "@/lib/sources/celestrak/socrates-html";
import type { Disaster } from "@/lib/sources/gdacs/events";
import type { CadRow } from "@/lib/sources/jpl/cad";
import type { SpaceflightEvent } from "@/lib/sources/ll2/events";
import type { LaunchRecord } from "@/lib/sources/ll2/launches";
import type { ForecastKp } from "@/lib/sources/swpc/kp";
import type { Quake } from "@/lib/sources/usgs/feed";
import {
  buildCadTimelineItems,
  buildGdacsTimelineItems,
  buildKpForecastTimelineItems,
  buildSocratesTimelineItems,
  buildUsgsTimelineItems,
} from "./hazards-and-space";
import { buildEventTimelineItems, buildLaunchTimelineItems } from "./ll2";
import {
  buildGlobalEclipseTimelineItems,
  buildMeteorShowerTimelineItems,
  buildMoonPhaseTimelineItems,
} from "./sky";
import type { TimelineItem } from "./types";

export type BuildOverviewTimelineInput = {
  nowMs: number;
  launches?: readonly LaunchRecord[] | null;
  events?: readonly SpaceflightEvent[] | null;
  cadApproaches?: readonly CadRow[] | null;
  socratesPairs?: readonly SocratesPair[] | null;
  kpForecast?: readonly ForecastKp[] | null;
  gdacsDisasters?: readonly Disaster[] | null;
  usgsSignificantQuakes?: readonly Quake[] | null;
  meteorShowers?: readonly MeteorShowerEntry[];
  meteorValidForYear?: number;
};

export function buildOverviewTimelineItems(
  input: BuildOverviewTimelineInput,
): TimelineItem[] {
  const { nowMs } = input;
  const merged: TimelineItem[] = [
    ...buildLaunchTimelineItems(input.launches, nowMs),
    ...buildEventTimelineItems(input.events, nowMs),
    ...buildCadTimelineItems(input.cadApproaches, nowMs),
    ...buildSocratesTimelineItems(input.socratesPairs, nowMs),
    ...buildKpForecastTimelineItems(input.kpForecast, nowMs),
    ...buildGdacsTimelineItems(input.gdacsDisasters, nowMs),
    ...buildUsgsTimelineItems(input.usgsSignificantQuakes, nowMs),
    ...buildMoonPhaseTimelineItems(nowMs),
    ...buildMeteorShowerTimelineItems(
      nowMs,
      input.meteorShowers,
      input.meteorValidForYear,
    ),
    ...buildGlobalEclipseTimelineItems(nowMs),
  ];

  return merged.sort(
    (a, b) => Date.parse(a.at) - Date.parse(b.at) || a.id.localeCompare(b.id),
  );
}

export * from "./types";
export * from "./ll2";
export * from "./hazards-and-space";
export * from "./sky";
