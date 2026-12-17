const buckets = new Map<string, { startedAt: number; count: number }>();

function clientIp(request: Request): string {
  const trustedRealIp = request.headers.get('x-real-ip')?.trim();
  if (trustedRealIp) return trustedRealIp;
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',').at(-1)?.trim() || 'unknown';
  return 'unknown';
}

export function isRateLimited(
  request: Request,
  name: string,
  maximum: number,
  windowMs = 60_000,
): boolean {
  const now = Date.now();
  const key = `${name}:${clientIp(request)}`;
  const bucket = buckets.get(key);
  if (!bucket || now - bucket.startedAt >= windowMs) {
    buckets.set(key, { startedAt: now, count: 1 });
    if (buckets.size > 10_000) {
      for (const [bucketKey, value] of buckets) {
        if (now - value.startedAt >= windowMs) buckets.delete(bucketKey);
      }
    }
    return false;
  }
  if (bucket.count >= maximum) return true;
  bucket.count += 1;
  return false;
}

export async function readBodyWithinLimit(
  request: Request,
  maximumBytes: number,
): Promise<Uint8Array | null> {
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  let done = false;
  while (!done) {
    const result = await reader.read();
    if (result.done) {
      done = true;
      continue;
    }
    const value = result.value;
    total += value.byteLength;
    if (total > maximumBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}
