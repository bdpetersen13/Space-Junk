import "server-only";
import { cache } from "react";
import { fetchSource, type SourceResult } from "@/lib/server/fetch-source";
import { parseMarsRawFeed, type MarsRoverFeed, type MarsRoverId } from "@/lib/sources/mars/raw";

const DEFAULT_MARS_RAW_URL = "https://mars.nasa.gov/rss/api/";

export const marsRawTags: Record<MarsRoverId, string> = {
  mars2020: "mars-raw-m2020",
  msl: "mars-raw-msl",
};

export type MarsRoverResult =
  | SourceResult<MarsRoverFeed>
  | { status: "empty"; retrievedAt: number };

export const getMarsRoverImages = cache(
  async (rover: MarsRoverId, revalidateOnRead = true): Promise<MarsRoverResult> => {
    const base = process.env.MARS_RAW_FEED_URL ?? DEFAULT_MARS_RAW_URL;
    if (!URL.canParse(base)) {
      return {
        status: "error",
        kind: "request",
        detail: "The NASA Mars raw-image endpoint is invalid.",
        retrievedAt: Date.now(),
      };
    }

    const url = new URL(base);
    url.searchParams.set("feed", "raw_images");
    url.searchParams.set("category", rover);
    url.searchParams.set("feedtype", "json");
    url.searchParams.set("num", "6");

    const sourceLabel = rover === "mars2020" ? "NASA Perseverance raw images" : "NASA Curiosity raw images";
    const result = await fetchSource(url, {
      provider: "mars-raw",
      source: sourceLabel,
      tag: marsRawTags[rover],
      revalidate: 3_600,
      timeoutMs: 20_000,
      expectedStatus: 200,
      revalidateOnRead,
      selectVersion: "1",
      select(raw) {
        const parsed = parseMarsRawFeed(raw, rover, 6);
        return "status" in parsed ? parsed : { ok: true, data: parsed };
      },
    });

    if (result.status === "error") return result;
    if (result.data.images.length === 0) {
      return { status: "empty", retrievedAt: result.retrievedAt };
    }
    return result;
  },
);
