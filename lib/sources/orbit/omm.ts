import type { OMMJsonObject } from "satellite.js";
import type { CompactRow } from "@/lib/sources/celestrak/compact";

export function toOmm(row: CompactRow): OMMJsonObject {
  const [id, name, intdes, , epoch, motion, eccentricity, inclination, raan, argp, anomaly, bstar, ndot, nddot] = row;
  return {
    NORAD_CAT_ID: id,
    OBJECT_NAME: name,
    OBJECT_ID: intdes,
    EPOCH: epoch,
    MEAN_MOTION: motion,
    ECCENTRICITY: eccentricity,
    INCLINATION: inclination,
    RA_OF_ASC_NODE: raan,
    ARG_OF_PERICENTER: argp,
    MEAN_ANOMALY: anomaly,
    BSTAR: bstar,
    MEAN_MOTION_DOT: ndot,
    MEAN_MOTION_DDOT: nddot,
    EPHEMERIS_TYPE: 0,
    CLASSIFICATION_TYPE: "U",
    ELEMENT_SET_NO: 999,
    REV_AT_EPOCH: 0,
  };
}
