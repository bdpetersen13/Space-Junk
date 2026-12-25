import { test, expect } from "@playwright/test";
import { parseEarthLayers, setEarthLayer } from "@/app/panels/earth-now/layers";
import { maskNightTile } from "@/components/maps/layers/night-mask";
import { parseGibsCapabilities, trueColorAvailable } from "@/lib/sources/gibs/capabilities";

test("reduces WMTS XML to supported default times", () => {
  const xml = `<?xml version="1.0"?>
  <Capabilities xmlns:ows="http://www.opengis.net/ows/1.1">
    <Contents>
      <Layer><ows:Title>True color</ows:Title><ows:Identifier>VIIRS_NOAA20_CorrectedReflectance_TrueColor</ows:Identifier>
        <Dimension><ows:Identifier>time</ows:Identifier><Default>2026-12-20</Default></Dimension></Layer>
      <Layer><ows:Identifier>VIIRS_Black_Marble</ows:Identifier>
        <Dimension><ows:Identifier>time</ows:Identifier><Default>2016-01-01</Default></Dimension></Layer>
      <Layer><ows:Identifier>IMERG_Precipitation_Rate_30min</ows:Identifier>
        <Dimension><ows:Identifier>time</ows:Identifier><Default>2026-12-20T03:30:00Z</Default></Dimension></Layer>
      <Layer><ows:Identifier>Reference_Labels</ows:Identifier></Layer>
      <Layer><ows:Identifier>VIIRS_SNPP_CorrectedReflectance_TrueColor</ows:Identifier>
        <Dimension><ows:Identifier>time</ows:Identifier><Default>2026-12-22</Default></Dimension></Layer>
    </Contents>
  </Capabilities>`;
  expect(parseGibsCapabilities(xml)).toEqual({
    ok: true, data: { truecolor: "2026-12-20", night: "2016-01-01", imerg: "2026-12-20T03:30:00Z" },
  });
  expect(parseGibsCapabilities("<Capabilities>")).toMatchObject({ kind: "parse" });
  expect(parseGibsCapabilities("<Response/>")).toMatchObject({ kind: "schema" });
});

test("uses Blue Marble only when true color crosses the UTC date threshold", () => {
  const now = Date.parse("2026-12-23T23:59:00Z");
  expect(trueColorAvailable("2026-12-20", now)).toBe(true);
  expect(trueColorAvailable("2026-12-19", now)).toBe(false);
  expect(trueColorAvailable("2026-12-24", now)).toBe(false);
  expect(trueColorAvailable(undefined, now)).toBe(false);
});

test("preserves explicit URL selections and drops the oldest optional raster", () => {
  expect(parseEarthLayers(null)).toEqual(["truecolor", "night", "terminator", "eonet", "quakes"]);
  expect(parseEarthLayers("")).toEqual([]);
  expect(parseEarthLayers("quakes,quakes,unrecognized,aurora")).toEqual(["quakes", "aurora"]);
  expect(setEarthLayer(["truecolor", "night", "imerg", "eonet"], "labels", true))
    .toEqual({ selection: ["truecolor", "night", "eonet", "labels"], dropped: "imerg" });
  expect(parseEarthLayers("truecolor,night,labels,imerg")).toEqual(["truecolor", "night", "imerg"]);
});

test("night lights are transparent on the day side and fade through six degrees of twilight", () => {
  const image = { data: new Uint8ClampedArray(360 * 4).fill(255), width: 360, height: 1 };
  maskNightTile(image, { x: 0, y: 0, z: 0 }, [0, 0]);
  const alpha = (column: number) => image.data[column * 4 + 3];
  expect(alpha(180)).toBe(0);
  expect(alpha(269)).toBe(0);
  expect(alpha(270)).toBeGreaterThan(0);
  expect(alpha(270)).toBeLessThan(alpha(273));
  expect(alpha(273)).toBeLessThan(255);
  expect(alpha(276)).toBe(255);
  expect(alpha(359)).toBe(255);
  expect(alpha(0)).toBe(255);
  expect(image.data[0]).toBe(255);
});
