import { getOvationGrid } from "@/lib/server/sources/swpc-aurora";
import type { OvationRouteResponse } from "@/lib/sources/sky/aurora";

export const revalidate = 300;

const CACHE_HEADERS = {
  "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=60",
};

export async function GET() {
  try {
    const result = await getOvationGrid();
    const retrievedAt = new Date(result.retrievedAt).toISOString();
    if (result.status === "error") {
      const errorBody: OvationRouteResponse = {
        status: "error",
        kind: result.kind,
        detail: result.detail,
        ...(result.retryAt !== undefined ? { retryAt: result.retryAt } : {}),
        retrievedAt,
      };
      return Response.json(errorBody, { headers: CACHE_HEADERS });
    }

    const body: OvationRouteResponse = {
      status: result.data.cells.length === 0 ? "empty" : "ready",
      observedAt: result.data.observedAt,
      forecastAt: result.data.forecastAt,
      cells: result.data.cells,
      retrievedAt,
    };
    return Response.json(body, { headers: CACHE_HEADERS });
  } catch {
    const fallback: OvationRouteResponse = {
      status: "error",
      kind: "request",
      detail: "Could not load the NOAA SWPC OVATION aurora forecast.",
      retrievedAt: new Date().toISOString(),
    };
    return Response.json(fallback);
  }
}
