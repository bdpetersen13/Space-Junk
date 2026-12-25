import type { ScaleLevel } from "./kp-bands";
import { parseSwpcTime } from "./time";

export const scaleKeys = ["R", "S", "G"] as const;
export type ScaleKey = typeof scaleKeys[number];
export type ScaleDay = {
  at: number;
  levels: Record<ScaleKey, ScaleLevel | null>;
  texts?: Record<ScaleKey, string | null>;
  probabilities: {
    radioMinor: number | null;
    radioMajor: number | null;
    radiation: number | null;
  };
};

function object(value: unknown) {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function probability(value: unknown) {
  if (value === null) return null;
  if (typeof value !== "string" || !/^\d{1,3}$/.test(value) || Number(value) > 100) return undefined;
  return Number(value);
}

function parseDay(raw: unknown, forecast: boolean): ScaleDay | null {
  const day = object(raw);
  if (!day || typeof day.DateStamp !== "string" || typeof day.TimeStamp !== "string") return null;
  const at = parseSwpcTime(`${day.DateStamp}T${day.TimeStamp}`);
  if (at === null) return null;
  const levels: ScaleDay["levels"] = { R: null, S: null, G: null };
  const texts: Record<ScaleKey, string | null> = { R: null, S: null, G: null };
  for (const key of scaleKeys) {
    const entry = object(day[key]);
    const level = entry?.Scale;
    const rawText = entry?.Text;
    texts[key] = typeof rawText === "string" && rawText.trim() ? rawText.trim() : null;
    if (level === null && forecast) continue;
    if (typeof level !== "string" || !/^[0-5]$/.test(level)) return null;
    levels[key] = Number(level) as ScaleLevel;
  }
  const radioMinor = probability(object(day.R)?.MinorProb);
  const radioMajor = probability(object(day.R)?.MajorProb);
  const radiation = probability(object(day.S)?.Prob);
  if (radioMinor === undefined || radioMajor === undefined || radiation === undefined) return null;
  return { at, levels, texts, probabilities: { radioMinor, radioMajor, radiation } };
}

export function parseScales(raw: unknown) {
  const product = object(raw);
  if (!product) return null;
  const previous = parseDay(product["-1"], false);
  const current = parseDay(product["0"], false);
  const first = parseDay(product["1"], true);
  const second = parseDay(product["2"], true);
  const third = parseDay(product["3"], true);
  return previous && current && first && second && third
    ? { previous, current, forecast: [first, second, third] }
    : null;
}
