import {
  Body,
  Equator,
  Horizon,
  Illumination,
  MoonPhase,
  Observer,
  SearchAltitude,
  SearchRiseSet,
} from "astronomy-engine";
import { compassFromAzimuth, type CompassDirection } from "./overhead";

export type MoonPhaseSummary = {
  angleDeg: number;
  name:
    | "New Moon"
    | "Waxing crescent"
    | "First quarter"
    | "Waxing gibbous"
    | "Full Moon"
    | "Waning gibbous"
    | "Third quarter"
    | "Waning crescent";
  illuminatedFraction: number;
  illuminatedPercent: number;
};

export type PlanetBrightness = "very bright" | "bright" | "visible";

export type VisiblePlanet = {
  name: "Mercury" | "Venus" | "Mars" | "Jupiter" | "Saturn";
  altitudeDeg: number;
  azimuthDeg: number;
  compass: CompassDirection;
  magnitude: number;
  brightness: PlanetBrightness;
};

export type SunDayState = "normal" | "polar-night" | "polar-day";

export type TonightSummary = {
  windowStartMs: number;
  windowEndMs: number;
  isDaytimeNow: boolean;
  sunAltitudeNowDeg: number;
  sunState: SunDayState;
  sunsetMs: number | null;
  sunriseMs: number | null;
  civilDuskMs: number | null;
  civilDawnMs: number | null;
  nauticalDuskMs: number | null;
  nauticalDawnMs: number | null;
  astronomicalDuskMs: number | null;
  astronomicalDawnMs: number | null;
  moon: MoonPhaseSummary;
  moonriseMs: number | null;
  moonsetMs: number | null;
  planetEvaluationMs: number | null;
  planets: VisiblePlanet[];
};

const PLANET_BODIES: readonly {
  name: VisiblePlanet["name"];
  body: Body;
}[] = [
  { name: "Mercury", body: Body.Mercury },
  { name: "Venus", body: Body.Venus },
  { name: "Mars", body: Body.Mars },
  { name: "Jupiter", body: Body.Jupiter },
  { name: "Saturn", body: Body.Saturn },
];

export function moonPhaseNameFromAngle(angleDeg: number): MoonPhaseSummary["name"] {
  const a = ((angleDeg % 360) + 360) % 360;
  if (a < 6.5 || a >= 353.5) return "New Moon";
  if (a < 83.5) return "Waxing crescent";
  if (a < 96.5) return "First quarter";
  if (a < 173.5) return "Waxing gibbous";
  if (a < 186.5) return "Full Moon";
  if (a < 263.5) return "Waning gibbous";
  if (a < 276.5) return "Third quarter";
  return "Waning crescent";
}

export function getMoonPhaseSummary(date: Date): MoonPhaseSummary {
  const angleDeg = MoonPhase(date);
  const illum = Illumination(Body.Moon, date);
  const illuminatedFraction = Math.max(0, Math.min(1, illum.phase_fraction));
  return {
    angleDeg,
    name: moonPhaseNameFromAngle(angleDeg),
    illuminatedFraction,
    illuminatedPercent: Math.round(illuminatedFraction * 100),
  };
}

/**
 * Generates an SVG path for the lit portion of the Moon on a disc centered at (cx, cy) with radius r.
 * Derived directly from the lunar ecliptic phase angle (0° new, 90° first quarter, 180° full, 270° third quarter).
 */
export function buildMoonPhaseLitPath(
  phaseAngleDeg: number,
  cx = 8,
  cy = 8,
  r = 6,
): string | null {
  const a = ((phaseAngleDeg % 360) + 360) % 360;
  const rad = (a * Math.PI) / 180;
  const fraction = (1 - Math.cos(rad)) / 2;
  if (fraction < 0.015) return null;
  if (fraction > 0.985) {
    return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx} ${cy + r} A ${r} ${r} 0 1 1 ${cx} ${cy - r} Z`;
  }

  const waxing = a < 180;
  const cosPhase = Math.cos(rad);
  const rx = Math.max(0.01, Math.abs(cosPhase) * r);
  const topY = cy - r;
  const botY = cy + r;

  // Outer limb from top to bottom: clockwise (sweep=1) on right when waxing, counter-clockwise (sweep=0) on left when waning.
  const outerSweep = waxing ? 1 : 0;
  // Terminator from bottom back to top:
  // Waxing crescent (cosPhase > 0): curves right -> counter-clockwise from bottom to top (sweep=0)
  // Waxing gibbous (cosPhase < 0): curves left -> clockwise from bottom to top (sweep=1)
  // Waning gibbous (cosPhase < 0): curves right -> counter-clockwise from bottom to top (sweep=0)
  // Waning crescent (cosPhase > 0): curves left -> clockwise from bottom to top (sweep=1)
  const terminatorSweep = waxing ? (cosPhase > 0 ? 0 : 1) : cosPhase < 0 ? 0 : 1;

  return `M ${cx} ${topY.toFixed(2)} A ${r} ${r} 0 0 ${outerSweep} ${cx} ${botY.toFixed(2)} A ${rx.toFixed(2)} ${r} 0 0 ${terminatorSweep} ${cx} ${topY.toFixed(2)} Z`;
}

export function planetBrightnessWord(mag: number): PlanetBrightness {
  if (mag < -2) return "very bright";
  if (mag < 0) return "bright";
  return "visible";
}

export type BodySkyPosition = {
  name: string;
  altitudeDeg: number;
  azimuthDeg: number;
  compass: CompassDirection;
  magnitude: number;
};

export function getSkyBodiesAboveHorizon(
  lat: number,
  lon: number,
  at: Date,
): {
  planets: VisiblePlanet[];
  moon: { altitudeDeg: number; azimuthDeg: number; compass: CompassDirection; phase: MoonPhaseSummary } | null;
} {
  const observer = new Observer(lat, lon, 0);
  const planets: VisiblePlanet[] = [];
  for (const { name, body } of PLANET_BODIES) {
    const eq = Equator(body, at, observer, true, true);
    const hor = Horizon(at, observer, eq.ra, eq.dec, "normal");
    const illum = Illumination(body, at);
    if (hor.altitude > 0 && illum.mag <= 3) {
      planets.push({
        name,
        altitudeDeg: hor.altitude,
        azimuthDeg: hor.azimuth,
        compass: compassFromAzimuth(hor.azimuth),
        magnitude: illum.mag,
        brightness: planetBrightnessWord(illum.mag),
      });
    }
  }

  const moonEq = Equator(Body.Moon, at, observer, true, true);
  const moonHor = Horizon(at, observer, moonEq.ra, moonEq.dec, "normal");
  const moon =
    moonHor.altitude > 0
      ? {
          altitudeDeg: moonHor.altitude,
          azimuthDeg: moonHor.azimuth,
          compass: compassFromAzimuth(moonHor.azimuth),
          phase: getMoonPhaseSummary(at),
        }
      : null;

  return { planets, moon };
}

/**
 * Mean solar noon at the observer's longitude that starts the current night's
 * window. The viewer's clock can't be used: for a distant location, a window
 * starting at the browser's noon can begin after dusk there.
 */
export function computeSolarNoonStart(lon: number, now: Date): Date {
  const offsetMs = (lon / 15) * 3_600_000;
  const solar = new Date(now.getTime() + offsetMs);
  const dayOffset = solar.getUTCHours() < 6 ? -1 : 0;
  return new Date(
    Date.UTC(solar.getUTCFullYear(), solar.getUTCMonth(), solar.getUTCDate() + dayOffset, 12) - offsetMs,
  );
}

export function computeTonight(
  lat: number,
  lon: number,
  now: Date,
  explicitWindowStart?: Date,
): TonightSummary {
  const observer = new Observer(lat, lon, 0);
  const windowStart = explicitWindowStart ?? computeSolarNoonStart(lon, now);
  const windowStartMs = windowStart.getTime();
  const windowEndMs = windowStartMs + 86_400_000;

  const sunEqNow = Equator(Body.Sun, now, observer, true, true);
  const sunHorNow = Horizon(now, observer, sunEqNow.ra, sunEqNow.dec, "normal");
  const sunAltitudeNowDeg = sunHorNow.altitude;
  const isDaytimeNow = sunAltitudeNowDeg > -0.833;

  const sunset = SearchRiseSet(Body.Sun, observer, -1, windowStart, 1);
  const sunrise = SearchRiseSet(Body.Sun, observer, +1, windowStart, 1);

  let sunState: SunDayState = "normal";
  if (!sunrise && !sunset) {
    const midWindow = new Date(windowStartMs + 43_200_000);
    const eqMid = Equator(Body.Sun, midWindow, observer, true, true);
    const horMid = Horizon(midWindow, observer, eqMid.ra, eqMid.dec, "normal");
    sunState = horMid.altitude >= 0 ? "polar-day" : "polar-night";
  } else if (!sunrise) {
    sunState = "polar-night";
  } else if (!sunset) {
    sunState = "polar-day";
  }

  const civilDusk = SearchAltitude(Body.Sun, observer, -1, windowStart, 1, -6);
  const civilDawn = SearchAltitude(Body.Sun, observer, +1, windowStart, 1, -6);
  const nauticalDusk = SearchAltitude(Body.Sun, observer, -1, windowStart, 1, -12);
  const nauticalDawn = SearchAltitude(Body.Sun, observer, +1, windowStart, 1, -12);
  const astronomicalDusk = SearchAltitude(Body.Sun, observer, -1, windowStart, 1, -18);
  const astronomicalDawn = SearchAltitude(Body.Sun, observer, +1, windowStart, 1, -18);

  const moonrise = SearchRiseSet(Body.Moon, observer, +1, windowStart, 1);
  const moonset = SearchRiseSet(Body.Moon, observer, -1, windowStart, 1);
  const moon = getMoonPhaseSummary(now);

  let planetEvaluationMs: number | null = null;
  if (civilDusk) {
    planetEvaluationMs = civilDusk.date.getTime() + 3_600_000;
  } else if (sunState === "polar-night" && sunAltitudeNowDeg < -6) {
    planetEvaluationMs = now.getTime();
  }

  const planets: VisiblePlanet[] = [];
  if (planetEvaluationMs !== null) {
    const evalDate = new Date(planetEvaluationMs);
    for (const { name, body } of PLANET_BODIES) {
      const eq = Equator(body, evalDate, observer, true, true);
      const hor = Horizon(evalDate, observer, eq.ra, eq.dec, "normal");
      const illum = Illumination(body, evalDate);
      if (hor.altitude >= 10 && illum.mag <= 3) {
        planets.push({
          name,
          altitudeDeg: hor.altitude,
          azimuthDeg: hor.azimuth,
          compass: compassFromAzimuth(hor.azimuth),
          magnitude: illum.mag,
          brightness: planetBrightnessWord(illum.mag),
        });
      }
    }
    planets.sort((a, b) => b.altitudeDeg - a.altitudeDeg);
  }

  return {
    windowStartMs,
    windowEndMs,
    isDaytimeNow,
    sunAltitudeNowDeg,
    sunState,
    sunsetMs: sunset ? sunset.date.getTime() : null,
    sunriseMs: sunrise ? sunrise.date.getTime() : null,
    civilDuskMs: civilDusk ? civilDusk.date.getTime() : null,
    civilDawnMs: civilDawn ? civilDawn.date.getTime() : null,
    nauticalDuskMs: nauticalDusk ? nauticalDusk.date.getTime() : null,
    nauticalDawnMs: nauticalDawn ? nauticalDawn.date.getTime() : null,
    astronomicalDuskMs: astronomicalDusk ? astronomicalDusk.date.getTime() : null,
    astronomicalDawnMs: astronomicalDawn ? astronomicalDawn.date.getTime() : null,
    moon,
    moonriseMs: moonrise ? moonrise.date.getTime() : null,
    moonsetMs: moonset ? moonset.date.getTime() : null,
    planetEvaluationMs,
    planets,
  };
}
