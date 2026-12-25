"use server";

import { retrySource } from "@/lib/server/retry-source";
import { getKp1m, getKp3h, getKpForecast, getMagSummary, getScales, getWindSummary } from "@/lib/server/sources/swpc";

const feeds = {
  scales: { tag: "swpc-scales", read: getScales },
  estimate: { tag: "swpc-kp-1m", read: getKp1m },
  official: { tag: "swpc-kp-3h", read: getKp3h },
  forecast: { tag: "swpc-kp-forecast", read: getKpForecast },
  speed: { tag: "swpc-wind-summary", read: getWindSummary },
  magnetic: { tag: "swpc-mag-summary", read: getMagSummary },
} as const;

export async function retrySunNow(feed: keyof typeof feeds) {
  if (!Object.hasOwn(feeds, feed)) return;
  const { tag, read } = feeds[feed];
  await retrySource(tag, () => read(false));
}
