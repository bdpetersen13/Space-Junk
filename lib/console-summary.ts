import type { consoles } from "./consoles";

export type ConsoleSummary = {
  console: (typeof consoles)[number]["slug"];
  headline: string;
  lines: string[];
  chips?: { label: string; level: 0 | 1 | 2 | 3 | 4 | 5 }[];
  source: string;
  observedAt: number | null;
  retrievedAt: number;
  staleAfterMs: number;
  href: string;
};

export function isConsoleSummaryStale(
  { observedAt, retrievedAt, staleAfterMs }: Pick<ConsoleSummary, "observedAt" | "retrievedAt" | "staleAfterMs">,
  now: number,
) {
  return now - (observedAt ?? retrievedAt) > staleAfterMs;
}
