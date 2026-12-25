"use client";

import { useEffect, useState } from "react";
import { useRememberedSkyLocation } from "@/app/panels/sky-location/location-store.client";
import { formatLocalTimeOnly, formatPassDayWord } from "@/components/sky/time-format";
import type { ElementsResponse } from "@/lib/sources/celestrak/compact";
import type { SkyLocation } from "@/lib/sources/sky/location";
import { predictVisiblePassesForSatellite, prepareSatellites } from "@/lib/sources/sky/passes";

export function SkyTilePassLine({ defaultLine }: { defaultLine: string }) {
  const remembered = useRememberedSkyLocation();
  const [computed, setComputed] = useState<{ location: SkyLocation; line: string } | null>(null);
  const passLine = remembered && computed?.location === remembered ? computed.line : null;

  useEffect(() => {
    if (!remembered) return;

    const controller = new AbortController();
    const loc = remembered;
    const setPassLine = (line: string) => setComputed({ location: loc, line });

    async function computeNextIssPass() {
      try {
        const res = await fetch("/api/orbit/elements/stations", { signal: controller.signal });
        if (!res.ok) return;
        const payload = (await res.json()) as ElementsResponse;
        if (controller.signal.aborted || payload.status !== "ready") return;

        const issRow = payload.rows.find((row) => row[0] === 25544);
        if (!issRow) {
          setPassLine("No ISS elements in current station update");
          return;
        }

        const nowMs = Date.now();
        const prep = prepareSatellites([issRow], "stations", nowMs);
        if (prep.valid.length === 0) {
          setPassLine("ISS orbital elements older than 3 days");
          return;
        }

        const passes = predictVisiblePassesForSatellite(
          prep.valid[0]!,
          loc.lat,
          loc.lon,
          nowMs,
          72,
        );
        if (controller.signal.aborted) return;

        const next = passes[0];
        if (!next) {
          setPassLine("No visible ISS passes in the next 72 hours");
          return;
        }

        const dayWord = formatPassDayWord(next.visibleStartMs, nowMs).toLowerCase();
        const clock = formatLocalTimeOnly(next.visibleStartMs, false);
        setPassLine(
          `Next ISS pass: ${dayWord} ${clock} · peak ${Math.round(next.peakElevationDeg)}°`,
        );
      } catch {
        // Keep default fallback line if offline or aborted.
      }
    }

    void computeNextIssPass();
    return () => controller.abort();
  }, [remembered]);

  return <p data-sky-tile-line={passLine ? "enhanced" : "default"}>{passLine ?? defaultLine}</p>;
}
