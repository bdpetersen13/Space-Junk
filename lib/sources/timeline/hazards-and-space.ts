import type { SocratesPair } from "@/lib/sources/celestrak/socrates-html";
import type { Disaster } from "@/lib/sources/gdacs/events";
import type { CadRow } from "@/lib/sources/jpl/cad";
import { kpBlockMs, type ForecastKp } from "@/lib/sources/swpc/kp";
import type { Quake } from "@/lib/sources/usgs/feed";
import {
  TIMELINE_PAST_MS,
  isWithinTimelineWindow,
  type TimelineItem,
} from "./types";

export const CAD_TIMELINE_CAP = 5;
export const CAD_MAX_DIST_LD = 5;
export const SOCRATES_TIMELINE_CAP = 1;
export const SOCRATES_MIN_SPEED_KMS = 0.5;
export const KP_FORECAST_TIMELINE_CAP = 2;
export const GDACS_TIMELINE_CAP = 3;
export const USGS_TIMELINE_CAP = 3;

function formatUtcBlockRange(startMs: number): string {
  const startHour = new Date(startMs).getUTCHours();
  const endHour = startHour + 3;
  return `${String(startHour).padStart(2, "0")}–${String(endHour).padStart(2, "0")} UTC`;
}

export function buildCadTimelineItems(
  approaches: readonly CadRow[] | null | undefined,
  nowMs: number,
): TimelineItem[] {
  if (!approaches || approaches.length === 0) return [];

  return approaches
    .filter(
      (row) =>
        row.distLd <= CAD_MAX_DIST_LD &&
        isWithinTimelineWindow(row.approxUtcMinuteMs, nowMs),
    )
    .sort((a, b) => a.approxUtcMinuteMs - b.approxUtcMinuteMs || a.distAu - b.distAu)
    .slice(0, CAD_TIMELINE_CAP)
    .map((row) => {
      const isPast = row.approxUtcMinuteMs < nowMs;
      return {
        id: `jpl-cad:${row.des}:${row.approxUtcMinuteMs}`,
        at: new Date(row.approxUtcMinuteMs).toISOString(),
        precision: "minute",
        kind: "approach",
        title: isPast ? `Asteroid ${row.des} passed close` : row.des,
        detail: `${row.distLd.toFixed(2)} LD · ${row.vRelKmS.toFixed(1)} km/s`,
        source: "JPL CNEOS",
        href: "/panels/neows",
      };
    });
}

export function buildSocratesTimelineItems(
  pairs: readonly SocratesPair[] | null | undefined,
  nowMs: number,
): TimelineItem[] {
  if (!pairs || pairs.length === 0) return [];

  const topPair = [...pairs]
    .filter((pair) => pair.relativeSpeedKmS >= SOCRATES_MIN_SPEED_KMS)
    .sort((a, b) => a.rangeKm - b.rangeKm || a.tca - b.tca)[0];

  if (!topPair || !isWithinTimelineWindow(topPair.tca, nowMs)) {
    return [];
  }

  const distance =
    topPair.rangeKm < 1
      ? `${Math.round(topPair.rangeKm * 1_000)} m`
      : `${topPair.rangeKm.toFixed(2)} km`;
  const isPast = topPair.tca < nowMs;

  const item: TimelineItem = {
    id: `socrates:${topPair.primary.id}-${topPair.secondary.id}:${topPair.tca}`,
    at: new Date(topPair.tca).toISOString(),
    precision: "minute",
    kind: "conjunction",
    title: isPast
      ? `Conjunction passed: ${topPair.primary.name} & ${topPair.secondary.name}`
      : `Conjunction: ${topPair.primary.name} & ${topPair.secondary.name}`,
    detail: `${distance} · ${topPair.relativeSpeedKmS.toFixed(1)} km/s`,
    source: "CelesTrak SOCRATES",
    href: "/panels/orbit-conjunctions",
  };
  return [item].slice(0, SOCRATES_TIMELINE_CAP);
}

function parseGScaleNumber(scale: string | null): number {
  if (!scale) return 0;
  const match = /^G([1-5])$/.exec(scale);
  return match ? Number(match[1]) : 0;
}

export function buildKpForecastTimelineItems(
  blocks: readonly ForecastKp[] | null | undefined,
  nowMs: number,
): TimelineItem[] {
  if (!blocks || blocks.length === 0) return [];

  const sorted = [...blocks].sort((a, b) => a.at - b.at);
  const selected: ForecastKp[] = [];
  let prevStormAt: number | null = null;
  let prevStormLevel = 0;

  for (const block of sorted) {
    if (!isWithinTimelineWindow(block.at, nowMs)) continue;
    const level = parseGScaleNumber(block.scale);
    if (block.kind !== "predicted" || level < 1) {
      prevStormAt = null;
      prevStormLevel = 0;
      continue;
    }

    const isAdjacentContinuation =
      prevStormAt !== null && block.at - prevStormAt <= kpBlockMs;
    if (!isAdjacentContinuation || level > prevStormLevel) {
      selected.push(block);
      if (selected.length >= KP_FORECAST_TIMELINE_CAP) break;
    }
    prevStormAt = block.at;
    prevStormLevel = Math.max(prevStormLevel, level);
  }

  return selected.map((block) => ({
    id: `swpc-kp:${block.at}`,
    at: new Date(block.at).toISOString(),
    precision: "hour",
    kind: "space-weather",
    title: `${block.scale} storm conditions forecast`,
    detail: `Kp ${block.kp.toFixed(2)} · ${formatUtcBlockRange(block.at)}`,
    source: "NOAA SWPC",
    href: "/panels/sun-now",
  }));
}

export function buildGdacsTimelineItems(
  disasters: readonly (Disaster & { iscurrent?: unknown })[] | null | undefined,
  nowMs: number,
): TimelineItem[] {
  if (!disasters || disasters.length === 0) return [];
  const past24hCutoff = nowMs - TIMELINE_PAST_MS;

  return disasters
    .filter(
      (item) =>
        (item.iscurrent === undefined || item.iscurrent === "true") &&
        (item.alert === "Orange" || item.alert === "Red") &&
        item.startedAt >= past24hCutoff &&
        item.startedAt <= nowMs,
    )
    .sort(
      (a, b) =>
        Number(b.alert === "Red") - Number(a.alert === "Red") ||
        b.startedAt - a.startedAt,
    )
    .slice(0, GDACS_TIMELINE_CAP)
    .sort((a, b) => a.startedAt - b.startedAt)
    .map((item) => ({
      id: `gdacs:${item.id}`,
      at: new Date(item.startedAt).toISOString(),
      precision: "hour",
      kind: "disaster",
      title: item.name,
      detail: item.severity
        ? `GDACS ${item.alert} · ${item.severity}`
        : `GDACS ${item.alert}`,
      source: "GDACS",
      href: "/panels/earth-disasters",
    }));
}

export function buildUsgsTimelineItems(
  quakes: readonly Quake[] | null | undefined,
  nowMs: number,
): TimelineItem[] {
  if (!quakes || quakes.length === 0) return [];
  const past24hCutoff = nowMs - TIMELINE_PAST_MS;

  return quakes
    .filter((quake) => quake.time >= past24hCutoff && quake.time <= nowMs)
    .sort((a, b) => b.magnitude - a.magnitude || b.time - a.time)
    .slice(0, USGS_TIMELINE_CAP)
    .sort((a, b) => a.time - b.time)
    .map((quake) => ({
      id: `usgs:${quake.id}`,
      at: new Date(quake.time).toISOString(),
      precision: "minute",
      kind: "quake",
      title: `Earthquake M ${quake.magnitude.toFixed(1)} · ${quake.place}`,
      detail: `${Math.round(quake.depthKm)} km deep${
        quake.alert ? ` · PAGER ${quake.alert}` : ""
      }`,
      source: "USGS",
      href: "/panels/earth-quakes?range=significant_month",
    }));
}
