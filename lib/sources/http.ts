export function parseRetryAfter(value: string | null, receivedAt: number) {
  const header = value?.trim();
  if (!header) return;
  if (/^\d+$/.test(header)) {
    const time = receivedAt + Number(header) * 1_000;
    if (time <= 8.64e15) return time;
    return;
  }

  const date = new Date(header);
  if (date.toUTCString() === header && date.getTime() >= receivedAt) return date.getTime();
}

export function jsonByteLength(value: unknown) {
  return Buffer.byteLength(JSON.stringify(value));
}

// Next stores the serialized result as a string inside its cache entry.
export function fitsCacheEntry(value: unknown, maxPayloadBytes: number) {
  const payload = JSON.stringify(value);
  return Buffer.byteLength(payload) <= maxPayloadBytes &&
    Buffer.byteLength(JSON.stringify(payload)) < 2 * 1024 * 1024 - 1024;
}
