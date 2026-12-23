import { expect, test } from "@playwright/test";
import { parseGdacs } from "../../lib/sources/gdacs/events";
import { parseNhcStorms } from "../../lib/sources/nhc/storms";
import { parseQuakes } from "../../lib/sources/usgs/feed";

const time = Date.parse("2026-12-19T14:00:00Z");
const position = { type: "Point", coordinates: [-141.63, 58.12, 73.315] };
const quake = {
  type: "Feature", id: "us6000fixture", geometry: position,
  properties: { type: "earthquake", mag: 4.6, place: "264 km W of Tual, Indonesia", time,
    magType: "mb", url: "https://earthquake.usgs.gov/earthquakes/eventpage/us6000fixture",
    alert: "yellow", tsunami: 1, felt: 9 },
};

test("validates the USGS count before filtering other seismic types and reads measured depth", () => {
  const features = [quake, { ...quake, properties: { ...quake.properties, type: "quarry blast" } }];
  expect(parseQuakes({ type: "FeatureCollection", metadata: { generated: time, count: 1 }, features }))
    .toMatchObject({ status: "error", kind: "schema", detail: expect.stringContaining("count") });
  expect(parseQuakes({ type: "FeatureCollection", metadata: { generated: time, count: 2 }, features }))
    .toEqual({ quakes: [{
      id: "us6000fixture", longitude: -141.63, latitude: 58.12, depthKm: 73.315, magnitude: 4.6,
      magnitudeType: "mb", place: "264 km W of Tual, Indonesia", time,
      href: quake.properties.url, alert: "yellow", tsunami: true, felt: 9,
    }], generatedAt: time });
  expect(parseQuakes({ type: "FeatureCollection", metadata: { generated: time, count: 0 }, features: [] }))
    .toEqual({ quakes: [], generatedAt: time });
});

test("uses only the GDACS string true and retains current Orange and Red events", () => {
  const feature = {
    type: "Feature", geometry: position,
    properties: { eventtype: "DR", eventid: 42, episodeid: 8, iscurrent: "true", alertlevel: "Orange",
      name: "Drought in Southeast Asia", fromdate: "2026-03-21T00:00:00", todate: "2026-12-19T12:00:00",
      severitydata: { severitytext: "Medium impact" },
      url: { report: "https://www.gdacs.org/report.aspx?eventid=42&eventtype=DR" } },
  };
  const features = [
    feature,
    { ...feature, properties: { ...feature.properties, eventid: 43, iscurrent: "false" } },
    { ...feature, properties: { ...feature.properties, eventid: 44, iscurrent: true } },
    { ...feature, properties: { ...feature.properties, eventtype: "TC", eventid: 45, alertlevel: "Red" } },
    { ...feature, properties: { ...feature.properties, eventid: 46, alertlevel: "Green" } },
  ];
  expect(parseGdacs({ type: "FeatureCollection", features })).toEqual([
    expect.objectContaining({ type: "TC", alert: "Red" }),
    expect.objectContaining({ type: "DR", alert: "Orange", severity: "Medium impact",
      startedAt: Date.parse("2026-03-21T00:00:00Z"), endedAt: Date.parse("2026-12-19T12:00:00Z") }),
  ]);
});

const storm = {
  id: "al062026", name: "Gert", classification: "TD", intensity: "25", pressure: "1008",
  latitudeNumeric: 17.1, longitudeNumeric: -58.4, movementDir: 285, movementSpeed: 9,
  lastUpdate: "2026-12-19T14:00:00Z",
  publicAdvisory: { url: "https://www.nhc.noaa.gov/text/MIATCPAT1.shtml" },
  forecastGraphics: { url: "https://www.nhc.noaa.gov/graphics_at1.shtml" },
};

test("parses NHC numbers losslessly and counts malformed storms without hiding good storms", () => {
  expect(parseNhcStorms({ activeStorms: [storm, { ...storm, id: "broken", pressure: "1008 mb" }] }))
    .toEqual({ storms: [expect.objectContaining({ id: "al062026", intensityKt: 25, pressureMb: 1008,
      movementDegrees: 285, movementMph: 9, updatedAt: time })], dropped: 1 });
  expect(parseNhcStorms({ activeStorms: [] })).toEqual({ storms: [], dropped: 0 });
  expect(parseNhcStorms({ activeStorms: [{ ...storm, intensity: "unknown" }] }))
    .toMatchObject({ status: "error", kind: "schema", detail: expect.stringContaining("1 storm") });
});
