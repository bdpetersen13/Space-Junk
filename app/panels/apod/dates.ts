export const firstApodDate = "1995-06-16";

export function isApodDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function selectedApodDate(value: string | string[] | undefined, today: string) {
  if (!isApodDate(value)) return undefined;
  if (value < firstApodDate) return firstApodDate;
  return value > today ? today : value;
}

export function adjacentApodDate(date: string, direction: -1 | 1) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + direction);
  return value.toISOString().slice(0, 10);
}
