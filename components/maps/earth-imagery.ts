import type { RasterLayerSpecification, RasterSourceSpecification } from "maplibre-gl";

export const earthImagerySource: RasterSourceSpecification = {
  type: "raster",
  tiles: [
    "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg",
  ],
  tileSize: 256,
  maxzoom: 8,
  attribution: "Imagery: NASA GIBS",
};

export const earthImageryLayer: RasterLayerSpecification = {
  id: "earth-imagery",
  type: "raster",
  source: "earth-imagery",
  paint: {
    "raster-brightness-max": 0.68,
    "raster-saturation": -0.32,
    "raster-fade-duration": 0,
  },
};
