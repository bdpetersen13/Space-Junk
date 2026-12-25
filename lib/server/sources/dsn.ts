import "server-only";
import { cache } from "react";
import { fetchSource, type SourceError, type SourceResult } from "@/lib/server/fetch-source";
import { parseDsnConfig, type DsnConfigData } from "@/lib/sources/dsn/config";
import { parseDsnFeed, type DsnFeedData } from "@/lib/sources/dsn/feed";
import { countDistinctSpacecraft } from "@/lib/sources/dsn/format";

export const dsnFeedTag = "dsn-now";
export const dsnConfigTag = "dsn-config";

const DEFAULT_FEED_URL = "https://eyes.nasa.gov/dsn/data/dsn.xml";
const DEFAULT_CONFIG_URL = "https://eyes.nasa.gov/dsn/config.xml";

export const getDsnFeed = cache(async (revalidateOnRead = true): Promise<SourceResult<DsnFeedData>> => {
  const target = process.env.DSN_FEED_URL ?? DEFAULT_FEED_URL;
  if (!URL.canParse(target)) {
    return {
      status: "error",
      kind: "request",
      detail: "The NASA DSN Now endpoint is invalid.",
      retrievedAt: Date.now(),
    };
  }
  return fetchSource(new URL(target), {
    provider: "dsn",
    source: "NASA DSN Now",
    tag: dsnFeedTag,
    revalidate: 30,
    mode: "text",
    expectedStatus: 200,
    revalidateOnRead,
    selectVersion: "1",
    select(raw) {
      const parsed = parseDsnFeed(String(raw));
      return "status" in parsed ? parsed : { ok: true, data: parsed };
    },
  });
});

export const getDsnConfig = cache(async (revalidateOnRead = true): Promise<SourceResult<DsnConfigData>> => {
  const target = process.env.DSN_CONFIG_URL ?? DEFAULT_CONFIG_URL;
  if (!URL.canParse(target)) {
    return {
      status: "error",
      kind: "request",
      detail: "The NASA DSN config endpoint is invalid.",
      retrievedAt: Date.now(),
    };
  }
  return fetchSource(new URL(target), {
    provider: "dsn",
    source: "NASA DSN config",
    tag: dsnConfigTag,
    revalidate: 86_400,
    mode: "text",
    expectedStatus: 200,
    revalidateOnRead,
    selectVersion: "1",
    select(raw) {
      const parsed = parseDsnConfig(String(raw));
      return "status" in parsed ? parsed : { ok: true, data: parsed };
    },
  });
});

export type DsnNowSnapshot = {
  feed: DsnFeedData;
  config: DsnConfigData | null;
  configUnavailable: boolean;
  activeSpacecraft: number;
};

export type DsnNowResult =
  | { status: "ready"; data: DsnNowSnapshot; retrievedAt: number }
  | { status: "empty"; retrievedAt: number }
  | SourceError;

export const getDsnNow = cache(async (revalidateOnRead = true): Promise<DsnNowResult> => {
  const [feed, config] = await Promise.all([
    getDsnFeed(revalidateOnRead),
    getDsnConfig(revalidateOnRead),
  ]);

  if (feed.status === "error") return feed;

  const activeSpacecraft = countDistinctSpacecraft(feed.data.stations);
  if (activeSpacecraft === 0) {
    return { status: "empty", retrievedAt: feed.retrievedAt };
  }

  return {
    status: "ready",
    data: {
      feed: feed.data,
      config: config.status === "ready" ? config.data : null,
      configUnavailable: config.status === "error",
      activeSpacecraft,
    },
    retrievedAt: feed.retrievedAt,
  };
});
