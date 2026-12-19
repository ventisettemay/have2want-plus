import { describe, it, expect } from 'vitest';
import { SlidingWindowLimiter, resolveClientIp } from '../server/apiRateLimit';

describe('SlidingWindowLimiter', () => {
  it('consente fino al limite e poi blocca con retryAfter', () => {
    const limiter = new SlidingWindowLimiter(60_000, 3);
    const start = 1_000_000;

    expect(limiter.check('ip', start).allowed).toBe(true);
    expect(limiter.check('ip', start + 1).allowed).toBe(true);
    const third = limiter.check('ip', start + 2);
    expect(third.allowed).toBe(true);
    expect(third.remaining).toBe(0);

    const blocked = limiter.check('ip', start + 3);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfter).toBeGreaterThan(0);
  });

  it('riapre la finestra dopo windowMs', () => {
    const limiter = new SlidingWindowLimiter(1_000, 1);
    expect(limiter.check('ip', 0).allowed).toBe(true);
    expect(limiter.check('ip', 500).allowed).toBe(false);
    expect(limiter.check('ip', 1_001).allowed).toBe(true);
  });

  it('tiene separate le chiavi', () => {
    const limiter = new SlidingWindowLimiter(60_000, 1);
    expect(limiter.check('a', 0).allowed).toBe(true);
    expect(limiter.check('b', 0).allowed).toBe(true);
    expect(limiter.check('a', 1).allowed).toBe(false);
  });

  it('pulisce le finestre scadute senza perdere quelle attive', () => {
    const limiter = new SlidingWindowLimiter(1_000, 1, 2);
    limiter.check('vecchia', 0);
    limiter.check('nuova', 5_000);
    expect(limiter.check('nuova', 5_001).allowed).toBe(false);
    expect(limiter.check('altra', 5_002).allowed).toBe(true);
  });
});

describe('resolveClientIp', () => {
  it('ignora gli header proxy quando il proxy non e fidato', () => {
    expect(
      resolveClientIp({
        headers: { 'cf-connecting-ip': '1.2.3.4', 'x-forwarded-for': '5.6.7.8' },
        remoteAddress: '10.0.0.1',
        trustProxy: false,
      })
    ).toBe('10.0.0.1');
  });

  it('usa CF-Connecting-IP quando il proxy e fidato', () => {
    expect(
      resolveClientIp({
        headers: { 'cf-connecting-ip': '1.2.3.4', 'x-forwarded-for': '5.6.7.8' },
        remoteAddress: '10.0.0.1',
        trustProxy: true,
      })
    ).toBe('1.2.3.4');
  });

  it('prende il primo valore di X-Forwarded-For', () => {
    expect(
      resolveClientIp({
        headers: { 'x-forwarded-for': '5.6.7.8, 10.0.0.2' },
        remoteAddress: '10.0.0.1',
        trustProxy: true,
      })
    ).toBe('5.6.7.8');
  });

  it('ripulisce i caratteri non validi e ricade su unknown', () => {
    expect(
      resolveClientIp({
        headers: { 'x-forwarded-for': '1.2.3.4<script>' },
        trustProxy: true,
      })
    ).toBe('1.2.3.4c');
    expect(resolveClientIp({ headers: {}, trustProxy: true })).toBe('unknown');
  });
});
