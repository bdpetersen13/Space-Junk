import {
  Body,
  Equator,
  Horizon,
  Illumination,
  MoonPhase,
  NextLocalSolarEclipse,
  NextLunarEclipse,
  NextMoonQuarter,
  Observer,
  SearchLocalSolarEclipse,
  SearchLunarEclipse,
  SearchMoonQuarter,
} from "astronomy-engine";
import {
  IMO_2027_VALID_FOR,
  meteorShowers2027,
  type MeteorShowerEntry,
} from "@/app/panels/sky-calendar/meteor-showers";
import type { SkyLocation } from "./location";

export type SkyCalendarEvent =
  | {
      id: string;
      kind: "moon";
      timeMs: number;
      title: "New Moon" | "First Quarter" | "Full Moon" | "Third Quarter";
      phaseAngleDeg: number;
      note: string;
    }
  | {
      id: string;
      kind: "meteor";
      timeMs: number;
      title: string;
      code: string;
      note: string;
      moonPercent: number;
    }
  | {
      id: string;
      kind: "eclipse";
      eclipseBody: "lunar" | "solar";
      timeMs: number;
      title: string;
      note: string;
    };

export type SkyCalendarResult = {
  events: SkyCalendarEvent[];
  showerCalendarNeedsUpdateForYear: number | null;
};

const QUARTER_NAMES = ["New Moon", "First Quarter", "Full Moon", "Third Quarter"] as const;
const QUARTER_ANGLES = [0, 90, 180, 270] as const;

export function formatZhrPhrase(zhr: MeteorShowerEntry["zhr"]): string {
  if (zhr === "Var") {
    return "variable rate under ideal conditions";
  }
  return `up to about ${zhr} per hour under ideal conditions`;
}

function moonInterferencePhrase(percent: number): string {
  if (percent < 25) return `Moon ~${percent}% lit (dark skies)`;
  if (percent < 65) return `Moon ~${percent}% lit (moderate moonlight)`;
  return `Moon ~${percent}% lit (bright moonlight)`;
}

export function computeSkyCalendar(
  startDate: Date,
  location: SkyLocation | null,
  windowDays = 60,
  showers: readonly MeteorShowerEntry[] = meteorShowers2027,
  validForYear: number = IMO_2027_VALID_FOR,
): SkyCalendarResult {
  const startMs = startDate.getTime();
  const endMs = startMs + windowDays * 86_400_000;
  const startUtcYear = startDate.getUTCFullYear();
  const endUtcYear = new Date(endMs).getUTCFullYear();

  const events: SkyCalendarEvent[] = [];

  // 1. Moon quarters (location-free)
  let mq = SearchMoonQuarter(startDate);
  while (mq.time.date.getTime() <= endMs) {
    const tMs = mq.time.date.getTime();
    const title = QUARTER_NAMES[mq.quarter] ?? "New Moon";
    const angle = QUARTER_ANGLES[mq.quarter] ?? MoonPhase(mq.time);
    events.push({
      id: `moon-${mq.quarter}-${tMs}`,
      kind: "moon",
      timeMs: tMs,
      title,
      phaseAngleDeg: angle,
      note:
        mq.quarter === 0
          ? "Darkest night of the lunar month for faint skywatching."
          : mq.quarter === 2
            ? "Bright moonlight all night."
            : mq.quarter === 1
              ? "Evening Moon sets around midnight."
              : "Morning Moon rises around midnight.",
    });
    mq = NextMoonQuarter(mq);
  }

  // 2. Meteor showers (location-free, gated by validFor)
  let showerCalendarNeedsUpdateForYear: number | null = null;
  if (startUtcYear > validForYear) {
    showerCalendarNeedsUpdateForYear = startUtcYear;
  } else if (endUtcYear > validForYear) {
    showerCalendarNeedsUpdateForYear = endUtcYear;
  } else if (endUtcYear < validForYear) {
    showerCalendarNeedsUpdateForYear = endUtcYear;
  }

  if (startUtcYear <= validForYear && endUtcYear >= validForYear) {
    for (const shower of showers) {
      if (shower.validFor !== validForYear) continue;
      const peakMs = Date.parse(`${shower.peakDate}T03:00:00Z`);
      if (!Number.isFinite(peakMs) || peakMs < startMs - 43_200_000 || peakMs > endMs) continue;
      const illum = Illumination(Body.Moon, new Date(peakMs));
      const moonPercent = Math.round(Math.max(0, Math.min(1, illum.phase_fraction)) * 100);
      const peakTiming = shower.peakNoteUtc ? ` (${shower.peakNoteUtc})` : "";
      events.push({
        id: `meteor-${shower.code}-${shower.peakDate}`,
        kind: "meteor",
        timeMs: peakMs,
        title: `${shower.name} peak${peakTiming}`,
        code: shower.code,
        moonPercent,
        note: `${formatZhrPhrase(shower.zhr)} · ${moonInterferencePhrase(moonPercent)} · best viewed after midnight away from city lights.`,
      });
    }
  }

  // 3. Eclipses visible from the visitor's location (only when location is set)
  if (location) {
    const observer = new Observer(location.lat, location.lon, 0);

    let lunar = SearchLunarEclipse(startDate);
    while (lunar.peak.date.getTime() <= endMs) {
      const peakDate = lunar.peak.date;
      const eq = Equator(Body.Moon, peakDate, observer, true, true);
      const hor = Horizon(peakDate, observer, eq.ra, eq.dec, "normal");
      if (hor.altitude > 0) {
        const kindWord =
          lunar.kind === "total"
            ? "Total lunar eclipse"
            : lunar.kind === "partial"
              ? "Partial lunar eclipse"
              : "Penumbral lunar eclipse";
        const obsNote =
          lunar.kind === "partial"
            ? `, max ${Math.round(lunar.obscuration * 100)}% umbral coverage`
            : "";
        events.push({
          id: `lunar-eclipse-${peakDate.getTime()}`,
          kind: "eclipse",
          eclipseBody: "lunar",
          timeMs: peakDate.getTime(),
          title: `${kindWord} visible from your location`,
          note: `Moon ${Math.round(hor.altitude)}° high at peak${obsNote}.`,
        });
      }
      lunar = NextLunarEclipse(lunar.peak);
    }

    let solar = SearchLocalSolarEclipse(startDate, observer);
    while (solar.peak.time.date.getTime() <= endMs) {
      const peakDate = solar.peak.time.date;
      if (solar.peak.altitude > 0 && solar.obscuration > 0) {
        const kindWord =
          solar.kind === "total"
            ? "Total solar eclipse"
            : solar.kind === "annular"
              ? "Annular solar eclipse"
              : "Partial solar eclipse";
        events.push({
          id: `solar-eclipse-${peakDate.getTime()}`,
          kind: "eclipse",
          eclipseBody: "solar",
          timeMs: peakDate.getTime(),
          title: `${kindWord} visible from your location`,
          note: `Max ${Math.round(solar.obscuration * 100)}% Sun obscured, ${Math.round(solar.peak.altitude)}° high at peak.`,
        });
      }
      solar = NextLocalSolarEclipse(solar.peak.time, observer);
    }
  }

  events.sort((a, b) => a.timeMs - b.timeMs);

  return {
    events,
    showerCalendarNeedsUpdateForYear,
  };
}
