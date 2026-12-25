import "server-only";
import { getIssPosition } from "@/app/panels/iss/data";
import { formatIssCoordinate } from "@/app/panels/iss/telemetry";
import type { PanelResult } from "@/lib/panel-result";
import { getStations, getUpcoming10 } from "@/lib/server/sources/ll2";
import { getKp1m, getScales } from "@/lib/server/sources/swpc";
import type { RawEnumEntry } from "@/lib/sources/ll2/enums";
import { selectHeroLaunch } from "@/lib/sources/ll2/launches";
import { formatStationBreakdown, totalOnboardCrew } from "@/lib/sources/ll2/stations";
import { kpStaleAfterMs } from "@/lib/sources/swpc/kp";
import { kpHeadline } from "@/lib/sources/swpc/kp-bands";

export async function getOverviewIss(): Promise<PanelResult<string>> {
  const result = await getIssPosition();
  if (result.status !== "ready") return result;

  const { latitude, longitude } = result.data;
  return {
    status: "ready",
    data: `${formatIssCoordinate(latitude, "N", "S")} · ${formatIssCoordinate(longitude, "E", "W")}`,
  };
}

export async function getOverviewWeather(now: Date) {
  const [estimate, scales] = await Promise.all([getKp1m(), getScales()]);
  if (estimate.status === "error") return estimate;
  const official = scales.status === "ready" ? scales.data.current.levels.G : null;
  return {
    status: "ready",
    data: {
      headline: kpHeadline(estimate.data.kp, official),
      stale: now.getTime() - estimate.data.at > kpStaleAfterMs,
    },
  } as const;
}

export type OverviewNextLaunch = {
  title: string;
  net: string;
  precision: RawEnumEntry | null;
  statusAbbrev: string;
};

export async function getOverviewNextLaunch(now: Date): Promise<PanelResult<OverviewNextLaunch>> {
  const upcoming = await getUpcoming10();
  if (upcoming.status === "error") return upcoming;
  if (upcoming.status === "empty") return { status: "empty" };

  const hero = selectHeroLaunch(upcoming.data, now.getTime());
  if (!hero) return { status: "empty" };

  return {
    status: "ready",
    data: {
      title: hero.title,
      net: hero.net,
      precision: hero.netPrecision,
      statusAbbrev: hero.status.abbrev,
    },
  };
}

export type OverviewInSpace = {
  headline: string;
  detail: string;
};

export async function getOverviewInSpace(): Promise<PanelResult<OverviewInSpace>> {
  const stations = await getStations();
  if (stations.status === "error") return stations;
  if (stations.status === "empty") return { status: "empty" };

  const total = totalOnboardCrew(stations.data);
  return {
    status: "ready",
    data: {
      headline: `${total} ${total === 1 ? "person" : "people"}`,
      detail: formatStationBreakdown(stations.data),
    },
  };
}
