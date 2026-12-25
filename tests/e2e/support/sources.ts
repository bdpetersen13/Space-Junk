import { gpHeader } from "../../fixtures/celestrak/gp";
import { satcatFixture } from "../../fixtures/celestrak/satcat";
import { socratesFixture } from "../../fixtures/celestrak/socrates";
import { readFileSync } from "node:fs";
import {
  emptyDsnFeedXml,
  makeHorizonsResponse,
  sitesOnlyDsnConfigXml,
} from "../../fixtures/deep-space/example";
import { gibsCapabilities } from "../../fixtures/earth/gibs";
import {
  cadApophisFixture,
  cadEmptyFixture,
  sbdb2026YpFixture,
  sbdbApophisFixture,
} from "../../fixtures/jpl/example";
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

export function celestrakReply(url: URL): Response {
  if (url.pathname.endsWith("/gp.php")) return { body: `${gpHeader}\r\n`, headers: { "Content-Type": "text/csv" } };
  if (url.pathname.endsWith("/table-socrates.php")) {
    return { body: socratesFixture("empty"), headers: { "Content-Type": "text/html" } };
  }
  if (url.pathname.endsWith("/records.php")) {
    return { body: satcatFixture(Number(url.searchParams.get("CATNR"))), headers: { "Content-Type": "text/csv" } };
  }
  return json({}, 404);
}

export function jplSsdReply(url: URL): Response {
  if (url.pathname.endsWith("/sentry.api")) {
    return json({ signature: { version: "2.0", source: "NASA/JPL Sentry Data API" }, count: 0 });
  }
  if (url.pathname.endsWith("/scout.api")) {
    return json({ signature: { version: "1.2", source: "NASA/JPL Scout Data API" }, count: 0 });
  }
  if (url.pathname.endsWith("/fireball.api")) {
    return json({ signature: { version: "1.2", source: "NASA/JPL Fireball Data API" }, count: 0 });
  }
  if (url.pathname.endsWith("/sbdb.api")) {
    const sstr = url.searchParams.get("sstr");
    if (sstr === "99942") return json(sbdbApophisFixture);
    if (sstr === "2026 YP") return json(sbdb2026YpFixture);
    return json({
      signature: { version: "1.3", source: "NASA/JPL Small-Body Database (SBDB) API" },
      code: "200",
      message: "specified object was not found",
    });
  }
  if (url.searchParams.get("des") === "99942") {
    return json(cadApophisFixture);
  }
  return json(cadEmptyFixture);
}

const mapTile = {
  body: readFileSync("public/assets/earth-texture.webp"),
  headers: { "Content-Type": "image/webp", "Access-Control-Allow-Origin": "*" },
};
const dailyIceHeader = "Year, Month, Day, Extent, Missing, Source Data\nYYYY, MM, DD, 10^6 sq km, 10^6 sq km, Source data\n";
const iceMedianHeader = "std Years = 1981-2010\nDOY, Average Extent, Std Deviation, 10th, 25th, 50th, 75th, 90th\n";

export function earthGibsReply(url: URL): Response {
  return url.pathname.endsWith("/wmts.cgi")
    ? { body: gibsCapabilities(), headers: { "Content-Type": "application/xml" } }
    : mapTile;
}

export const sources: readonly Source[] = [
  { env: "APOD_API_URL", prefix: "/apod-basic/", defaultReply: json([]) },
  { env: "DONKI_GST_API_URL", prefix: "/gst/", defaultReply: json([]) },
  { env: "EONET_API_URL", prefix: "/eonet/", suffix: "/events/geojson",
    defaultReply: json({ type: "FeatureCollection", features: [] }) },
  { env: "ISS_API_URL", prefix: "/iss/", defaultReply: json({}) },
  { env: "JPL_SSD_BASE_URL", prefix: "/jpl/", defaultReply: jplSsdReply },
  { env: "CELESTRAK_BASE_URL", prefix: "/celestrak/", defaultReply: celestrakReply },
  { env: "USGS_FEED_BASE_URL", prefix: "/usgs/", defaultReply: () => json({
    type: "FeatureCollection", metadata: { generated: Date.now(), count: 0, status: 200 }, features: [],
  }) },
  { env: "GDACS_API_URL", prefix: "/gdacs/", defaultReply: json({ type: "FeatureCollection", features: [] }) },
  { env: "NHC_STORMS_URL", prefix: "/nhc/", defaultReply: json({ activeStorms: [] }) },
  { env: "GIBS_WMTS_BASE_URL", prefix: "/gibs/", defaultReply: earthGibsReply },
  { env: "GML_CO2_DAILY_URL", prefix: "/gml/", defaultReply: { body: "# year,month,day,decimal_date,co2_ppm\n" } },
  { env: "GISTEMP_URL", prefix: "/gistemp/", defaultReply: {
    body: "Land-Ocean: Global Means\nYear,Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec,J-D,D-N,DJF,MAM,JJA,SON\n",
  } },
  { env: "NSIDC_SEAICE_BASE_URL", prefix: "/nsidc/", defaultReply: (url) => ({
    body: url.pathname.includes("climatology") ? iceMedianHeader : dailyIceHeader,
  }) },
  { env: "EPIC_API_URL", prefix: "/epic/", defaultReply: json([]) },
  { env: "EPIC_ARCHIVE_URL", prefix: "/epic-image/", defaultReply: imageReply },
  { env: "SWPC_BASE_URL", prefix: "/swpc/", defaultReply: swpcReply },
  { env: "DONKI_BASE_URL", prefix: "/donki/", defaultReply: json([]) },
  { env: "SDO_IMAGE_BASE_URL", prefix: "/sdo/", defaultReply: imageReply },
  { env: "SOHO_IMAGE_BASE_URL", prefix: "/soho/", defaultReply: imageReply },
  { env: "LL2_BASE_URL", prefix: "/ll2/", defaultReply: json({ count: 0, next: null, previous: null, results: [] }) },
  { env: "DSN_FEED_URL", prefix: "/dsn-feed/", defaultReply: { body: emptyDsnFeedXml, headers: { "Content-Type": "application/xml" } } },
  { env: "DSN_CONFIG_URL", prefix: "/dsn-config/", defaultReply: { body: sitesOnlyDsnConfigXml, headers: { "Content-Type": "application/xml" } } },
  { env: "HORIZONS_API_URL", prefix: "/horizons/", defaultReply: (url) => json(makeHorizonsResponse(url.searchParams.get("COMMAND") ?? "-31")) },
  { env: "EXOPLANET_TAP_URL", prefix: "/exoplanets/", defaultReply: (url) => {
    const query = (url.searchParams.get("query") ?? "").toLowerCase();
    return json(query.includes("group by") ? [] : [{ n: 0 }]);
  } },
  { env: "MARS_RAW_FEED_URL", prefix: "/mars-raw/", defaultReply: json({ images: [], per_page: 6, total_results: 0, page: 0 }) },
];
