import type { CompactRow } from "@/lib/sources/celestrak/compact";
import {
  predictPassBatch,
  prepareSatellites,
  type SkyPassCategory,
  type VisiblePass,
} from "@/lib/sources/sky/passes";

export type PassesWorkerRequest = {
  requestId: number;
  lat: number;
  lon: number;
  startMs: number;
  sets: {
    category: SkyPassCategory;
    rows: CompactRow[];
  }[];
  maxObjects: number;
};

export type PassesWorkerMessage =
  | {
      type: "partial";
      requestId: number;
      passes: VisiblePass[];
      staleExcluded: number;
      processedObjects: number;
      totalObjects: number;
    }
  | {
      type: "done";
      requestId: number;
      passes: VisiblePass[];
      staleExcluded: number;
      processedObjects: number;
      totalObjects: number;
      computeMs: number;
    };

const ctx = self as unknown as {
  onmessage: (event: MessageEvent<PassesWorkerRequest>) => void;
  postMessage: (msg: PassesWorkerMessage) => void;
};

ctx.onmessage = ({ data }) => {
  const t0 = performance.now();
  const { requestId, lat, lon, startMs, sets, maxObjects } = data;

  const priorityRows: { row: CompactRow; category: SkyPassCategory }[] = [];
  const remainingRows: { row: CompactRow; category: SkyPassCategory }[] = [];
  const seenIds = new Set<number>();

  for (const { category, rows } of sets) {
    for (const row of rows) {
      const id = row[0];
      if (seenIds.has(id)) continue;
      seenIds.add(id);
      if (id === 25544 || id === 48274) {
        priorityRows.push({ row, category: "stations" });
      } else {
        remainingRows.push({ row, category });
      }
    }
  }

  let staleExcluded = 0;
  const prioritySats = [];
  for (const item of priorityRows) {
    const prep = prepareSatellites([item.row], item.category, startMs);
    staleExcluded += prep.staleExcluded;
    prioritySats.push(...prep.valid);
  }

  const remainingBudget = Math.max(0, maxObjects - prioritySats.length);
  const stationExtras = [];
  const fortyEightHourExtras = [];

  for (const item of remainingRows) {
    if (stationExtras.length + fortyEightHourExtras.length >= remainingBudget) break;
    const prep = prepareSatellites([item.row], item.category, startMs);
    staleExcluded += prep.staleExcluded;
    if (prep.valid.length === 0) continue;
    if (item.category === "stations") {
      stationExtras.push(...prep.valid);
    } else {
      fortyEightHourExtras.push(...prep.valid);
    }
  }

  const totalObjects = prioritySats.length + stationExtras.length + fortyEightHourExtras.length;

  // Phase 1: ISS (25544) and Tiangong (48274) first over 72 h, posted immediately
  const priorityPasses = predictPassBatch(prioritySats, lat, lon, startMs, 72);
  if (stationExtras.length > 0 || fortyEightHourExtras.length > 0) {
    ctx.postMessage({
      type: "partial",
      requestId,
      passes: priorityPasses,
      staleExcluded,
      processedObjects: prioritySats.length,
      totalObjects,
    });
  }

  // Phase 2: remaining stations (72 h) and visual / last-30-days (48 h)
  const extraStationPasses = predictPassBatch(stationExtras, lat, lon, startMs, 72);
  const extraOtherPasses = predictPassBatch(fortyEightHourExtras, lat, lon, startMs, 48);

  const combined = [...priorityPasses, ...extraStationPasses, ...extraOtherPasses].sort(
    (a, b) => a.visibleStartMs - b.visibleStartMs || b.peakElevationDeg - a.peakElevationDeg,
  );

  ctx.postMessage({
    type: "done",
    requestId,
    passes: combined,
    staleExcluded,
    processedObjects: totalObjects,
    totalObjects,
    computeMs: Math.round(performance.now() - t0),
  });
};
