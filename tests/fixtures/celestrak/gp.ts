export const gpHeader = "OBJECT_NAME,OBJECT_ID,EPOCH,MEAN_MOTION,ECCENTRICITY,INCLINATION,RA_OF_ASC_NODE,ARG_OF_PERICENTER,MEAN_ANOMALY,EPHEMERIS_TYPE,CLASSIFICATION_TYPE,NORAD_CAT_ID,ELEMENT_SET_NO,REV_AT_EPOCH,BSTAR,MEAN_MOTION_DOT,MEAN_MOTION_DDOT";

export function gpRow(name: string, id: number, epoch = new Date().toISOString().slice(0, -1), motion = "15.5") {
  return [name, "2026-123A", epoch, motion, ".00047984", "51.64", "27.01", "14.55", "266.02", "0", "U", id, "999", "2", "-.953712E-6", ".39650468E-3", "0"].join(",");
}

export function gpFixture(epoch = new Date().toISOString().slice(0, -1)) {
  return [
    gpHeader,
    gpRow("ISS (ZARYA)", 25544, epoch),
    gpRow("CSS (TIANHE)", 48274, epoch),
    gpRow("SHENZHOU-24", 101512, epoch),
    gpRow("RS-44 & BREEZE-KM R/B", 44909, epoch),
    gpRow("FREGAT R/B", 55835, epoch),
    gpRow("COSMOS 1408 DEB", 50032, epoch),
  ].join("\n");
}
