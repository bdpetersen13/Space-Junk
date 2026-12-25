export const issPanelFrame = {
  id: "iss",
  title: "ISS Tracker",
  label: "International Space Station",
  expandedHref: "/panels/iss",
};

export type IssCoordinates = {
  latitude: number;
  longitude: number;
};

export type IssPosition = IssCoordinates & {
  altitudeKm: number | null;
  velocityKph: number | null;
  footprintDiameterKm: number | null;
  solarLatitude: number | null;
  solarLongitude: number | null;
  visibility: "daylight" | "eclipsed" | "unknown";
  timestamp: number | null;
  observedAt: number;
};

export function formatIssCoordinate(value: number | null, positive: string, negative: string) {
  return value === null ? "Unavailable" : `${Math.abs(value).toFixed(2)}° ${value < 0 ? negative : positive}`;
}
