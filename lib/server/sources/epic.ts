import "server-only";
import { cache } from "react";
import { fetchSource, type SourceResult } from "@/lib/server/fetch-source";
import { epicImagePath, parseEpicNatural, type EpicFrame } from "@/lib/sources/epic/natural";

export const epicTag = "epic-natural";
export type EpicImage = EpicFrame & { src: string };
type EpicDay = { date: string; images: EpicImage[] };

export const getEpicNatural = cache(async (revalidateOnRead = true): Promise<SourceResult<EpicDay> | { status: "empty"; retrievedAt: number }> => {
  const base = (process.env.EPIC_API_URL ?? "https://epic.gsfc.nasa.gov/api").replace(/\/$/, "");
  const endpoint = `${base}/natural`;
  if (!URL.canParse(endpoint)) {
    return { status: "error", kind: "request", detail: "The NASA EPIC endpoint is invalid.", retrievedAt: Date.now() } as const;
  }
  const result = await fetchSource(new URL(endpoint), {
    provider: "epic", source: "NASA EPIC", tag: epicTag, revalidate: 3_600,
    revalidateOnRead, maxCachedBytes: 32_000, selectVersion: "1",
    select(raw) {
      const result = parseEpicNatural(raw);
      if (result.status === "error") return result;
      return { ok: true, data: result.status === "ready" ? result.data : null };
    },
  });
  if (result.status === "error") return result;
  if (result.data === null) return { status: "empty", retrievedAt: result.retrievedAt } as const;

  const archive = (process.env.EPIC_ARCHIVE_URL ?? "https://epic.gsfc.nasa.gov/archive").replace(/\/$/, "");
  if (!/^https?:\/\//i.test(archive) || !URL.canParse(archive)) {
    return { status: "error", kind: "request", detail: "The NASA EPIC image archive endpoint is invalid.", retrievedAt: Date.now() } as const;
  }
  const { date, frames } = result.data;
  const images: EpicImage[] = frames.map((frame) => ({ ...frame, src: `${archive}/${epicImagePath(frame)}` }));
  return { ...result, data: { date, images } };
});
