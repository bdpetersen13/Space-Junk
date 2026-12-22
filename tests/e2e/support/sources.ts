import { readFileSync } from "node:fs";
import { swpcProduct } from "../../fixtures/swpc/products";

export type Response = {
  body: string | Buffer;
  status?: number;
  headers?: Record<string, string>;
} | "disconnect";

export type Reply = Response | ((url: URL) => Response);

export function json(body: unknown, status = 200, headers?: Record<string, string>): Response {
  return { body: JSON.stringify(body), status, headers };
}

type Source = {
  env: string;
  prefix: string;
  suffix?: string;
  defaultReply: Reply;
};

const fixtureImage = readFileSync("tests/fixtures/swpc/image.jpg");
const imageReply: Response = { body: fixtureImage, headers: { "Content-Type": "image/jpeg" } };

export function swpcReply(url: URL): Response {
  const product = url.pathname.split("/").slice(3).join("/");
  if (product.startsWith("images/")) return imageReply;
  const payload = swpcProduct(product);
  return payload === undefined ? json({}, 404) : json(payload);
}

export const sources: readonly Source[] = [
  { env: "APOD_API_URL", prefix: "/apod-basic/", defaultReply: json([]) },
  { env: "DONKI_GST_API_URL", prefix: "/gst/", defaultReply: json([]) },
  { env: "EONET_API_URL", prefix: "/eonet/", suffix: "/events/geojson",
    defaultReply: json({ type: "FeatureCollection", features: [] }) },
  { env: "ISS_API_URL", prefix: "/iss/", defaultReply: json({}) },
  { env: "NEOWS_API_URL", prefix: "/neo/", suffix: "/feed",
    defaultReply: json({ element_count: 0, near_earth_objects: {} }) },
  { env: "SWPC_BASE_URL", prefix: "/swpc/", defaultReply: swpcReply },
  { env: "DONKI_BASE_URL", prefix: "/donki/", defaultReply: json([]) },
  { env: "SDO_IMAGE_BASE_URL", prefix: "/sdo/", defaultReply: imageReply },
  { env: "SOHO_IMAGE_BASE_URL", prefix: "/soho/", defaultReply: imageReply },
];
