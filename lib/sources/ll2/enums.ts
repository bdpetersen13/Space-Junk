export type StatusTone = "accent" | "muted" | "warning" | "error";

export type RawEnumEntry = {
  id: number;
  name: string;
  abbrev: string;
};

export type LaunchStatusInfo = {
  id: number;
  name: string;
  abbrev: string;
  label: string;
  heroEligible: boolean;
  hideSeconds: boolean;
  confirmNote: boolean;
  tone: StatusTone;
  known: boolean;
};

type KnownStatus = {
  name: string;
  abbrev: string;
  heroEligible: boolean;
  hideSeconds: boolean;
  confirmNote: boolean;
  tone: StatusTone;
};

const knownStatuses: Record<number, KnownStatus> = {
  1: { name: "Go for Launch", abbrev: "Go", heroEligible: true, hideSeconds: false, confirmNote: false, tone: "accent" },
  2: { name: "To Be Determined", abbrev: "TBD", heroEligible: true, hideSeconds: true, confirmNote: true, tone: "muted" },
  3: { name: "Launch Successful", abbrev: "Success", heroEligible: false, hideSeconds: false, confirmNote: false, tone: "accent" },
  4: { name: "Launch Failure", abbrev: "Failure", heroEligible: false, hideSeconds: false, confirmNote: false, tone: "error" },
  5: { name: "On Hold", abbrev: "Hold", heroEligible: true, hideSeconds: true, confirmNote: true, tone: "warning" },
  6: { name: "Launch in Flight", abbrev: "In Flight", heroEligible: false, hideSeconds: false, confirmNote: false, tone: "accent" },
  7: { name: "Launch was a Partial Failure", abbrev: "Partial Failure", heroEligible: false, hideSeconds: false, confirmNote: false, tone: "warning" },
  8: { name: "To Be Confirmed", abbrev: "TBC", heroEligible: true, hideSeconds: true, confirmNote: true, tone: "muted" },
  9: { name: "Payload Deployed", abbrev: "Deployed", heroEligible: false, hideSeconds: false, confirmNote: false, tone: "accent" },
};

export function classifyLaunchStatus(raw: RawEnumEntry): LaunchStatusInfo {
  const known = knownStatuses[raw.id];
  const matches = known !== undefined && known.abbrev.toLowerCase() === raw.abbrev.trim().toLowerCase();
  if (!matches) {
    return {
      id: raw.id,
      name: raw.name,
      abbrev: raw.abbrev,
      label: raw.abbrev.trim() || raw.name.trim(),
      heroEligible: false,
      hideSeconds: true,
      confirmNote: false,
      tone: "muted",
      known: false,
    };
  }
  return {
    id: raw.id,
    name: raw.name,
    abbrev: raw.abbrev,
    label: raw.abbrev.trim(),
    heroEligible: known.heroEligible,
    hideSeconds: known.hideSeconds,
    confirmNote: known.confirmNote,
    tone: known.tone,
    known: true,
  };
}

export function statusToneByAbbrev(abbrev: string): StatusTone {
  const normalized = abbrev.trim().toLowerCase();
  if (normalized === "go" || normalized === "success" || normalized === "in flight" || normalized === "deployed") {
    return "accent";
  }
  if (normalized === "hold" || normalized === "partial failure") return "warning";
  if (normalized === "failure") return "error";
  return "muted";
}

export function statusHidesSeconds(statusAbbrev: string): boolean {
  const normalized = statusAbbrev.trim().toLowerCase();
  return normalized === "tbd" || normalized === "tbc" || normalized === "hold";
}

export type PrecisionKind =
  | "exact"
  | "hour"
  | "morning"
  | "afternoon"
  | "day"
  | "week"
  | "month"
  | "quarter"
  | "half"
  | "year"
  | "fiscal-year"
  | "decade"
  | "unknown";

type KnownPrecision = {
  abbrev: string;
  kind: Exclude<PrecisionKind, "unknown">;
  token?: string;
};

const knownPrecisions: Record<number, KnownPrecision> = {
  0: { abbrev: "SEC", kind: "exact" },
  1: { abbrev: "MIN", kind: "exact" },
  2: { abbrev: "HR", kind: "hour" },
  3: { abbrev: "AM", kind: "morning" },
  4: { abbrev: "PM", kind: "afternoon" },
  5: { abbrev: "DAY", kind: "day" },
  6: { abbrev: "WK", kind: "week" },
  7: { abbrev: "M", kind: "month" },
  8: { abbrev: "Q1", kind: "quarter", token: "Q1" },
  9: { abbrev: "Q2", kind: "quarter", token: "Q2" },
  10: { abbrev: "Q3", kind: "quarter", token: "Q3" },
  11: { abbrev: "Q4", kind: "quarter", token: "Q4" },
  12: { abbrev: "H1", kind: "half", token: "H1" },
  13: { abbrev: "H2", kind: "half", token: "H2" },
  14: { abbrev: "Y", kind: "year" },
  15: { abbrev: "FY", kind: "fiscal-year" },
  16: { abbrev: "DEC", kind: "decade" },
};

export type PrecisionDisplay = {
  kind: PrecisionKind;
  hasCountdown: boolean;
  usesNetPrefix: boolean;
  primary: string;
  secondary?: string;
  confirmDateNote: boolean;
  showExactTimestamps: boolean;
};

const shortUtcDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

const fullUtcMonth = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const approxHourUtc = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

function formatRoundedUtcHour(netMs: number) {
  const roundedMs = Math.round(netMs / 3_600_000) * 3_600_000;
  const date = new Date(roundedMs);
  return `${approxHourUtc.format(date)} · ${pad2(date.getUTCHours())}:00 UTC (approx.)`;
}

function utcDayDiff(netMs: number, nowMs: number) {
  const net = new Date(netMs);
  const now = new Date(nowMs);
  const netMidnight = Date.UTC(net.getUTCFullYear(), net.getUTCMonth(), net.getUTCDate());
  const nowMidnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((netMidnight - nowMidnight) / 86_400_000);
}

export function classifyPrecision(precision: RawEnumEntry | null | undefined): {
  kind: PrecisionKind;
  token?: string;
  rawName: string;
} {
  if (!precision) return { kind: "unknown", rawName: "Schedule pending" };
  const known = knownPrecisions[precision.id];
  if (!known) return { kind: "unknown", rawName: precision.name.trim() || precision.abbrev.trim() };
  const abbrev = precision.abbrev.trim();
  if (abbrev && known.abbrev.toLowerCase() !== abbrev.toLowerCase()) {
    return { kind: "unknown", rawName: precision.name.trim() || abbrev };
  }
  return { kind: known.kind, token: known.token, rawName: precision.name.trim() };
}

export function formatCountdownClock(remainingMs: number, hideSeconds: boolean) {
  const totalSeconds = Math.max(0, Math.floor(remainingMs / 1_000));
  const hours = Math.floor(totalSeconds / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;
  return hideSeconds
    ? `T − ${pad2(hours)}:${pad2(minutes)}`
    : `T − ${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
}

export function formatPrecisionDisplay(
  netIso: string,
  precision: RawEnumEntry | null | undefined,
  statusAbbrev: string,
  nowMs: number,
): PrecisionDisplay {
  const netMs = Date.parse(netIso);
  const hideSeconds = statusHidesSeconds(statusAbbrev);
  const classified = classifyPrecision(precision);
  if (!Number.isFinite(netMs) || classified.kind === "unknown") {
    return {
      kind: "unknown",
      hasCountdown: false,
      usesNetPrefix: false,
      primary: classified.rawName,
      confirmDateNote: hideSeconds,
      showExactTimestamps: false,
    };
  }

  const date = new Date(netMs);
  const year = date.getUTCFullYear();
  const remainingMs = netMs - nowMs;

  switch (classified.kind) {
    case "exact": {
      if (remainingMs <= 0) {
        return {
          kind: "exact",
          hasCountdown: true,
          usesNetPrefix: false,
          primary: "Launch time reached · awaiting update",
          confirmDateNote: hideSeconds,
          showExactTimestamps: true,
        };
      }
      return {
        kind: "exact",
        hasCountdown: true,
        usesNetPrefix: false,
        primary: formatCountdownClock(remainingMs, hideSeconds),
        confirmDateNote: hideSeconds,
        showExactTimestamps: true,
      };
    }
    case "hour": {
      if (remainingMs <= 0) {
        return {
          kind: "hour",
          hasCountdown: true,
          usesNetPrefix: false,
          primary: "Launch time reached · awaiting update",
          secondary: formatRoundedUtcHour(netMs),
          confirmDateNote: hideSeconds,
          showExactTimestamps: false,
        };
      }
      const hours = Math.max(1, Math.round(remainingMs / 3_600_000));
      return {
        kind: "hour",
        hasCountdown: true,
        usesNetPrefix: false,
        primary: `T − about ${hours} h`,
        secondary: formatRoundedUtcHour(netMs),
        confirmDateNote: hideSeconds,
        showExactTimestamps: false,
      };
    }
    case "morning":
      return {
        kind: "morning",
        hasCountdown: false,
        usesNetPrefix: false,
        primary: `Morning of ${shortUtcDate.format(date)}`,
        confirmDateNote: hideSeconds,
        showExactTimestamps: false,
      };
    case "afternoon":
      return {
        kind: "afternoon",
        hasCountdown: false,
        usesNetPrefix: false,
        primary: `Afternoon of ${shortUtcDate.format(date)}`,
        confirmDateNote: hideSeconds,
        showExactTimestamps: false,
      };
    case "day": {
      const days = utcDayDiff(netMs, nowMs);
      const relative = days <= 0 ? "today" : days === 1 ? "in 1 day" : `in ${days} days`;
      return {
        kind: "day",
        hasCountdown: false,
        usesNetPrefix: true,
        primary: `NET ${shortUtcDate.format(date)} · ${relative}`,
        confirmDateNote: hideSeconds,
        showExactTimestamps: false,
      };
    }
    case "week":
      return {
        kind: "week",
        hasCountdown: false,
        usesNetPrefix: true,
        primary: `NET week of ${shortUtcDate.format(date)}`,
        confirmDateNote: hideSeconds,
        showExactTimestamps: false,
      };
    case "month":
      return {
        kind: "month",
        hasCountdown: false,
        usesNetPrefix: true,
        primary: `NET ${fullUtcMonth.format(date)}`,
        confirmDateNote: hideSeconds,
        showExactTimestamps: false,
      };
    case "quarter":
    case "half":
      return {
        kind: classified.kind,
        hasCountdown: false,
        usesNetPrefix: true,
        primary: `NET ${classified.token} ${year}`,
        confirmDateNote: hideSeconds,
        showExactTimestamps: false,
      };
    case "year":
      return {
        kind: "year",
        hasCountdown: false,
        usesNetPrefix: true,
        primary: `NET ${year}`,
        confirmDateNote: hideSeconds,
        showExactTimestamps: false,
      };
    case "fiscal-year":
      return {
        kind: "fiscal-year",
        hasCountdown: false,
        usesNetPrefix: true,
        primary: `NET FY ${year}`,
        confirmDateNote: hideSeconds,
        showExactTimestamps: false,
      };
    case "decade": {
      const decade = Math.floor(year / 10) * 10;
      return {
        kind: "decade",
        hasCountdown: false,
        usesNetPrefix: true,
        primary: `NET ${decade}s`,
        confirmDateNote: hideSeconds,
        showExactTimestamps: false,
      };
    }
  }
}

const compactUtcDateTime = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
  hourCycle: "h23",
});

export function formatScheduleDate(
  netIso: string,
  precision: RawEnumEntry | null | undefined,
  nowMs: number,
): { text: string; usesNetPrefix: boolean } {
  const netMs = Date.parse(netIso);
  const classified = classifyPrecision(precision);
  if (!Number.isFinite(netMs) || classified.kind === "unknown") {
    return { text: classified.rawName, usesNetPrefix: false };
  }
  const date = new Date(netMs);
  if (classified.kind === "exact") {
    return { text: `${compactUtcDateTime.format(date)} UTC`, usesNetPrefix: false };
  }
  if (classified.kind === "hour") {
    const rounded = new Date(Math.round(netMs / 3_600_000) * 3_600_000);
    return { text: `${approxHourUtc.format(rounded)} · ~${pad2(rounded.getUTCHours())}:00 UTC`, usesNetPrefix: false };
  }
  const full = formatPrecisionDisplay(netIso, precision, "Go", nowMs);
  return { text: full.primary, usesNetPrefix: full.usesNetPrefix };
}
