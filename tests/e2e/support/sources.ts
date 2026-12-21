export type Response = {
  body: string;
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
  defaultReply: Response;
};

export const sources: readonly Source[] = [
  { env: "APOD_API_URL", prefix: "/apod-basic/", defaultReply: json([]) },
  { env: "DONKI_GST_API_URL", prefix: "/gst/", defaultReply: json([]) },
  { env: "EONET_API_URL", prefix: "/eonet/", suffix: "/events/geojson",
    defaultReply: json({ type: "FeatureCollection", features: [] }) },
  { env: "ISS_API_URL", prefix: "/iss/", defaultReply: json({}) },
  { env: "NEOWS_API_URL", prefix: "/neo/", suffix: "/feed",
    defaultReply: json({ element_count: 0, near_earth_objects: {} }) },
];
