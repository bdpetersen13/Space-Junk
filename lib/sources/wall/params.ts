import { consoles } from "@/lib/consoles";

export type WallSceneSlug =
  | "overview"
  | "orbit"
  | "earth"
  | "sun"
  | "near-earth"
  | "deep-space"
  | "launches-crew"
  | "sky";

export const WALL_MIN_INTERVAL_SECONDS = 20;
export const WALL_MAX_INTERVAL_SECONDS = 300;
export const WALL_DEFAULT_INTERVAL_SECONDS = 45;
export const WALL_GLOBE_INTERVAL_SECONDS = 60;

// Canonical rotation order from overview/CONTENT.md ("Wall mode").
export const WALL_SCENE_ORDER: readonly WallSceneSlug[] = [
  "overview",
  "orbit",
  "earth",
  "sun",
  "near-earth",
  "deep-space",
  "launches-crew",
  "sky",
] as const;

export function getShippedWallSceneSlugs(
  registry: ReadonlyArray<{ slug: string; shipped: boolean }> = consoles,
): WallSceneSlug[] {
  const shippedSet = new Set(
    registry.filter((entry) => entry.shipped).map((entry) => entry.slug),
  );
  return WALL_SCENE_ORDER.filter(
    (slug) => slug === "overview" || shippedSet.has(slug),
  );
}

export function defaultDurationForWallScene(slug: WallSceneSlug): number {
  return slug === "orbit" || slug === "earth"
    ? WALL_GLOBE_INTERVAL_SECONDS
    : WALL_DEFAULT_INTERVAL_SECONDS;
}

function firstParam(value: string | string[] | undefined | null): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return typeof value === "string" ? value : null;
}

export function parseWallIntervalParam(
  raw: string | string[] | undefined | null,
): number | null {
  const text = firstParam(raw)?.trim();
  if (!text) return null;
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(text)) return null;
  const parsed = Number(text);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return Math.min(
    WALL_MAX_INTERVAL_SECONDS,
    Math.max(WALL_MIN_INTERVAL_SECONDS, Math.round(parsed)),
  );
}

export function parseWallScenesParam(
  raw: string | string[] | undefined | null,
  availableSlugs: readonly WallSceneSlug[] = getShippedWallSceneSlugs(),
): WallSceneSlug[] {
  const text = firstParam(raw)?.trim();
  if (!text) return [...availableSlugs];

  const allowed = new Set<string>(availableSlugs);
  const tokens = text
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);

  if (tokens.length === 0) return [...availableSlugs];
  // If any token is unrecognized, or none match, fall back cleanly when empty;
  // if all tokens are invalid, return defaults.
  const selected: WallSceneSlug[] = [];
  for (const token of tokens) {
    if (!allowed.has(token)) continue;
    const slug = token as WallSceneSlug;
    if (!selected.includes(slug)) {
      selected.push(slug);
    }
  }

  return selected.length > 0 ? selected : [...availableSlugs];
}

export function resolveWallConfig(
  params: {
    interval?: string | string[] | undefined;
    scenes?: string | string[] | undefined;
  },
  availableSlugs: readonly WallSceneSlug[] = getShippedWallSceneSlugs(),
): {
  scenes: Array<{ slug: WallSceneSlug; durationSeconds: number }>;
  intervalOverrideSeconds: number | null;
} {
  const intervalOverrideSeconds = parseWallIntervalParam(params.interval);
  const slugs = parseWallScenesParam(params.scenes, availableSlugs);
  return {
    intervalOverrideSeconds,
    scenes: slugs.map((slug) => ({
      slug,
      durationSeconds: intervalOverrideSeconds ?? defaultDurationForWallScene(slug),
    })),
  };
}
