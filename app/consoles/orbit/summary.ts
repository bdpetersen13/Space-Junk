import "server-only";
import type { ConsoleSummary } from "@/lib/console-summary";
import type { PanelResult } from "@/lib/panel-result";
import { getElementsSet, getSocrates } from "@/lib/server/sources/celestrak";

const count = new Intl.NumberFormat("en-US");
const staleAfterMs = 24 * 60 * 60 * 1000;

export async function getConsoleSummary(): Promise<PanelResult<ConsoleSummary>> {
  const [screening, decaying] = await Promise.all([getSocrates(), getElementsSet("decaying")]);
  if (screening.status === "error") return screening;
  const { metadata, pairs } = screening.data;
  const lines: string[] = [];
  const closest = pairs.reduce<(typeof pairs)[number] | undefined>((best, pair) =>
    !best || pair.rangeKm < best.rangeKm ? pair : best, undefined);
  if (closest) {
    const distance = closest.rangeKm < 1 ? `${Math.round(closest.rangeKm * 1000)} m` : `${closest.rangeKm.toFixed(2)} km`;
    lines.push(`Closest approach this week: ${distance} at ${closest.relativeSpeedKmS.toFixed(1)} km/s`);
  }
  if (decaying.status === "ready") {
    const total = decaying.data.rows.length;
    lines.push(`${count.format(total)} ${total === 1 ? "object" : "objects"} may reenter soon`);
  } else if (decaying.status === "empty") {
    lines.push("No objects listed for potential reentry");
  } else {
    console.warn(decaying.detail);
  }
  return {
    status: "ready",
    data: {
      console: "orbit", headline: `${count.format(metadata.primaries)} active satellites`,
      lines, source: "CelesTrak", observedAt: metadata.dataAt, retrievedAt: screening.retrievedAt,
      staleAfterMs, href: "/consoles/orbit",
    },
  };
}
