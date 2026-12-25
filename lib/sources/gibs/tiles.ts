export const gibsLayers = {
  truecolor: "VIIRS_NOAA20_CorrectedReflectance_TrueColor",
  night: "VIIRS_Black_Marble",
  blueMarble: "BlueMarble_ShadedRelief_Bathymetry",
  imerg: "IMERG_Precipitation_Rate_30min",
  labels: "Reference_Labels",
  sst: "GHRSST_L4_MUR_Sea_Surface_Temperature_Anomalies",
} as const;

const products = {
  truecolor: { zoom: 9, format: "jpg", instrument: "NOAA-20 VIIRS" },
  night: { zoom: 8, format: "png", instrument: "VIIRS Black Marble" },
  blueMarble: { zoom: 8, format: "jpeg", instrument: "Blue Marble" },
  imerg: { zoom: 6, format: "png", instrument: "IMERG" },
  labels: { zoom: 9, format: "png", instrument: "Reference labels" },
} as const;

export type GibsProduct = keyof typeof products;
export const blackMarbleDate = "2016-01-01";

export function gibsRaster(base: string, product: GibsProduct, date?: string) {
  const { zoom, format, instrument } = products[product];
  const time = date ? `/${date}` : "";
  return {
    type: "raster" as const,
    tiles: [`${base}/${gibsLayers[product]}/default${time}/GoogleMapsCompatible_Level${zoom}/{z}/{y}/{x}.${format}`],
    tileSize: 256,
    maxzoom: zoom,
    attribution: `NASA GIBS · ${instrument}`,
  };
}
