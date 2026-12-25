import "server-only";
import { getFlaresLatest, getKp1m, getScales } from "@/lib/server/sources/swpc";
import type { ConsoleSummary } from "@/lib/console-summary";
import type { PanelResult } from "@/lib/panel-result";
import { kpStaleAfterMs } from "@/lib/sources/swpc/kp";
import { kpHeadline, scaleWords, type ScaleLevel } from "@/lib/sources/swpc/kp-bands";
import { scaleKeys } from "@/lib/sources/swpc/scales";

const utcDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export async function getConsoleSummary(): Promise<PanelResult<ConsoleSummary>> {
  const [kp, scales, flare] = await Promise.all([getKp1m(), getScales(), getFlaresLatest()]);
  if (kp.status === "error") return kp;

  const lines: string[] = [];
  const chips: NonNullable<ConsoleSummary["chips"]> = [];
  let officialG: ScaleLevel | null = null;
  if (scales.status === "ready") {
    officialG = scales.data.current.levels.G;
    const tomorrow = new Date();
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    const day = utcDay.format(tomorrow);
    const predictedG = scales.data.forecast.find((item) => utcDay.format(item.at) === day)?.levels.G;
    if (predictedG !== undefined && predictedG !== null) {
      lines.push(predictedG > 0 ? `Tomorrow: G${predictedG} ${scaleWords[predictedG]} expected` : "Tomorrow: no geomagnetic storms forecast");
    }
    for (const key of scaleKeys) {
      const level = scales.data.current.levels[key];
      if (level !== null) chips.push({ label: `${key}${level}`, level });
    }
  } else {
    console.warn(scales.detail);
  }

  if (flare.status === "ready") {
    const { maxClass, maxAt } = flare.data;
    lines.push(`Latest flare: ${maxClass}${maxAt !== null ? ` · ${utcDay.format(maxAt)}` : ""}`);
  } else {
    console.warn(flare.detail);
  }

  return {
    status: "ready",
    data: {
      console: "sun", headline: kpHeadline(kp.data.kp, officialG),
      lines, chips, source: "NOAA SWPC", observedAt: kp.data.at, retrievedAt: kp.retrievedAt,
      staleAfterMs: kpStaleAfterMs, href: "/consoles/sun",
    },
  };
}
