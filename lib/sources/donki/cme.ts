import { asRecord, dateTime, eventLink, nonempty } from "./event-fields";

export const cmeTypes = {
  S: "Under 500 km/s",
  C: "Common",
  O: "Occasional",
  R: "Rare",
  ER: "Extremely rare",
} as const;

type CmeType = keyof typeof cmeTypes;
type CmeAnalysis = { speed: number | null; halfAngle: number | null; type: CmeType | null };

export type Cme = {
  id: string;
  startedAt: number;
  location: string | null;
  note: string | null;
  link: string | null;
  analysis: CmeAnalysis | null;
};

function chooseAnalysis(entries: unknown[]) {
  let selected: Record<string, unknown> | null = null;
  let submittedAt = -Infinity;
  for (const entry of entries) {
    const row = asRecord(entry);
    if (!row) return null;
    const currentTime = dateTime(row.submissionTime) ?? -Infinity;
    const preferred = row.isMostAccurate === true;
    const selectedPreferred = selected?.isMostAccurate === true;
    if (!selected || (preferred && !selectedPreferred) || (preferred === selectedPreferred && currentTime > submittedAt)) {
      selected = row;
      submittedAt = currentTime;
    }
  }
  return selected;
}

function nonnegative(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

export function parseCmes(raw: unknown): Cme[] | null {
  if (!Array.isArray(raw)) return null;
  const events = new Map<string, Cme>();
  for (const entry of raw as unknown[]) {
    const row = asRecord(entry);
    if (!row) return null;
    const id = nonempty(row.activityID);
    const startedAt = dateTime(row.startTime);
    const analyses = row.cmeAnalyses ?? [];
    if (!id || startedAt === null || !Array.isArray(analyses)) return null;
    const selected = chooseAnalysis(analyses);
    if (analyses.length && !selected) return null;
    const type = selected?.type;
    events.set(id, {
      id, startedAt,
      location: nonempty(row.sourceLocation),
      note: (nonempty(row.note) ?? nonempty(selected?.note))?.replace(/\s+/g, " ").slice(0, 240) ?? null,
      link: eventLink(row.link) ?? eventLink(selected?.link),
      analysis: selected ? {
        speed: nonnegative(selected.speed),
        halfAngle: nonnegative(selected.halfAngle),
        type: typeof type === "string" && Object.hasOwn(cmeTypes, type) ? type as CmeType : null,
      } : null,
    });
  }
  return [...events.values()].sort((left, right) => right.startedAt - left.startedAt);
}
