import type { CadSizeEstimate } from "./cad";

const approxUtcDateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});

const approxUtcShortDateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

const fullNumber = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 1 });
const twoDecimals = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatApproxUtc(approxUtcMinuteMs: number): string {
  const parts = approxUtcDateTimeFormatter.formatToParts(approxUtcMinuteMs);
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  const hour = parts.find((part) => part.type === "hour")?.value ?? "00";
  const minute = parts.find((part) => part.type === "minute")?.value ?? "00";
  return `${month} ${day} ${hour}:${minute} ≈UTC`;
}

export function formatApproxUtcDate(approxUtcMinuteMs: number): string {
  return approxUtcShortDateFormatter.format(approxUtcMinuteMs);
}

export function roundToThreeSigFigs(value: number): number {
  if (!Number.isFinite(value) || value === 0) return 0;
  return Number(value.toPrecision(3));
}

export function formatDistanceKm(km: number): string {
  const rounded = roundToThreeSigFigs(km);
  if (rounded >= 1_000_000) {
    return `${(rounded / 1_000_000).toPrecision(3)} M km`;
  }
  return `${fullNumber.format(Math.round(rounded))} km`;
}

export function formatDistanceLd(ld: number): string {
  return `${twoDecimals.format(ld)} LD`;
}

function formatMeterValue(meters: number): string {
  if (meters >= 1_000) {
    return `${oneDecimal.format(meters / 1_000)} km`;
  }
  if (meters >= 100) {
    return `${fullNumber.format(Math.round(meters))} m`;
  }
  return `${oneDecimal.format(Number(meters.toPrecision(2)))} m`;
}

export function formatCadSize(size: CadSizeEstimate): string {
  if (size.kind === "measured") {
    return formatMeterValue(size.meters);
  }
  const minUnit = size.minMeters >= 1_000 ? "km" : "m";
  const maxUnit = size.maxMeters >= 1_000 ? "km" : "m";
  if (minUnit === maxUnit && minUnit === "m") {
    const minVal = size.minMeters >= 100
      ? fullNumber.format(Math.round(size.minMeters))
      : oneDecimal.format(Number(size.minMeters.toPrecision(2)));
    const maxVal = size.maxMeters >= 100
      ? fullNumber.format(Math.round(size.maxMeters))
      : oneDecimal.format(Number(size.maxMeters.toPrecision(2)));
    return `~${minVal}–${maxVal} m`;
  }
  return `~${formatMeterValue(size.minMeters)}–${formatMeterValue(size.maxMeters)}`;
}

export function formatSignedDecimal(value: number, digits = 2): string {
  const fixed = Math.abs(value).toFixed(digits);
  return value < 0 ? `−${fixed}` : fixed;
}
