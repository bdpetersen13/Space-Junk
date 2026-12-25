const utcClockFormatter = new Intl.DateTimeFormat("en-GB", {
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
  timeZoneName: "short",
});

export function formatLocalClock(timeMs: number, withSeconds = false): { local: string; utcTooltip: string } {
  const formatter = new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    ...(withSeconds ? { second: "2-digit" } : {}),
    hourCycle: "h23",
    timeZoneName: "short",
  });
  return {
    local: formatter.format(timeMs),
    utcTooltip: `UTC: ${utcClockFormatter.format(timeMs)}`,
  };
}

export function formatLocalTimeOnly(timeMs: number, withSeconds = false): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    ...(withSeconds ? { second: "2-digit" } : {}),
    hourCycle: "h23",
  }).format(timeMs);
}

export function getBrowserZoneAbbreviation(at = new Date()): string {
  const parts = new Intl.DateTimeFormat(undefined, { timeZoneName: "short" }).formatToParts(at);
  return parts.find((p) => p.type === "timeZoneName")?.value ?? "local time";
}

export function formatPassDayWord(timeMs: number, nowMs: number): string {
  const d = new Date(timeMs);
  const now = new Date(nowMs);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOfTarget - startOfToday) / 86_400_000);
  if (diffDays === 0) {
    return d.getHours() >= 17 || d.getHours() < 5 ? "Tonight" : "Today";
  }
  if (diffDays === 1) return "Tomorrow";
  return new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(d);
}

export function formatDurationSeconds(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins <= 0) return `${secs} s`;
  return secs === 0 ? `${mins} min` : `${mins} min ${secs} s`;
}

export function formatPassCountdown(startMs: number, endMs: number, nowMs: number): string {
  if (nowMs >= startMs && nowMs <= endMs) {
    return "Pass visible right now";
  }
  const diff = Math.max(0, startMs - nowMs);
  const totalMinutes = Math.round(diff / 60_000);
  if (totalMinutes < 1) return "Next pass in under 1 min";
  if (totalMinutes < 60) return `Next pass in ${totalMinutes} min`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `Next pass in ${hours} h ${mins} min` : `Next pass in ${hours} h`;
}
