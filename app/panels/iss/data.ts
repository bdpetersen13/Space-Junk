import "server-only";
import { cache } from "react";
import type { PanelResult } from "@/lib/panel-result";
import { fetchJson } from "@/lib/server/fetch-json";
import type { IssCoordinates, IssPosition } from "./telemetry";

export const issCacheTag = "iss-position";

function finiteNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function issUrl() {
  return new URL(process.env.ISS_API_URL || "https://api.wheretheiss.at/v1/satellites/25544");
}

function coordinates(fields: Record<string, unknown>): IssCoordinates | null {
  const latitude = finiteNumber(fields.latitude);
  const longitude = finiteNumber(fields.longitude);
  if (latitude === null || Math.abs(latitude) > 90 || longitude === null || Math.abs(longitude) > 180) {
    return null;
  }
  return { latitude, longitude };
}

// The tracker and Overview share one result per render and the same data cache.
export const getIssPosition = cache(async (): Promise<PanelResult<IssPosition>> => {
  const url = issUrl();
  url.searchParams.set("units", "kilometers");
  const result = await fetchJson(url, {
    source: "WhereTheISS.at",
    revalidate: 30,
    tag: issCacheTag,
    expectedStatus: 200,
  });
  if (result.status === "error") return result;

  const body = result.data;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { status: "error", kind: "schema", detail: "WhereTheISS.at returned an unexpected response format." };
  }

  const fields = body as Record<string, unknown>;
  const position = coordinates(fields);
  if (!position) return { status: "empty" };

  const timestamp = finiteNumber(fields.timestamp);
  const kilometersPerUnit = fields.units === "miles" ? 1.609344 : 1;
  const altitude = finiteNumber(fields.altitude);
  const velocity = finiteNumber(fields.velocity);
  const footprint = finiteNumber(fields.footprint);
  const solarLatitude = finiteNumber(fields.solar_lat);
  const solarLongitude = finiteNumber(fields.solar_lon);
  const signedSolarLongitude = solarLongitude !== null && solarLongitude >= -180 && solarLongitude <= 360
    ? (solarLongitude + 180) % 360 - 180
    : null;
  const visibility = fields.visibility;
  return {
    status: "ready",
    data: {
      ...position,
      altitudeKm: altitude === null ? null : altitude * kilometersPerUnit,
      velocityKph: velocity === null ? null : velocity * kilometersPerUnit,
      footprintDiameterKm: footprint !== null && footprint > 0 ? footprint * kilometersPerUnit : null,
      solarLatitude: solarLatitude !== null && Math.abs(solarLatitude) <= 90 ? solarLatitude : null,
      solarLongitude: signedSolarLongitude,
      visibility: visibility === "daylight" || visibility === "eclipsed" ? visibility : "unknown",
      timestamp: timestamp !== null && timestamp > 0 && timestamp <= 8.64e12 ? timestamp : null,
      observedAt: result.retrievedAt,
    },
  };
});

export async function getIssTrack(timestamp: number): Promise<IssCoordinates[]> {
  const end = Math.floor((timestamp - 1) / 60) * 60;
  if (end <= 120) return [];
  const url = issUrl();
  url.pathname = `${url.pathname.replace(/\/$/, "")}/positions`;
  url.searchParams.set("timestamps", [end - 120, end - 90, end - 60, end - 30, end].join(","));
  url.searchParams.set("units", "kilometers");

  // Allow a full rate-limit interval after fetching the current position.
  await new Promise((resolve) => setTimeout(resolve, 1_100));
  const result = await fetchJson(url, {
    source: "WhereTheISS.at",
    revalidate: 300,
    tag: "iss-track",
    expectedStatus: 200,
  });
  if (result.status === "error" || !Array.isArray(result.data)) return [];

  return result.data.flatMap((entry: unknown) => {
    if (!entry || typeof entry !== "object") return [];
    const fields = entry as Record<string, unknown>;
    const time = finiteNumber(fields.timestamp);
    const point = coordinates(fields);
    return point && time !== null && time >= end - 120 && time <= end ? [{ time, point }] : [];
  }).sort((a, b) => a.time - b.time).map(({ point }) => point);
}
