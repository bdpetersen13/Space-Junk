import {
  formatPrecisionDisplay,
  statusHidesSeconds,
  type PrecisionDisplay,
  type RawEnumEntry,
} from "./enums";

const defaultPrecisionById: Record<number, { name: string; abbrev: string }> = {
  0: { name: "Second", abbrev: "SEC" },
  1: { name: "Minute", abbrev: "MIN" },
  2: { name: "Hour", abbrev: "HR" },
  3: { name: "Morning", abbrev: "AM" },
  4: { name: "Afternoon", abbrev: "PM" },
  5: { name: "Day", abbrev: "DAY" },
  6: { name: "Week", abbrev: "WK" },
  7: { name: "Month", abbrev: "M" },
  8: { name: "Quarter 1", abbrev: "Q1" },
  9: { name: "Quarter 2", abbrev: "Q2" },
  10: { name: "Quarter 3", abbrev: "Q3" },
  11: { name: "Quarter 4", abbrev: "Q4" },
  12: { name: "Year Half 1", abbrev: "H1" },
  13: { name: "Year Half 2", abbrev: "H2" },
  14: { name: "Year", abbrev: "Y" },
  15: { name: "Fiscal Year", abbrev: "FY" },
  16: { name: "Decade", abbrev: "DEC" },
};

export function resolvePrecisionEntry(
  precisionId: number | null | undefined,
  precisionName?: string | null,
  precisionAbbrev?: string | null,
): RawEnumEntry | null {
  if (precisionId === null || precisionId === undefined) return null;
  const fallback = defaultPrecisionById[precisionId];
  return {
    id: precisionId,
    name: precisionName?.trim() || fallback?.name || "Schedule pending",
    abbrev: precisionAbbrev?.trim() ?? fallback?.abbrev ?? "",
  };
}

const utcDateFmt = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

const utcMinuteTimeFmt = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
  hourCycle: "h23",
});

const utcSecondTimeFmt = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  timeZone: "UTC",
  hourCycle: "h23",
});

export type CountdownModel = {
  display: PrecisionDisplay;
  ticksEveryMs: number | null;
  utcScheduleLine: string | null;
  localTimeText: string | null;
  accessibleScheduleLabel: string;
  confirmNoteText: string | null;
};

export function buildCountdownModel({
  net,
  precisionId,
  precisionName,
  precisionAbbrev,
  statusAbbrev,
  nowMs,
  includeLocalTime = false,
  localTimeZone,
}: {
  net: string;
  precisionId: number | null | undefined;
  precisionName?: string | null;
  precisionAbbrev?: string | null;
  statusAbbrev: string;
  nowMs: number;
  includeLocalTime?: boolean;
  localTimeZone?: string;
}): CountdownModel {
  const precision = resolvePrecisionEntry(precisionId, precisionName, precisionAbbrev);
  const display = formatPrecisionDisplay(net, precision, statusAbbrev, nowMs);
  const netMs = Date.parse(net);
  const hideSeconds = statusHidesSeconds(statusAbbrev);
  const includeSeconds = precision?.id === 0 && !hideSeconds;

  let utcScheduleLine: string | null = null;
  let localTimeText: string | null = null;
  let accessibleScheduleLabel = `Launch schedule: ${display.primary}`;

  if (Number.isFinite(netMs)) {
    const date = new Date(netMs);
    if (display.showExactTimestamps) {
      const datePart = utcDateFmt.format(date);
      const timePart = includeSeconds ? utcSecondTimeFmt.format(date) : utcMinuteTimeFmt.format(date);
      utcScheduleLine = `${datePart} · ${timePart} UTC`;
      accessibleScheduleLabel = `Launch scheduled for ${datePart} at ${utcMinuteTimeFmt.format(date)} UTC`;

      if (includeLocalTime) {
        const localFmt = new Intl.DateTimeFormat(undefined, {
          hour: "2-digit",
          minute: "2-digit",
          ...(includeSeconds ? { second: "2-digit" } : {}),
          timeZoneName: "short",
          ...(localTimeZone ? { timeZone: localTimeZone } : {}),
        });
        localTimeText = `your time: ${localFmt.format(date)}`;
      }
    } else if (display.kind === "hour" && display.secondary) {
      utcScheduleLine = display.secondary;
      const rounded = new Date(Math.round(netMs / 3_600_000) * 3_600_000);
      accessibleScheduleLabel = `Launch scheduled for approximately ${utcDateFmt.format(rounded)} at ${utcMinuteTimeFmt.format(rounded)} UTC`;
    }
  }

  let ticksEveryMs: number | null = null;
  if (Number.isFinite(netMs) && netMs > nowMs) {
    if (display.kind === "exact") {
      ticksEveryMs = hideSeconds ? 15_000 : 1_000;
    } else if (display.kind === "hour") {
      ticksEveryMs = 60_000;
    }
  }

  return {
    display,
    ticksEveryMs,
    utcScheduleLine,
    localTimeText,
    accessibleScheduleLabel,
    confirmNoteText: display.confirmDateNote ? "Date to be confirmed" : null,
  };
}
