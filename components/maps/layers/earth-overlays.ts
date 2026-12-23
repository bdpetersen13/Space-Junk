import type { FeatureCollection, LineString, Point } from "geojson";
import type { GeoJSONSource, Map as GlobeMap, RasterLayerSpecification, RasterTileSource } from "maplibre-gl";
import type { EarthFeature, EarthNowData } from "@/app/panels/earth-now/data";
import type { EarthLayer } from "@/app/panels/earth-now/layers";
import { gibsRaster } from "@/lib/sources/gibs/tiles";
import { subsolarPoint } from "@/lib/sources/solar/terminator";
import { nightLightsTile } from "./night-lights";
import { styleLayer } from "./style-layer";

const hidden = { visibility: "none" } as const;
const earthBase = "earth-truecolor";
const earthNight = "earth-night";
const earthLine = "earth-terminator";
const earthEonet = "earth-eonet";
const earthQuakes = "earth-quakes";
const earthAurora = "earth-aurora";
const earthImerg = "earth-imerg";
const earthLabels = "earth-labels";
const radians = Math.PI / 180;
const dayLayer: RasterLayerSpecification = {
  id: earthBase, type: "raster", source: earthBase, layout: hidden,
  paint: { "raster-fade-duration": 0, "raster-brightness-max": 0.82 },
};

function collection<T extends GeoJSON.Geometry, P>(features: GeoJSON.Feature<T, P>[]): FeatureCollection<T, P> {
  return { type: "FeatureCollection", features };
}

function terminatorGeometry(minute: number): FeatureCollection<LineString> {
  const [longitude, latitude] = subsolarPoint(new Date(minute * 60_000)).map((degrees) => degrees * radians);
  const features: GeoJSON.Feature<LineString>[] = [];
  let coordinates: [number, number][] = [];
  for (let step = 0; step <= 360; step++) {
    // Rotate a great circle perpendicular to the Sun vector.
    const phase = step * radians;
    const x = -Math.sin(longitude) * Math.cos(phase) - Math.sin(latitude) * Math.cos(longitude) * Math.sin(phase);
    const y = Math.cos(longitude) * Math.cos(phase) - Math.sin(latitude) * Math.sin(longitude) * Math.sin(phase);
    const point: [number, number] = [Math.atan2(y, x) / radians, Math.asin(Math.cos(latitude) * Math.sin(phase)) / radians];
    const previous = coordinates.at(-1);
    if (previous && Math.abs(point[0] - previous[0]) > 180) {
      const edge = previous[0] > 0 ? 180 : -180;
      const unwrapped = point[0] + 2 * edge;
      const edgeLatitude = previous[1] + (point[1] - previous[1]) * (edge - previous[0]) / (unwrapped - previous[0]);
      coordinates.push([edge, edgeLatitude]);
      features.push({ type: "Feature", geometry: { type: "LineString", coordinates }, properties: {} });
      coordinates = [[-edge, edgeLatitude]];
    }
    coordinates.push(point);
  }
  if (coordinates.length > 1) features.push({ type: "Feature", geometry: { type: "LineString", coordinates }, properties: {} });
  return collection(features);
}

function eonetGeometry(features: EarthFeature[]) {
  return collection(features.flatMap(({ layer, geometry }) => layer === "eonet" && geometry && geometry.type !== "Point"
    ? [{ type: "Feature", geometry, properties: {} } as const] : []));
}

function quakeGeometry(features: EarthFeature[]) {
  return collection(features.flatMap(({ layer, longitude, latitude, magnitude }) =>
    layer === "quakes" ? [{
      type: "Feature", geometry: { type: "Point", coordinates: [longitude, latitude] }, properties: { magnitude },
    } as GeoJSON.Feature<Point, { magnitude?: number }>] : []));
}

function auroraGeometry(cells: EarthNowData["cells"]) {
  return collection<Point, { intensity: number }>(cells.map(([longitude, latitude, intensity]) => ({
    type: "Feature", geometry: { type: "Point", coordinates: [longitude, latitude] }, properties: { intensity },
  })));
}

function rasters(base: string, trueColor: string | undefined, imerg: string | undefined, minute: number) {
  const day = trueColor ? gibsRaster(base, "truecolor", trueColor) : gibsRaster(base, "blueMarble");
  return {
    [earthBase]: day,
    [earthNight]: { ...gibsRaster(base, "night"), tiles: [nightLightsTile(base, minute)] },
    [earthImerg]: gibsRaster(base, "imerg", imerg),
    [earthLabels]: gibsRaster(base, "labels"),
  };
}

export function makeEarthStyle(data: EarthNowData, minute: number) {
  const raster = rasters(data.base, data.trueColor, data.imerg, minute);
  return [styleLayer("earth-scene", {
    sources: {
      ...raster,
      [earthLine]: { type: "geojson", data: terminatorGeometry(minute) },
      [earthEonet]: { type: "geojson", data: eonetGeometry(data.features) },
      [earthQuakes]: { type: "geojson", data: quakeGeometry(data.features) },
      [earthAurora]: { type: "geojson", data: auroraGeometry(data.cells) },
    },
    layers: [
      dayLayer,
      { id: earthNight, type: "raster", source: earthNight, layout: hidden,
        paint: { "raster-fade-duration": 0, "raster-opacity": 0.92 } },
      { id: earthImerg, type: "raster", source: earthImerg, layout: hidden,
        paint: { "raster-fade-duration": 0, "raster-opacity": 0.68 } },
      { id: earthLabels, type: "raster", source: earthLabels, layout: hidden },
      { id: earthAurora, type: "circle", source: earthAurora, layout: { ...hidden, "circle-sort-key": ["get", "intensity"] },
        paint: {
          "circle-color": ["interpolate", ["exponential", 0.9], ["get", "intensity"], 3, "#1f5e4a", 100, "#8fe3b6"],
          "circle-opacity": ["interpolate", ["exponential", 0.9], ["get", "intensity"], 3, 0.25, 100, 0.9],
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 0, 1.3, 4, 4, 8, 8],
          "circle-blur": 0.6,
          "circle-pitch-alignment": "map",
        } },
      { id: earthLine, type: "line", source: earthLine, layout: hidden,
        paint: { "line-color": "#a7d5e3", "line-opacity": 0.76, "line-width": 1.25 } },
      { id: earthEonet, type: "line", source: earthEonet, layout: hidden,
        paint: { "line-color": "#96d0e2", "line-opacity": 0.7, "line-width": 1.5 } },
      { id: earthQuakes, type: "circle", source: earthQuakes, layout: hidden,
        paint: {
          "circle-color": "#f4dcb3",
          "circle-opacity": 0.8,
          "circle-radius": ["interpolate", ["linear"], ["get", "magnitude"], 4.5, 4, 6, 7, 7, 10],
          "circle-stroke-width": ["step", ["get", "magnitude"], 0, 6, 2],
          "circle-stroke-color": "#e3bd86",
        } },
    ],
  })];
}

export function updateEarthMinute(map: GlobeMap, data: EarthNowData, minute: number) {
  const night = map.getSource<RasterTileSource>(earthNight);
  const tile = nightLightsTile(data.base, minute);
  if (night?.tiles?.[0] !== tile) night?.setTiles([tile]);
  map.getSource<GeoJSONSource>(earthLine)?.setData(terminatorGeometry(minute));
}

export function updateEarthData(map: GlobeMap, data: EarthNowData) {
  for (const [id, source] of Object.entries(rasters(data.base, data.trueColor, data.imerg, 0))) {
    if (id === earthNight) continue;
    const raster = map.getSource<RasterTileSource>(id);
    if (!raster || raster.tiles?.[0] === source.tiles[0]) continue;
    if (id === earthBase && raster.maxzoom !== source.maxzoom) {
      map.removeLayer(id);
      map.removeSource(id);
      map.addSource(id, source);
      map.addLayer(dayLayer, earthNight);
    } else {
      raster.setTiles(source.tiles);
    }
  }
  map.getSource<GeoJSONSource>(earthEonet)?.setData(eonetGeometry(data.features));
  map.getSource<GeoJSONSource>(earthQuakes)?.setData(quakeGeometry(data.features));
  map.getSource<GeoJSONSource>(earthAurora)?.setData(auroraGeometry(data.cells));
}

const styledLayers: Partial<Record<EarthLayer, string>> = {
  truecolor: earthBase, night: earthNight, terminator: earthLine, eonet: earthEonet, quakes: earthQuakes,
  aurora: earthAurora, imerg: earthImerg, labels: earthLabels,
};

export function showEarthLayers(map: GlobeMap, selection: readonly EarthLayer[], hasImerg: boolean) {
  for (const [layer, id] of Object.entries(styledLayers)) {
    const visible = selection.includes(layer as EarthLayer) && (layer !== "imerg" || hasImerg);
    if (id && map.getLayer(id)) map.setLayoutProperty(id, "visibility", visible ? "visible" : "none");
  }
}
