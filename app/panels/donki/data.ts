import "server-only";
import type { PanelError, PanelResult } from "@/lib/panel-result";
import { fetchJson } from "@/lib/server/fetch-json";

export const gstCacheTag = "donki-gst";
export const gstStaleAfterMs = 6 * 60 * 60 * 1_000;

export type KpObservation = { kp: number; observedAt: number };
type KpReadings = [KpObservation, ...KpObservation[]];

const schemaError: PanelError = {
  status: "error",
  kind: "schema",
  detail: "NASA DONKI GST returned an unexpected Kp observation format.",
};

function readKp(value: unknown): KpObservation | undefined {
  if (!value || typeof value !== "object" || !("kpIndex" in value) || !("observedTime" in value)) return;
  const { kpIndex: kp, observedTime } = value;
  if (typeof kp !== "number" || !Number.isFinite(kp) || kp < 0 || kp > 9 ||
      typeof observedTime !== "string" || !/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(observedTime)) return;

  const observedAt = Date.parse(observedTime);
  if (Number.isFinite(observedAt)) return { kp, observedAt };
}

export async function getGstReadings(now: Date): Promise<PanelResult<KpReadings>> {
  const endpoint = process.env.DONKI_GST_API_URL ?? "https://ccmc.gsfc.nasa.gov/DONKI-API/get/GST";
  if (!URL.canParse(endpoint)) {
    return { status: "error", kind: "request", detail: "The NASA DONKI GST endpoint is invalid." };
  }
  const url = new URL(endpoint);
  const start = new Date(now);
  start.setUTCDate(start.getUTCDate() - 29);
  url.searchParams.set("startDate", start.toISOString().slice(0, 10));
  url.searchParams.set("endDate", now.toISOString().slice(0, 10));
  const result = await fetchJson(url, {
    source: "NASA DONKI GST",
    provider: "donki",
    tag: gstCacheTag,
    revalidate: 300,
    expectedStatus: 200,
  });
  if (result.status === "error") return result;
  if (!Array.isArray(result.data)) return schemaError;
  if (result.data.length === 0) return { status: "empty" };

  const observations = new Map<string, KpObservation>();
  for (const event of result.data as unknown[]) {
    if (!event || typeof event !== "object" || !("allKpIndex" in event) ||
        !Array.isArray(event.allKpIndex)) return schemaError;
    for (const value of event.allKpIndex as unknown[]) {
      const reading = readKp(value);
      if (!reading) return schemaError;
      observations.set(`${reading.observedAt}:${reading.kp}`, reading);
    }
  }

  const [latest, ...earlier] = [...observations.values()].sort((a, b) => b.observedAt - a.observedAt);
  if (!latest) return schemaError;
  return { status: "ready", data: [latest, ...earlier] };
}
