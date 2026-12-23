import type { PanelError } from "@/lib/panel-result";
import { asRecord, dateTime, eventLink, nonempty } from "../donki/event-fields";

const classifications = {
  TD: "Tropical depression", TS: "Tropical storm", HU: "Hurricane", STD: "Subtropical depression",
  STS: "Subtropical storm", PTC: "Post-tropical cyclone", TY: "Typhoon", PC: "Potential tropical cyclone",
} as const;

export function stormClassification(code: string) {
  return Object.hasOwn(classifications, code) ? classifications[code as keyof typeof classifications] : code;
}

export type Storm = {
  id: string;
  name: string;
  classification: string;
  longitude: number;
  latitude: number;
  intensityKt: number;
  pressureMb: number;
  movementDegrees: number | null;
  movementMph: number | null;
  updatedAt: number;
  advisoryUrl: string | null;
  forecastUrl: string | null;
};

export type StormFeed = { storms: Storm[]; dropped: number };

function integer(value: unknown) {
  const parsed = typeof value === "string" && /^\d+$/.test(value.trim()) ? Number(value) : value;
  return typeof parsed === "number" && Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

function coordinate(value: unknown, limit: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= limit;
}

function parseStorm(raw: unknown): Storm | null {
  const data = asRecord(raw);
  const id = nonempty(data?.id);
  const name = nonempty(data?.name);
  const classification = nonempty(data?.classification);
  const intensityKt = integer(data?.intensity);
  const pressureMb = integer(data?.pressure);
  const updatedAt = dateTime(data?.lastUpdate);
  const longitude = data?.longitudeNumeric ?? data?.longitude_numeric;
  const latitude = data?.latitudeNumeric ?? data?.latitude_numeric;
  if (!data || !id || !name || !classification || intensityKt === null || pressureMb === null ||
      updatedAt === null || !coordinate(longitude, 180) || !coordinate(latitude, 90)) return null;

  return {
    id, name, classification, intensityKt, pressureMb, updatedAt, longitude, latitude,
    movementDegrees: coordinate(data.movementDir, 360) && data.movementDir >= 0 ? data.movementDir : null,
    movementMph: typeof data.movementSpeed === "number" && Number.isFinite(data.movementSpeed) &&
      data.movementSpeed >= 0 ? data.movementSpeed : null,
    advisoryUrl: eventLink(asRecord(data.publicAdvisory)?.url),
    forecastUrl: eventLink(asRecord(data.forecastGraphics)?.url),
  };
}

export function parseNhcStorms(raw: unknown): StormFeed | PanelError {
  const body = asRecord(raw);
  if (!Array.isArray(body?.activeStorms)) {
    return { status: "error", kind: "schema", detail: "NOAA NHC returned an unexpected active-storms format." };
  }
  const storms = (body.activeStorms as unknown[]).flatMap((record) => parseStorm(record) ?? []);
  const dropped = body.activeStorms.length - storms.length;
  if (storms.length === 0 && dropped > 0) {
    return { status: "error", kind: "schema",
      detail: `NOAA NHC returned ${dropped} storm ${dropped === 1 ? "record" : "records"} with an unexpected format.` };
  }
  return { storms, dropped };
}
