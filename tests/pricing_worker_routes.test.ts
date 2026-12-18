import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import worker from '../worker';
import { resetPiPriceCacheForTests, setPiPriceCacheForTests } from '../server/pricing/coingecko';
import { resetFxCacheForTests, setFxCacheForTests } from '../server/pricing/frankfurter';
import {
  resetCurrencyCatalogCacheForTests,
  setCurrencyCatalogCacheForTests,
} from '../server/pricing/currencyCatalog';
import type { D1DatabaseLike } from '../server/idempotencyStore';

const PI_USD = 0.052907;
const SECRET = 'worker-price-lock-secret-0123456789';

const ctx = { waitUntil: () => {}, passThroughOnException: () => {} } as any;

function makeEnv(db?: D1DatabaseLike) {
  return { PRICE_LOCK_HMAC_SECRET: SECRET, DB: db } as any;
}

/** Stub D1: emula le sole query usate da D1PriceLockStore. */
function createFakeD1(): D1DatabaseLike & { rows: Map<string, { status: string; payload: string }> } {
  const rows = new Map<string, { status: string; payload: string }>();
  const db = {
    rows,
    prepare(query: string) {
      const normalized = query.replace(/\s+/g, ' ').trim();
      return {
        bind(...values: unknown[]) {
          return {
            async run() {
              if (normalized.startsWith('CREATE TABLE')) return { success: true, meta: { changes: 0 } };
              if (normalized.startsWith('INSERT INTO price_locks')) {
                const [id, status, payload] = values as string[];
                rows.set(id, { status, payload });
                return { success: true, meta: { changes: 1 } };
              }
              if (normalized.startsWith('UPDATE price_locks')) {
                const [, , payload, id] = values as string[];
                const row = rows.get(id);
                if (!row || row.status !== 'PRICE_LOCKED') return { success: true, meta: { changes: 0 } };
                rows.set(id, { status: 'CONSUMED', payload });
                return { success: true, meta: { changes: 1 } };
              }
              return { success: true, meta: { changes: 0 } };
            },
            async first<T = Record<string, unknown>>() {
              if (normalized.startsWith('SELECT payload FROM price_locks')) {
                const row = rows.get(values[0] as string);
                return (row ? { payload: row.payload } : null) as T | null;
              }
              return null;
            },
          };
        },
      };
    },
  };
  return db as unknown as D1DatabaseLike & { rows: Map<string, { status: string; payload: string }> };
}

function postLock(body: unknown, env: any) {
  return worker.fetch(
    new Request('https://example.com/api/pricing/lock', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
    env,
    ctx
  );
}

describe('Rotte prezzi sul Cloudflare Worker', () => {
  beforeEach(() => {
    resetPiPriceCacheForTests();
    resetFxCacheForTests();
    setPiPriceCacheForTests(PI_USD, 0.0495, 0);
    setFxCacheForTests({ EUR: { rate: 0.92, date: '2026-12-19' } });
  });

  afterEach(() => {
    resetPiPriceCacheForTests();
    resetFxCacheForTests();
  });

  it('espone il catalogo dei 249 Paesi', async () => {
    const res = await worker.fetch(new Request('https://example.com/api/pricing/countries'), makeEnv(), ctx);
    expect(res.status).toBe(200);
    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(body.count).toBe(249);
    expect(body.B).toBe(10);
    expect(body.durations.map((d: any) => d.days)).toEqual([1, 7, 14, 30]);
    expect(body.countries.some((c: any) => c.alpha2 === 'IT')).toBe(true);
    expect(body.countries.some((c: any) => c.alpha2 === 'XK')).toBe(false);
  });

  it('espone il catalogo valute separato per tipo, senza TON', async () => {
    setCurrencyCatalogCacheForTests({
      source: 'frankfurter-v2',
      fetchedAt: new Date().toISOString(),
      counts: { currency: 2, crypto: 1, metal: 1 },
      excluded: ['TON'],
      currencies: {
        currency: [
          { code: 'EUR', name: 'Euro', symbol: '€', type: 'currency' },
          { code: 'USD', name: 'US Dollar', symbol: '$', type: 'currency' },
        ],
        crypto: [{ code: 'BTC', name: 'Bitcoin', symbol: '₿', type: 'crypto' }],
        metal: [{ code: 'XAU', name: 'Gold', symbol: 'XAU', type: 'metal' }],
      },
    });
    const res = await worker.fetch(new Request('https://example.com/api/pricing/currencies'), makeEnv(), ctx);
    expect(res.status).toBe(200);
    const body: any = await res.json();
    expect(body.counts.currency).toBe(2);
    expect(body.currencies.crypto.map((c: any) => c.code)).toEqual(['BTC']);
    expect(body.excluded).toEqual(['TON']);
    resetCurrencyCatalogCacheForTests();
  });

  it('rifiuta di emettere blocchi senza D1: fail-closed', async () => {
    const res = await postLock({ countryCode: 'IT', durationDays: 7 }, makeEnv(undefined));
    expect(res.status).toBe(503);
    const body: any = await res.json();
    expect(body.code).toBe('store-unavailable');
  });

  it('emette il blocco, lo rilegge e lo persiste su D1', async () => {
    const db = createFakeD1();
    const env = makeEnv(db);

    const created = await postLock({ countryCode: 'IT', durationDays: 7 }, env);
    expect(created.status).toBe(201);
    const createdBody: any = await created.json();
    expect(createdBody.lock.amountPi).toBe(94.51);
    expect(createdBody.lock.countryCode).toBe('IT');
    expect(createdBody.lock.signature).toMatch(/^[a-f0-9]{64}$/);
    expect(db.rows.size).toBe(1);

    const read = await worker.fetch(
      new Request(`https://example.com/api/pricing/lock/${createdBody.lock.id}`),
      env,
      ctx
    );
    expect(read.status).toBe(200);
    const readBody: any = await read.json();
    expect(readBody.lock.id).toBe(createdBody.lock.id);
    expect(readBody.lock.amountPi).toBe(94.51);
  });

  it('rifiuta Paese e durata non validi con codice esplicito', async () => {
    const env = makeEnv(createFakeD1());
    const badCountry = await postLock({ countryCode: 'XK', durationDays: 7 }, env);
    expect(badCountry.status).toBe(400);
    expect(((await badCountry.json()) as any).code).toBe('invalid-country');

    const badDuration = await postLock({ countryCode: 'IT', durationDays: 5 }, env);
    expect(badDuration.status).toBe(400);
    expect(((await badDuration.json()) as any).code).toBe('invalid-duration');
  });

  it('rifiuta di emettere blocchi senza secret HMAC', async () => {
    const res = await postLock({ countryCode: 'IT', durationDays: 7 }, { DB: createFakeD1() });
    expect(res.status).toBe(503);
    expect(((await res.json()) as any).code).toBe('secret-not-configured');
  });
});
