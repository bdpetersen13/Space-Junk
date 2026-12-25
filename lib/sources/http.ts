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

export function enforceMinRevalidate(provider: string, revalidate: number, minimum: number, strict: boolean) {
  if (Number.isFinite(revalidate) && revalidate >= minimum) return revalidate;
  if (strict) throw new Error(`${provider} requires a revalidate interval of at least ${minimum} seconds.`);
  return minimum;
}

export function retryAllowedAt(result: { retrievedAt: number; retryAt?: number }, revalidate: number) {
  return result.retryAt ?? result.retrievedAt + revalidate * 1_000;
}

export function canRetry(nextAttemptAt: number | undefined, now: number) {
  return nextAttemptAt === undefined || now >= nextAttemptAt;
}
