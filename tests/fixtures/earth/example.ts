const wildfireTime = "2026-12-18T14:00:00Z";

export const naturalEvents = {
  type: "FeatureCollection",
  features: [{
    type: "Feature",
    geometry: { type: "Point", coordinates: [0, 0] },
    properties: {
      id: "EONET_earth_1", title: "Coastal wildfire", date: wildfireTime, closed: null,
      categories: [{ id: "wildfires", title: "Wildfires" }], sources: [],
      link: "https://eonet.gsfc.nasa.gov/api/v3/events/EONET_earth_1/geojson",
    },
  }],
};

export function sampleQuakes(now = Date.now()) {
  return {
    type: "FeatureCollection",
    metadata: { generated: now, count: 2, status: 200 },
    features: [
      { id: "earth-quake1", magnitude: 6.2, coordinates: [124.29, -4.3, 75.7], place: "Banda Sea", tsunami: 1 },
      { id: "earth-quake2", magnitude: 4.7, coordinates: [-23.9, 15.9, 10], place: "Cape Verde region", tsunami: 0 },
    ].map(({ id, magnitude, coordinates, place, tsunami }, index) => ({
      type: "Feature", id, geometry: { type: "Point", coordinates },
      properties: {
        mag: magnitude, magType: "mww", place, time: now - 3_600_000 * (index + 1),
        updated: now, felt: index ? null : 42, alert: index ? null : "yellow", tsunami,
        type: "earthquake", url: `https://earthquake.usgs.gov/earthquakes/eventpage/${id}`,
      },
    })),
  };
}

export function sampleDisasters(now = Date.now()) {
  return {
    type: "FeatureCollection",
    features: [{
      type: "Feature",
      geometry: { type: "Point", coordinates: [26.78, 37.95] },
      properties: {
        eventid: 1, episodeid: 1, eventtype: "EQ", name: "Eastern Mediterranean earthquake",
        alertlevel: "Orange", iscurrent: "true",
        fromdate: new Date(now - 4 * 3_600_000).toISOString(),
        todate: new Date(now + 5 * 86_400_000).toISOString(),
        datemodified: new Date(now).toISOString(), country: "Greece",
        severitydata: { severity: 5.8, severitytext: "Magnitude 5.8M, Depth:10km", severityunit: "M" },
        url: { report: "https://www.gdacs.org/report.aspx?eventtype=EQ&eventid=1" },
      },
    }],
  };
}
