export function gibsCapabilities({
  today = new Date().toISOString().slice(0, 10),
  truecolor = today,
  imerg = `${today}T00:30:00Z`,
}: { today?: string; truecolor?: string; imerg?: string } = {}) {
  const layers = [
    ["VIIRS_NOAA20_CorrectedReflectance_TrueColor", truecolor],
    ["VIIRS_Black_Marble", "2016-01-01"],
    ["BlueMarble_ShadedRelief_Bathymetry", ""],
    ["IMERG_Precipitation_Rate_30min", imerg],
    ["Reference_Labels", ""],
    ["GHRSST_L4_MUR_Sea_Surface_Temperature_Anomalies", today],
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<Capabilities xmlns="http://www.opengis.net/wmts/1.0" xmlns:ows="http://www.opengis.net/ows/1.1">
  <Contents>
    ${layers.map(([layer, date]) => `<Layer><ows:Title>${layer}</ows:Title><ows:Identifier>${layer}</ows:Identifier>
    ${date ? `<Dimension><ows:Identifier>time</ows:Identifier><Default>${date}</Default><Value>${date}</Value></Dimension>` : ""}
    </Layer>`).join("\n")}
  </Contents>
</Capabilities>`;
}
