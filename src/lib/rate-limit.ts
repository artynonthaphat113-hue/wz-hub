const hits = new Map<string, number[]>();

// In-memory rate limit (per server instance) — จำกัด request ต่อ key ในช่วง windowMs
export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);

  if (arr.length >= limit) {
    hits.set(key, arr);
    return false;
  }

  arr.push(now);
  hits.set(key, arr);

  // กัน map โตไม่หยุด
  if (hits.size > 10000) {
    for (const [k, v] of hits) {
      const fresh = v.filter((t) => now - t < windowMs);
      if (fresh.length === 0) hits.delete(k);
      else hits.set(k, fresh);
    }
  }

  return true;
}

export function clientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}
