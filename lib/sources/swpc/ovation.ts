export type AuroraCell = [longitude: number, latitude: number, intensity: number];

export type OvationGrid = {
  observedAt: string;
  forecastAt: string;
  cells: AuroraCell[];
};

function isUtcTimestamp(value: unknown): value is string {
  return typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 19) === value.slice(0, 19);
}

function inRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && value >= min && value <= max;
}

export function parseOvationGrid(raw: unknown): OvationGrid | null {
  if (!raw || typeof raw !== "object") return null;
  const {
    "Observation Time": observedAt,
    "Forecast Time": forecastAt,
    "Data Format": format,
    type,
    coordinates,
  } = raw as Record<string, unknown>;
  if (!isUtcTimestamp(observedAt) || !isUtcTimestamp(forecastAt) ||
    format !== "[Longitude, Latitude, Aurora]" || type !== "MultiPoint" ||
    !Array.isArray(coordinates) || coordinates.length === 0) {
    return null;
  }

  const cells: AuroraCell[] = [];
  for (const cell of coordinates) {
    if (!Array.isArray(cell) || cell.length !== 3) return null;
    const [longitude, latitude, intensity] = cell;
    if (!inRange(longitude, 0, 359) || !inRange(latitude, -90, 90) || !inRange(intensity, 0, 100)) {
      return null;
    }
    if (intensity >= 3) cells.push([longitude > 180 ? longitude - 360 : longitude, latitude, intensity]);
  }
  return { observedAt, forecastAt, cells };
}
