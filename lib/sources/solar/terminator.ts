import type { MultiPolygon } from "geojson";

type Coordinate = [longitude: number, latitude: number];
type LatitudeRange = [south: number, north: number];

const radians = Math.PI / 180;
const dayMs = 86_400_000;

/** Approximate solar position using NOAA's equation of time and solar declination. */
export function subsolarPoint(date: Date): Coordinate {
  const year = date.getUTCFullYear();
  const start = Date.UTC(year, 0, 1);
  const days = (Date.UTC(year + 1, 0, 1) - start) / dayMs;
  const elapsedDays = (date.getTime() - start) / dayMs;
  const utcMinutes = (elapsedDays % 1) * 1440;
  const yearAngle = 2 * Math.PI / days * (elapsedDays - 0.5);
  const equationOfTime = 229.18 * (0.000075 + 0.001868 * Math.cos(yearAngle) -
    0.032077 * Math.sin(yearAngle) - 0.014615 * Math.cos(2 * yearAngle) - 0.040849 * Math.sin(2 * yearAngle));
  const declination = 0.006918 - 0.399912 * Math.cos(yearAngle) + 0.070257 * Math.sin(yearAngle) -
    0.006758 * Math.cos(2 * yearAngle) + 0.000907 * Math.sin(2 * yearAngle) -
    0.002697 * Math.cos(3 * yearAngle) + 0.00148 * Math.sin(3 * yearAngle);
  const longitude = 180 - (utcMinutes + equationOfTime) / 4;
  return [((longitude + 180) % 360 + 360) % 360 - 180, declination / radians];
}

function latitudesBelow(longitude: number, sun: Coordinate, depression: number): LatitudeRange | null {
  // Along this meridian, the sine of solar altitude is A sin(lat) + B cos(lat).
  const a = -Math.sin(sun[1] * radians);
  const b = -Math.cos(sun[1] * radians) * Math.cos((longitude - sun[0]) * radians);
  const amplitude = Math.hypot(a, b);
  const threshold = Math.sin(depression * radians);
  if (amplitude < 1e-12) return threshold === 0 ? [-90, 90] : null;
  if (amplitude <= threshold) return null;

  const center = Math.atan2(a, b) / radians;
  const radius = Math.acos(threshold / amplitude) / radians;
  const south = Math.max(-90, center - radius);
  const north = Math.min(90, center + radius);
  return south < north ? [south, north] : null;
}

function areaBelow(sun: Coordinate, depression: number): MultiPolygon {
  const coordinates: MultiPolygon["coordinates"] = [];
  let south: Coordinate[] = [];
  let north: Coordinate[] = [];
  function add(longitude: number, [low, high]: LatitudeRange) {
    south.push([longitude, low]);
    north.push([longitude, high]);
  }
  function finish() {
    if (south.length > 1) coordinates.push([[...south, ...north.reverse(), south[0]]]);
    south = [];
    north = [];
  }

  // Sample separate rings at the dateline to avoid segments that wrap across it.
  const step = 2;
  let previous: LatitudeRange | null = null;
  for (let longitude = -180; longitude <= 180; longitude += step) {
    const range = latitudesBelow(longitude, sun, depression);
    const adjacentRange = range ?? previous;
    if (longitude > -180 && adjacentRange && !(range && previous)) {
      let inside = range ? longitude : longitude - step;
      let outside = range ? longitude - step : longitude;
      let edgeRange = adjacentRange;
      for (let i = 0; i < 12; i++) {
        const middle = (inside + outside) / 2;
        const middleRange = latitudesBelow(middle, sun, depression);
        if (middleRange) {
          inside = middle;
          edgeRange = middleRange;
        } else {
          outside = middle;
        }
      }
      add(inside, edgeRange);
    }
    if (range) add(longitude, range);
    else finish();
    previous = range;
  }
  finish();
  return { type: "MultiPolygon", coordinates };
}

/** Overlay dark on nightside to leave a six-degree civil twilight band. */
export function solarTerminator(date: Date) {
  const subsolar = subsolarPoint(date);
  return {
    subsolar,
    nightside: areaBelow(subsolar, 0),
    dark: areaBelow(subsolar, 6),
  };
}
