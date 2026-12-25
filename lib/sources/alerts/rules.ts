import type { Disaster } from "@/lib/sources/gdacs/events";
import type { Storm } from "@/lib/sources/nhc/storms";
import type { SwpcAlert } from "@/lib/sources/swpc/alerts";
import { scaleWords } from "@/lib/sources/swpc/kp-bands";
import { scaleKeys, type ScaleDay, type ScaleKey } from "@/lib/sources/swpc/scales";
import type { Quake } from "@/lib/sources/usgs/feed";

export type AlertKind = "ongoing" | "watch" | "warning" | "red-alert" | "hurricane" | "pager";
export type AlertLevel = 1 | 2 | 3 | 4 | 5;
export type AlertTone = "warning" | "error";

export type QualifyingAlert = {
  id: string;
  source: "NOAA SWPC" | "GDACS" | "NOAA NHC" | "USGS";
  level: AlertLevel;
  kind: AlertKind;
  typeLabel: string;
  tone: AlertTone;
  headline: string;
  issuedAt: number;
  href: string;
  agencyUrl: string;
  swpcScale?: ScaleKey;
  targetDaysUtc?: readonly string[];
};

const DAY_MS = 24 * 3_600_000;

const SWPC_SCALE_NOUNS: Record<ScaleKey, string> = {
  G: "geomagnetic storm",
  R: "radio blackout",
  S: "radiation storm",
};

const MONTH_ABBREVS: Record<string, string> = {
  jan: "01",
  feb: "02",
  mar: "03",
  apr: "04",
  may: "05",
  jun: "06",
  jul: "07",
  aug: "08",
  sep: "09",
  oct: "10",
  nov: "11",
  dec: "12",
};

function utcDayKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function parseSwpcValidityTimestamp(raw: string): number | null {
  // Matches e.g. "2026 Dec 20 2359 UTC"
  const match = /^(\d{4})\s+([A-Za-z]{3})\s+(\d{1,2})\s+(\d{2})(\d{2})\s+UTC$/i.exec(raw.trim());
  if (!match) return null;
  const [, year, mon, day, hh, mm] = match;
  const monthNum = MONTH_ABBREVS[mon.toLowerCase()];
  if (!monthNum) return null;
  const parsed = Date.parse(`${year}-${monthNum}-${day.padStart(2, "0")}T${hh}:${mm}:00Z`);
  return Number.isFinite(parsed) ? parsed : null;
}

function extractSerialNumber(message: string): string | null {
  return message.match(/^Serial Number:[ \t]*(\d+)[ \t]*$/im)?.[1] ?? null;
}

function extractCancelSerialNumber(message: string): string | null {
  return message.match(/^Cancel Serial Number:[ \t]*(\d+)[ \t]*$/im)?.[1] ?? null;
}

function extractSwpcValidUntilMs(message: string): number | null {
  const extended = message.match(/^Now Valid Until:[ \t]*(.+)$/im)?.[1];
  if (extended) {
    const parsed = parseSwpcValidityTimestamp(extended);
    if (parsed !== null) return parsed;
  }
  const validTo = message.match(/^Valid To:[ \t]*(.+)$/im)?.[1];
  if (validTo) {
    const parsed = parseSwpcValidityTimestamp(validTo);
    if (parsed !== null) return parsed;
  }
  return null;
}

function extractWatchTargetDaysUtc(message: string, issuedAtMs: number): string[] {
  const issueDate = new Date(issuedAtMs);
  const issueYear = issueDate.getUTCFullYear();
  const issueMonth = issueDate.getUTCMonth() + 1;

  // Match explicit day-level predictions such as "Dec 20  G1 (Minor)" or "predicted Dec 20"
  const days = new Set<string>();
  const dayPredictionPattern = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d{1,2})\b[^\r\n]*?\b[GSR][1-5]\b/gi;
  for (const match of message.matchAll(dayPredictionPattern)) {
    const monthStr = MONTH_ABBREVS[match[1].slice(0, 3).toLowerCase()];
    if (!monthStr) continue;
    const monthNum = Number(monthStr);
    const year = issueMonth === 12 && monthNum === 1 ? issueYear + 1 : issueYear;
    days.add(`${year}-${monthStr}-${match[2].padStart(2, "0")}`);
  }
  return [...days];
}

export function qualifySwpcScales(current: ScaleDay | null | undefined): QualifyingAlert[] {
  if (!current) return [];
  const dayKey = utcDayKey(current.at);
  const results: QualifyingAlert[] = [];

  for (const key of scaleKeys) {
    const level = current.levels[key];
    if (level === null || level < 1) continue;
    const scaleText = (current.texts?.[key] ?? scaleWords[level]).toLowerCase();
    const tone: AlertTone = level >= 3 ? "error" : "warning";
    results.push({
      id: `swpc-scale:${key}:${level}:${dayKey}`,
      source: "NOAA SWPC",
      level: level as AlertLevel,
      kind: "ongoing",
      typeLabel: "Ongoing",
      tone,
      headline: `Ongoing: ${key}${level} (${scaleText}) ${SWPC_SCALE_NOUNS[key]}`,
      issuedAt: current.at,
      href: "/panels/sun-now",
      agencyUrl: "https://www.swpc.noaa.gov/noaa-scales-explanation",
      swpcScale: key,
      targetDaysUtc: [dayKey],
    });
  }

  return results;
}

export function qualifySwpcAlerts(
  alerts: readonly SwpcAlert[] | null | undefined,
  nowMs: number,
): QualifyingAlert[] {
  if (!alerts || alerts.length === 0) return [];

  // Build set of cancelled serial numbers from CANCEL messages in the feed.
  // SWPC cancellation messages repeat the original Space Weather Message Code
  // (e.g. WARK04 or WATA20), include a "CANCEL WARNING:" / "CANCEL WATCH:" line,
  // and reference the original advisory via "Cancel Serial Number: <N>".
  const cancellations: Array<{ code: string; cancelSerial: string; issuedAt: number }> = [];
  for (const item of alerts) {
    if (item.issuedAt > nowMs) continue;
    const cancelSerial = extractCancelSerialNumber(item.message);
    const hasCancelLine = /^CANCEL\b/im.test(item.message);
    if (cancelSerial && hasCancelLine) {
      cancellations.push({
        code: item.code,
        cancelSerial,
        issuedAt: item.issuedAt,
      });
    }
  }

  const cutoffMs = nowMs - DAY_MS;
  const qualified: QualifyingAlert[] = [];

  for (const item of alerts) {
    if (item.issuedAt < cutoffMs || item.issuedAt > nowMs) continue;
    const prefix = item.code.slice(0, 3);
    if (prefix !== "WAT" && prefix !== "WAR") continue;

    const serial = extractSerialNumber(item.message);
    if (
      serial &&
      cancellations.some(
        (cancel) =>
          cancel.cancelSerial === serial &&
          cancel.issuedAt >= item.issuedAt &&
          (cancel.code === item.code || cancel.code.startsWith("CAN")),
      )
    ) {
      continue;
    }

    const validUntilMs = extractSwpcValidUntilMs(item.message);
    if (validUntilMs !== null && validUntilMs < nowMs) {
      continue;
    }

    const lines = item.message.split(/\r\n|\n|\r/).map((line) => line.trim());
    const verbatimLine = lines.find((line) => /^(?:WATCH|WARNING):[ \t]*\S/i.test(line));
    if (!verbatimLine) continue;

    let bestScale: ScaleKey | null = null;
    let bestLevel = 0;
    for (const match of verbatimLine.matchAll(/\b([GSR])([1-5])\b/g)) {
      const scaleKey = match[1] as ScaleKey;
      const scaleLevel = Number(match[2]);
      if (scaleLevel > bestLevel) {
        bestLevel = scaleLevel;
        bestScale = scaleKey;
      }
    }
    if (!bestScale || bestLevel < 1) continue;

    const isWatch = prefix === "WAT";
    const targetDaysUtc = isWatch ? extractWatchTargetDaysUtc(item.message, item.issuedAt) : [];

    qualified.push({
      id: `swpc-alert:${item.code}:${serial ?? item.issuedAt}`,
      source: "NOAA SWPC",
      level: bestLevel as AlertLevel,
      kind: isWatch ? "watch" : "warning",
      typeLabel: isWatch ? "Watch" : "Warning",
      tone: isWatch ? "warning" : "error",
      headline: verbatimLine,
      issuedAt: item.issuedAt,
      href: "/panels/sun-alerts",
      agencyUrl: "https://www.swpc.noaa.gov/products/alerts-watches-and-warnings",
      swpcScale: bestScale,
      targetDaysUtc,
    });
  }

  return qualified;
}

export type GdacsAlertCandidate = Pick<
  Disaster,
  "id" | "name" | "alert" | "severity" | "startedAt" | "updatedAt" | "href"
> & {
  iscurrent?: unknown;
};

export function qualifyGdacsAlerts(
  disasters: readonly GdacsAlertCandidate[] | null | undefined,
): QualifyingAlert[] {
  if (!disasters || disasters.length === 0) return [];
  const results: QualifyingAlert[] = [];

  for (const disaster of disasters) {
    // When raw properties are passed directly, require strict string "true".
    // Parsed Disaster records from parseGdacs() already enforce iscurrent === "true".
    if (disaster.iscurrent !== undefined && disaster.iscurrent !== "true") continue;
    if (disaster.alert !== "Red") continue;

    const severity = disaster.severity?.trim();
    const headline = severity ? `${disaster.name} · ${severity}` : disaster.name;

    results.push({
      id: `gdacs:${disaster.id}`,
      source: "GDACS",
      level: 3,
      kind: "red-alert",
      typeLabel: "Red alert",
      tone: "error",
      headline,
      issuedAt: disaster.updatedAt ?? disaster.startedAt,
      href: "/panels/earth-disasters",
      agencyUrl: disaster.href,
    });
  }

  return results;
}

export function qualifyNhcAlerts(storms: readonly Storm[] | null | undefined): QualifyingAlert[] {
  if (!storms || storms.length === 0) return [];
  const results: QualifyingAlert[] = [];

  for (const storm of storms) {
    if (storm.classification !== "HU") continue;
    results.push({
      id: `nhc:${storm.id}`,
      source: "NOAA NHC",
      level: 2,
      kind: "hurricane",
      typeLabel: "Hurricane",
      tone: "warning",
      headline: `${storm.name}: hurricane, ${storm.intensityKt} kt`,
      issuedAt: storm.updatedAt,
      href: "/panels/earth-storms",
      agencyUrl: storm.advisoryUrl ?? storm.forecastUrl ?? "https://www.nhc.noaa.gov/",
    });
  }

  return results;
}

export function qualifyUsgsAlerts(
  quakes: readonly Quake[] | null | undefined,
  nowMs: number,
): QualifyingAlert[] {
  if (!quakes || quakes.length === 0) return [];
  const cutoffMs = nowMs - DAY_MS;
  const results: QualifyingAlert[] = [];

  for (const quake of quakes) {
    if (quake.time < cutoffMs || quake.time > nowMs) continue;
    if (quake.alert !== "orange" && quake.alert !== "red") continue;

    const isRed = quake.alert === "red";
    const baseTitle = quake.title?.trim() || `M ${quake.magnitude.toFixed(1)} - ${quake.place}`;

    results.push({
      id: `usgs:${quake.id}:${quake.alert}`,
      source: "USGS",
      level: isRed ? 3 : 2,
      kind: "pager",
      typeLabel: `PAGER ${quake.alert}`,
      tone: isRed ? "error" : "warning",
      headline: `${baseTitle} · PAGER ${quake.alert}`,
      issuedAt: quake.time,
      href: "/panels/earth-quakes?range=significant_month",
      agencyUrl: quake.href,
    });
  }

  return results;
}

export function deduplicateAndSortAlerts(alerts: readonly QualifyingAlert[]): QualifyingAlert[] {
  const ongoingScales = alerts.filter(
    (alert): alert is QualifyingAlert & { swpcScale: ScaleKey } =>
      alert.kind === "ongoing" && alert.swpcScale !== undefined,
  );

  const filtered = alerts.filter((alert) => {
    if (alert.kind !== "watch" || !alert.swpcScale) return true;
    const watchIssueDay = utcDayKey(alert.issuedAt);
    const watchDays =
      alert.targetDaysUtc && alert.targetDaysUtc.length > 0
        ? alert.targetDaysUtc
        : [watchIssueDay];

    // A current-scale item suppresses a watch for the same scale and day.
    const suppressed = ongoingScales.some((ongoing) => {
      if (ongoing.swpcScale !== alert.swpcScale) return false;
      if (ongoing.level < alert.level) return false;
      const ongoingDay = ongoing.targetDaysUtc?.[0] ?? utcDayKey(ongoing.issuedAt);
      return watchDays.every((day) => day === ongoingDay);
    });

    return !suppressed;
  });

  return [...filtered].sort(
    (a, b) => b.level - a.level || b.issuedAt - a.issuedAt || a.id.localeCompare(b.id),
  );
}

export type BuildOverviewAlertsInput = {
  nowMs: number;
  swpcCurrentScales?: ScaleDay | null;
  swpcAlerts?: readonly SwpcAlert[] | null;
  gdacsDisasters?: readonly GdacsAlertCandidate[] | null;
  nhcStorms?: readonly Storm[] | null;
  usgsSignificantQuakes?: readonly Quake[] | null;
};

export function buildOverviewAlerts(input: BuildOverviewAlertsInput): QualifyingAlert[] {
  const combined: QualifyingAlert[] = [
    ...qualifySwpcScales(input.swpcCurrentScales),
    ...qualifySwpcAlerts(input.swpcAlerts, input.nowMs),
    ...qualifyGdacsAlerts(input.gdacsDisasters),
    ...qualifyNhcAlerts(input.nhcStorms),
    ...qualifyUsgsAlerts(input.usgsSignificantQuakes, input.nowMs),
  ];
  return deduplicateAndSortAlerts(combined);
}
