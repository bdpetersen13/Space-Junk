import { subsolarPoint } from "@/lib/sources/solar/terminator";
import { DSN_COMPLEX_SITES, type DsnConfigData } from "./config";
import type { DsnDish, DsnSignal, DsnStation } from "./feed";

const PLACEHOLDER_NAMES = new Set(["DSN", "TEST"]);

export function isPlaceholderTarget(name: string, id?: string | null): boolean {
  const upper = name.trim().toUpperCase();
  if (PLACEHOLDER_NAMES.has(upper)) return true;
  if (id !== null && id !== undefined && id.trim() === "99") return true;
  return false;
}

export function countDistinctSpacecraft(stations: readonly DsnStation[]): number {
  const distinct = new Set<string>();
  for (const station of stations) {
    for (const dish of station.dishes) {
      for (const target of dish.targets) {
        if (!isPlaceholderTarget(target.name, target.id)) {
          distinct.add(target.name.trim().toUpperCase());
        }
      }
    }
  }
  return distinct.size;
}

export function resolveSpacecraftName(
  code: string,
  config: DsnConfigData | null,
): { label: string; unknownCode: boolean } {
  const trimmed = code.trim();
  const lookup = trimmed.toLowerCase();
  if (!config) {
    return { label: trimmed.toUpperCase(), unknownCode: false };
  }
  const friendly = config.spacecraftNames[lookup];
  if (friendly) {
    return { label: friendly, unknownCode: false };
  }
  return { label: trimmed.toUpperCase(), unknownCode: true };
}

export function formatDishLabel(dishName: string, config: DsnConfigData | null): {
  name: string;
  typeLabel: string | null;
} {
  const key = dishName.trim().toUpperCase();
  const meta = config?.dishes[key];
  if (meta) {
    const dashed = meta.friendlyName.replace(/^DSS\s+(\d+)$/i, "DSS-$1");
    return { name: dashed, typeLabel: meta.typeLabel };
  }
  const fallbackName = key.replace(/^DSS(\d+)$/i, "DSS-$1");
  return { name: fallbackName, typeLabel: null };
}

function formatThreeSigFigs(value: number): string {
  const precise = Number(value.toPrecision(3));
  return precise.toString();
}

export function formatDataRate(bps: number | null, direction: "up" | "down"): string | null {
  if (direction === "up" && (bps === null || bps === 0)) {
    return "carrier";
  }
  if (bps === null || !Number.isFinite(bps) || bps <= 0) {
    return null;
  }
  if (bps >= 1_000_000) {
    return `${formatThreeSigFigs(bps / 1_000_000)} Mbps`;
  }
  if (bps >= 1_000) {
    return `${formatThreeSigFigs(bps / 1_000)} kbps`;
  }
  return `${formatThreeSigFigs(bps)} bps`;
}

export function formatSignalSummary(signal: DsnSignal): {
  directionLabel: string;
  bandLabel: string | null;
  rateLabel: string | null;
} {
  const directionLabel = signal.direction === "down" ? "↓ Downlink" : "↑ Uplink";
  const bandLabel = signal.band ? `${signal.band}-band` : null;
  const rateLabel = formatDataRate(signal.dataRateBps, signal.direction);
  return { directionLabel, bandLabel, rateLabel };
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function formatComplexLocalTime(timeUtcMs: number, timeZoneOffsetMs: number): string {
  const localDate = new Date(timeUtcMs + timeZoneOffsetMs);
  const hh = pad2(localDate.getUTCHours());
  const mm = pad2(localDate.getUTCMinutes());

  const totalMinutes = Math.round(timeZoneOffsetMs / 60_000);
  const sign = totalMinutes < 0 ? "−" : "+";
  const absMinutes = Math.abs(totalMinutes);
  const offsetHours = Math.floor(absMinutes / 60);
  const offsetRemMinutes = absMinutes % 60;
  const offsetText = totalMinutes === 0
    ? "UTC"
    : offsetRemMinutes === 0
      ? `UTC${sign}${offsetHours}`
      : `UTC${sign}${offsetHours}:${pad2(offsetRemMinutes)}`;

  return `${hh}:${mm} local (${offsetText})`;
}

export function complexDaylight(
  stationCode: string,
  timeUtcMs: number,
  config: DsnConfigData | null,
): { state: "Day" | "Night"; region: string | null } {
  const key = stationCode.trim().toLowerCase();
  const fallback = DSN_COMPLEX_SITES[key];
  const cfgSite = config?.sites[key];
  const latitude = cfgSite?.latitude ?? fallback?.latitude ?? 0;
  const longitude = cfgSite?.longitude ?? fallback?.longitude ?? 0;
  const region = fallback?.region ?? null;

  const [sunLon, sunLat] = subsolarPoint(new Date(timeUtcMs));
  const rad = Math.PI / 180;
  const sinAlt =
    Math.sin(sunLat * rad) * Math.sin(latitude * rad) +
    Math.cos(sunLat * rad) * Math.cos(latitude * rad) * Math.cos((longitude - sunLon) * rad);
  const altitudeDeg = Math.asin(Math.max(-1, Math.min(1, sinAlt))) / rad;

  return {
    state: altitudeDeg >= -0.833 ? "Day" : "Night",
    region,
  };
}

export type ClassifiedDish =
  | {
      kind: "spacecraft";
      targets: { code: string; label: string; unknownCode: boolean }[];
    }
  | {
      kind: "placeholder";
      activity: string;
    }
  | {
      kind: "idle";
    };

export function classifyDishTargets(dish: DsnDish, config: DsnConfigData | null): ClassifiedDish {
  const realTargets = dish.targets.filter((target) => !isPlaceholderTarget(target.name, target.id));
  if (realTargets.length > 0) {
    const seen = new Set<string>();
    const targets: { code: string; label: string; unknownCode: boolean }[] = [];
    for (const target of realTargets) {
      const upper = target.name.trim().toUpperCase();
      if (seen.has(upper)) continue;
      seen.add(upper);
      const resolved = resolveSpacecraftName(target.name, config);
      targets.push({ code: upper, label: resolved.label, unknownCode: resolved.unknownCode });
    }
    return { kind: "spacecraft", targets };
  }

  if (dish.targets.length > 0) {
    return {
      kind: "placeholder",
      activity: dish.activity || "Station testing and calibration",
    };
  }

  const lowerActivity = dish.activity.trim().toLowerCase();
  if (lowerActivity && lowerActivity !== "idle" && lowerActivity !== "none") {
    return {
      kind: "placeholder",
      activity: dish.activity,
    };
  }

  return { kind: "idle" };
}
