export function parseSwpcTime(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const match = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)(Z)?$/.exec(value);
  if (!match) return null;
  const [, date, clock] = match;
  const timestamp = Date.parse(`${date}T${clock}Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === date
    ? timestamp
    : null;
}
