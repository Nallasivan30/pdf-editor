const hits = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  maxRequests = 40,
  windowMs = 60_000
): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const windowStart = now - windowMs;
  const recent = (hits.get(key) ?? []).filter((ts) => ts > windowStart);

  if (recent.length >= maxRequests) {
    hits.set(key, recent);
    return { allowed: false, remaining: 0 };
  }

  recent.push(now);
  hits.set(key, recent);
  return { allowed: true, remaining: maxRequests - recent.length };
}
