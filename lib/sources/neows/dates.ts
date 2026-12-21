export type DateBand = { start: string; end: string };

export function getNeoDateBand(start: string): DateBand {
  const end = new Date(`${start}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 6);
  return { start, end: end.toISOString().slice(0, 10) };
}
