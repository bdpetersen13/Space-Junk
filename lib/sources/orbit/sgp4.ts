// Use satellite.js's JavaScript engine without traversing the separate, threaded
// WASM entry points. Turbopack discovers their workers even when they are unused.
export { json2satrec } from "../../../node_modules/satellite.js/dist/io.js";
export { gstime, propagate } from "../../../node_modules/satellite.js/dist/propagation.js";
export {
  degreesLat,
  degreesLong,
  degreesToRadians,
  ecfToLookAngles,
  eciToEcf,
  eciToGeodetic,
  geodeticToEcf,
  radiansLat,
  radiansLong,
  radiansToDegrees,
} from "../../../node_modules/satellite.js/dist/transforms.js";
