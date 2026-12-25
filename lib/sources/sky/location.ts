export type SkyLocation = {
  lat: number;
  lon: number;
  label?: string;
};

export type StoredSkyLocation = SkyLocation & {
  remember: true;
};

export const SKY_LOCATION_STORAGE_KEY = "spacejunk.sky.location";

export type LocationValidationResult =
  | { ok: true; location: SkyLocation }
  | { ok: false; latError?: string; lonError?: string };

export function roundCoordinate(value: number): number {
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function validateCoordinates(
  rawLat: string | number,
  rawLon: string | number,
  label?: string,
): LocationValidationResult {
  const latStr = typeof rawLat === "number" ? String(rawLat) : rawLat.trim();
  const lonStr = typeof rawLon === "number" ? String(rawLon) : rawLon.trim();

  let latError: string | undefined;
  let lonError: string | undefined;

  const latNum = latStr === "" ? NaN : Number(latStr);
  const lonNum = lonStr === "" ? NaN : Number(lonStr);

  if (!Number.isFinite(latNum)) {
    latError = "Enter a decimal latitude between −90 and 90.";
  } else if (latNum < -90 || latNum > 90) {
    latError = "Latitude must be between −90° and 90°.";
  }

  if (!Number.isFinite(lonNum)) {
    lonError = "Enter a decimal longitude between −180 and 180.";
  } else if (lonNum < -180 || lonNum > 180) {
    lonError = "Longitude must be between −180° and 180°.";
  }

  if (latError || lonError) {
    return { ok: false, latError, lonError };
  }

  const cleanLabel = label?.trim() ? label.trim() : undefined;
  return {
    ok: true,
    location: {
      lat: roundCoordinate(latNum),
      lon: roundCoordinate(lonNum),
      ...(cleanLabel ? { label: cleanLabel } : {}),
    },
  };
}

export function serializeStoredLocation(location: SkyLocation): string {
  const payload: StoredSkyLocation = {
    lat: roundCoordinate(location.lat),
    lon: roundCoordinate(location.lon),
    ...(location.label?.trim() ? { label: location.label.trim() } : {}),
    remember: true,
  };
  return JSON.stringify(payload);
}

export function parseStoredLocation(raw: string | null): SkyLocation | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const record = parsed as Record<string, unknown>;
  if (record.remember !== true) return null;
  if (typeof record.lat !== "number" || typeof record.lon !== "number") return null;
  const label = typeof record.label === "string" ? record.label : undefined;
  const validated = validateCoordinates(record.lat, record.lon, label);
  return validated.ok ? validated.location : null;
}

export function formatCoordinates(location: Pick<SkyLocation, "lat" | "lon">): string {
  const latHemi = location.lat < 0 ? "S" : "N";
  const lonHemi = location.lon < 0 ? "W" : "E";
  return `${Math.abs(roundCoordinate(location.lat)).toFixed(2)}° ${latHemi}, ${Math.abs(roundCoordinate(location.lon)).toFixed(2)}° ${lonHemi}`;
}

export function formatLocationDisplay(location: SkyLocation): string {
  const coords = formatCoordinates(location);
  return location.label ? `${coords} (${location.label})` : coords;
}

export function isFarFromBrowserTimezone(lon: number, browserOffsetMinutesEast: number): boolean {
  const zoneCenterLon = (browserOffsetMinutesEast / 60) * 15;
  let diff = Math.abs(lon - zoneCenterLon) % 360;
  if (diff > 180) diff = 360 - diff;
  return diff > 30;
}
