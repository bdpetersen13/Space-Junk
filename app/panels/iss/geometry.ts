import type { FeatureCollection } from "geojson";
import type { IssCoordinates, IssPosition } from "./telemetry";

const earthRadiusKm = 6371.0088;
const radians = Math.PI / 180;
const circleSegments = 96;

type Coordinate = [number, number];
export function longitudeNear(longitude: number, reference: number) {
  return longitude + 360 * Math.round((reference - longitude) / 360);
}

function footprintRing({ latitude, longitude }: IssCoordinates, diameterKm: number) {
  const latitudeRadians = latitude * radians;
  const angularRadius = diameterKm / (2 * earthRadiusKm);
  const sinLat = Math.sin(latitudeRadians);
  const cosLat = Math.cos(latitudeRadians);
  const sinRadius = Math.sin(angularRadius);
  const cosRadius = Math.cos(angularRadius);
  let previousLongitude = longitude;
  const ring: Coordinate[] = [];

  for (let index = 0; index <= circleSegments; index++) {
    const bearing = -index * 2 * Math.PI / circleSegments;
    const sinDestination = sinLat * cosRadius + cosLat * sinRadius * Math.cos(bearing);
    const destinationLatitude = Math.asin(Math.max(-1, Math.min(1, sinDestination)));
    const longitudeDelta = Math.atan2(
      Math.sin(bearing) * sinRadius,
      cosLat * cosRadius - sinLat * sinRadius * Math.cos(bearing),
    );
    previousLongitude = longitudeNear(longitude + longitudeDelta / radians, previousLongitude);
    ring.push([previousLongitude, destinationLatitude / radians]);
  }

  const start = ring[0];
  if (Math.abs(start[0] - previousLongitude) > 180) {
    const pole = latitude > 0 ? 90 : -90;
    ring.push([previousLongitude, pole], [start[0], pole]);
  }
  ring.push(start);
  return ring;
}

function trackLine(track: readonly IssCoordinates[]): Coordinate[] {
  let previousLongitude = track[0].longitude;
  return track.map(({ longitude, latitude }) => {
    previousLongitude = longitudeNear(longitude, previousLongitude);
    return [previousLongitude, latitude];
  });
}

export function issMapGeometry(
  position: IssPosition | null,
  track: readonly IssCoordinates[],
  predicted: readonly IssCoordinates[] = [],
): FeatureCollection {
  const features: FeatureCollection["features"] = [];
  if (position?.footprintDiameterKm) {
    features.push({
      type: "Feature",
      properties: {},
      geometry: { type: "Polygon", coordinates: [footprintRing(position, position.footprintDiameterKm)] },
    });
  }
  if (track.length > 1) {
    features.push({
      type: "Feature",
      properties: {},
      geometry: { type: "LineString", coordinates: trackLine(track) },
    });
  }
  if (predicted.length > 1) {
    features.push({
      type: "Feature",
      properties: { predicted: true },
      geometry: { type: "LineString", coordinates: trackLine(predicted) },
    });
  }
  return { type: "FeatureCollection", features };
}
