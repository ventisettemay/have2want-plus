export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfter: number;
}

interface WindowRecord {
  count: number;
  windowStart: number;
}

export class SlidingWindowLimiter {
  private readonly store = new Map<string, WindowRecord>();

  constructor(
    private readonly windowMs: number,
    private readonly max: number,
    private readonly maxEntries = 10_000
  ) {}

  check(key: string, now: number = Date.now()): RateLimitResult {
    this.prune(now);
    const record = this.store.get(key);

    if (!record || now - record.windowStart >= this.windowMs) {
      this.store.set(key, { count: 1, windowStart: now });
      return {
        allowed: true,
        limit: this.max,
        remaining: this.max - 1,
        resetAt: now + this.windowMs,
        retryAfter: 0,
      };
    }

    if (record.count >= this.max) {
      const resetAt = record.windowStart + this.windowMs;
      return {
        allowed: false,
        limit: this.max,
        remaining: 0,
        resetAt,
        retryAfter: Math.max(1, Math.ceil((resetAt - now) / 1000)),
      };
    }

    record.count++;
    return {
      allowed: true,
      limit: this.max,
      remaining: this.max - record.count,
      resetAt: record.windowStart + this.windowMs,
      retryAfter: 0,
    };
  }

  reset(): void {
    this.store.clear();
  }

  private prune(now: number): void {
    if (this.store.size < this.maxEntries) return;
    for (const [key, record] of this.store) {
      if (now - record.windowStart >= this.windowMs) this.store.delete(key);
    }
  }
}

const IP_CHARS = /[^0-9a-fA-F:.]/g;

export function resolveClientIp({
  headers,
  remoteAddress,
  trustProxy,
}: {
  headers: Record<string, string | string[] | undefined>;
  remoteAddress?: string;
  trustProxy: boolean;
}): string {
  const first = (value: string | string[] | undefined): string | undefined => {
    const raw = Array.isArray(value) ? value[0] : value;
    return typeof raw === 'string' ? raw : undefined;
  };

  if (trustProxy) {
    const cf = first(headers['cf-connecting-ip']);
    if (cf) return sanitizeIp(cf);
    const forwarded = first(headers['x-forwarded-for']);
    const client = forwarded?.split(',')[0];
    if (client) return sanitizeIp(client);
  }

  return sanitizeIp(remoteAddress || 'unknown');
}

function sanitizeIp(value: string): string {
  const trimmed = value.trim().slice(0, 64);
  const cleaned = trimmed.replace(IP_CHARS, '');
  return cleaned || 'unknown';
}
