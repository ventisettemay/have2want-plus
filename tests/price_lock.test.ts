import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { existsSync, unlinkSync } from 'fs';
import {
  InMemoryPriceLockStore,
  PriceLockError,
  consumePriceLock,
  createPriceLock,
  getPriceLock,
  type PriceLockDeps,
  type PriceLockStore,
} from '../server/pricing/priceLock';
import {
  buildSignablePayload,
  signPriceLock,
  verifyPriceLockSignature,
  type PriceLockRecord,
} from '../server/pricing/core';
import { FilePriceLockStore } from '../server/pricing/priceLockNode';
import { D1PriceLockStore } from '../server/pricing/priceLockD1';
import type { D1DatabaseLike } from '../server/idempotencyStore';

const PI_USD = 0.052907;
const SECRET = 'test-price-lock-secret-0123456789';
const FIXED_NOW = Date.parse('2026-12-18T12:00:00.000Z');

function makeDeps(
  store: PriceLockStore = new InMemoryPriceLockStore(),
  overrides: Partial<PriceLockDeps> = {}
): PriceLockDeps {
  return {
    store,
    secret: SECRET,
    now: () => FIXED_NOW,
    getPiPrice: async () => ({
      usd: PI_USD,
      eur: 0.0495,
      fetchedAt: new Date(FIXED_NOW).toISOString(),
      source: 'coingecko:pi-network',
      isStale: false,
    }),
    getFx: async (currency: string) =>
      currency === 'EUR'
        ? {
            ok: true as const,
            currency,
            rate: 0.92,
            rateDate: '2026-12-19',
            source: 'frankfurter-v2:BCE',
            isStale: false,
          }
        : { ok: false as const, currency, reason: 'currency-not-covered-by-frankfurter-v2' },
    ...overrides,
  };
}

describe('Creazione PRICE_LOCKED', () => {
  it('calcola e firma il prezzo settimanale per l Italia', async () => {
    const deps = makeDeps();
    const lock = await createPriceLock({ countryCode: 'IT', durationDays: 7 }, deps);

    expect(lock.status).toBe('PRICE_LOCKED');
    expect(lock.amountPi).toBe(94.51);
    expect(lock.B).toBe(10);
    expect(lock.I).toBe(1);
    expect(lock.durationFactor).toBe(1);
    expect(lock.launchCoefficient).toBe(0.5);
    expect(lock.piPriceUsd).toBe(PI_USD);
    expect(lock.piPriceSource).toBe('coingecko:pi-network');
    expect(lock.piPriceFetchedAt).toBe(new Date(FIXED_NOW).toISOString());
    expect(lock.id).toMatch(/^pl_[a-f0-9]{32}$/);
    expect(lock.signature).toMatch(/^[a-f0-9]{64}$/);
    expect(lock.createdAt).toBe(new Date(FIXED_NOW).toISOString());
    expect(lock.expiresAt).toBe(new Date(FIXED_NOW + 15 * 60 * 1000).toISOString());
    expect(await verifyPriceLockSignature(lock, SECRET)).toBe(true);
  });

  it('applica I e fattore durata dichiarati', async () => {
    const deps = makeDeps();
    const india = await createPriceLock({ countryCode: 'IN', durationDays: 7 }, deps);
    expect(india.amountPi).toBe(47.26);

    const germany = await createPriceLock({ countryCode: 'DE', durationDays: 7 }, deps);
    expect(germany.amountPi).toBe(103.96);

    const italy14 = await createPriceLock({ countryCode: 'IT', durationDays: 14 }, deps);
    expect(italy14.amountPi).toBe(189.02);
    expect(italy14.durationFactor).toBe(2);

    const italy1 = await createPriceLock({ countryCode: 'IT', durationDays: 1 }, deps);
    expect(italy1.amountPi).toBe(18.91);

    const italy30 = await createPriceLock({ countryCode: 'IT', durationDays: 30 }, deps);
    expect(italy30.amountPi).toBe(340.22);
  });

  it('mostra l equivalente locale con cambio e data della quotazione', async () => {
    const deps = makeDeps();
    const lock = await createPriceLock({ countryCode: 'IT', durationDays: 7 }, deps);
    expect(lock.currencyCode).toBe('EUR');
    expect(lock.localEquivalent?.currency).toBe('EUR');
    expect(lock.localEquivalent?.rate).toBe(0.92);
    expect(lock.localEquivalent?.rateDate).toBe('2026-12-19');
    expect(lock.localEquivalent?.source).toBe('frankfurter-v2:BCE');
    expect(lock.localEquivalent?.amount).toBe(4.6);
    expect(lock.currencyFallback).toBe(false);
  });

  it('dichiara il fallback quando la valuta non e coperta', async () => {
    const deps = makeDeps();
    const lock = await createPriceLock({ countryCode: 'JP', durationDays: 7 }, deps);
    expect(lock.localEquivalent).toBeNull();
    expect(lock.currencyFallback).toBe(true);
    expect(lock.amountPi).toBe(99.24);
  });

  it('gestisce il territorio senza valuta (Antartide) senza inventare un cambio', async () => {
    const deps = makeDeps();
    const lock = await createPriceLock({ countryCode: 'AQ', durationDays: 7 }, deps);
    expect(lock.currencyCode).toBeNull();
    expect(lock.localEquivalent).toBeNull();
    expect(lock.currencyFallback).toBe(true);
    expect(lock.amountPi).toBe(94.51);
  });

  it('rifiuta Paesi e durate non validi', async () => {
    const deps = makeDeps();
    await expect(createPriceLock({ countryCode: 'XK', durationDays: 7 }, deps)).rejects.toMatchObject({
      code: 'invalid-country',
    });
    await expect(createPriceLock({ countryCode: 'ZZ', durationDays: 7 }, deps)).rejects.toMatchObject({
      code: 'invalid-country',
    });
    await expect(createPriceLock({ countryCode: 'IT', durationDays: 3 }, deps)).rejects.toMatchObject({
      code: 'invalid-duration',
    });
  });

  it('rifiuta di emettere un blocco senza secret configurato', async () => {
    const deps = makeDeps(undefined, { secret: '' });
    await expect(createPriceLock({ countryCode: 'IT', durationDays: 7 }, deps)).rejects.toMatchObject({
      code: 'secret-not-configured',
      status: 503,
    });
  });

  it('propaga il fail-closed quando il prezzo Pi non e disponibile', async () => {
    const deps = makeDeps(undefined, {
      getPiPrice: async () => {
        throw new Error('CoinGecko HTTP 429');
      },
    });
    await expect(createPriceLock({ countryCode: 'IT', durationDays: 7 }, deps)).rejects.toMatchObject({
      code: 'pi-price-unavailable',
      status: 503,
    });
  });
});

describe('Consumo PRICE_LOCKED', () => {
  it('accetta l importo esatto e consuma il blocco una sola volta', async () => {
    const deps = makeDeps();
    const lock = await createPriceLock({ countryCode: 'IT', durationDays: 7 }, deps);

    const result = await consumePriceLock(lock.id, 94.51, 'pi_payment:pay_1', deps);
    expect(result.amountPi).toBe(94.51);
    expect(result.countryCode).toBe('IT');

    const stored = await getPriceLock(lock.id, deps);
    expect(stored.status).toBe('CONSUMED');
    expect(stored.consumedBy).toBe('pi_payment:pay_1');

    await expect(consumePriceLock(lock.id, 94.51, 'pi_payment:pay_2', deps)).rejects.toMatchObject({
      code: 'lock-already-consumed',
      status: 409,
    });
  });

  it('rifiuta un importo diverso da quello bloccato', async () => {
    const deps = makeDeps();
    const lock = await createPriceLock({ countryCode: 'IT', durationDays: 7 }, deps);

    await expect(consumePriceLock(lock.id, 1, 'pi_payment:pay_1', deps)).rejects.toMatchObject({
      code: 'amount-mismatch',
      status: 409,
    });
    const stored = await getPriceLock(lock.id, deps);
    expect(stored.status).toBe('PRICE_LOCKED');
  });

  it('rifiuta un blocco manomesso grazie alla firma HMAC', async () => {
    const store = new InMemoryPriceLockStore();
    const deps = makeDeps(store);
    const lock = await createPriceLock({ countryCode: 'IT', durationDays: 7 }, deps);

    await store.save({ ...lock, amountPi: 0.01 });

    await expect(consumePriceLock(lock.id, 0.01, 'pi_payment:pay_1', deps)).rejects.toMatchObject({
      code: 'lock-signature-invalid',
      status: 409,
    });
  });

  it('rifiuta un blocco scaduto dopo 15 minuti', async () => {
    const deps = makeDeps();
    const lock = await createPriceLock({ countryCode: 'IT', durationDays: 7 }, deps);

    const expiredDeps = { ...deps, now: () => FIXED_NOW + 15 * 60 * 1000 + 1 };
    await expect(consumePriceLock(lock.id, 94.51, 'pi_payment:pay_1', expiredDeps)).rejects.toMatchObject({
      code: 'lock-expired',
      status: 409,
    });
  });

  it('rifiuta un blocco inesistente o un identificativo malformato', async () => {
    const deps = makeDeps();
    await expect(consumePriceLock('pl_deadbeef', 1, 'x', deps)).rejects.toMatchObject({ code: 'lock-not-found' });
    await expect(getPriceLock('non-valido', deps)).rejects.toMatchObject({ code: 'lock-not-found', status: 400 });
  });

  it('firma solo i campi che definiscono il prezzo', async () => {
    const deps = makeDeps();
    const lock = await createPriceLock({ countryCode: 'IT', durationDays: 7 }, deps);
    const payload = JSON.parse(buildSignablePayload(lock));
    expect(Object.keys(payload).sort()).toEqual(
      [
        'B',
        'I',
        'amountPi',
        'countryCode',
        'createdAt',
        'currencyCode',
        'durationDays',
        'durationFactor',
        'expiresAt',
        'id',
        'launchCoefficient',
        'piPriceUsd',
        'schema',
      ].sort()
    );
    const resigned = await signPriceLock(lock, SECRET);
    expect(resigned).toBe(lock.signature);
    expect(await verifyPriceLockSignature(lock, 'altro-secret-lungo-abbastanza')).toBe(false);
  });
});

describe('Persistenza del consumo', () => {
  const filePath = '.runtime-test-price-locks.json';

  beforeEach(() => {
    if (existsSync(filePath)) unlinkSync(filePath);
  });

  afterEach(() => {
    if (existsSync(filePath)) unlinkSync(filePath);
  });

  it('sopravvive al riavvio del processo e non permette il riuso', async () => {
    const first = new FilePriceLockStore(filePath, () => FIXED_NOW);
    const deps = makeDeps(first);
    const lock = await createPriceLock({ countryCode: 'IT', durationDays: 7 }, deps);
    expect(existsSync(filePath)).toBe(true);

    const restarted = new FilePriceLockStore(filePath, () => FIXED_NOW);
    const loaded = await restarted.get(lock.id);
    expect(loaded?.amountPi).toBe(94.51);

    const consumed = await restarted.consume(lock.id, 'pi_payment:pay_1', new Date(FIXED_NOW).toISOString());
    expect(consumed.ok).toBe(true);

    const afterRestart = new FilePriceLockStore(filePath, () => FIXED_NOW);
    const persisted = await afterRestart.get(lock.id);
    expect(persisted?.status).toBe('CONSUMED');

    const reuse = await new FilePriceLockStore(filePath, () => FIXED_NOW).consume(
      lock.id,
      'pi_payment:pay_2',
      new Date(FIXED_NOW).toISOString()
    );
    expect(reuse.ok).toBe(false);
    expect(reuse.reason).toBe('already-consumed');
  });
});

/**
 * Stub minimo di D1: emula solo le quattro query usate da D1PriceLockStore.
 * Serve a verificare la semantica dell'UPDATE condizionato senza Cloudflare.
 */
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

describe('Store D1 del Worker', () => {
  it('salva, rilegge e consuma in modo atomico', async () => {
    const db = createFakeD1();
    const store = new D1PriceLockStore(db);
    const deps = makeDeps(store);
    const lock = await createPriceLock({ countryCode: 'IT', durationDays: 7 }, deps);

    expect(db.rows.size).toBe(1);
    const loaded = await store.get(lock.id);
    expect(loaded?.amountPi).toBe(94.51);

    const first = await store.consume(lock.id, 'pi_payment:pay_1', new Date(FIXED_NOW).toISOString());
    expect(first.ok).toBe(true);

    const second = await store.consume(lock.id, 'pi_payment:pay_2', new Date(FIXED_NOW).toISOString());
    expect(second.ok).toBe(false);
    expect(second.reason).toBe('already-consumed');
  });

  it('rifiuta di consumare un blocco inesistente', async () => {
    const store = new D1PriceLockStore(createFakeD1());
    const result = await store.consume('pl_00000000000000000000000000000000', 'x', new Date().toISOString());
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('not-found');
  });
});

describe('Errori tipizzati', () => {
  it('espone codice e stato HTTP coerenti', () => {
    const err = new PriceLockError('lock-expired', 'scaduto', 409, { expiresAt: 'x' });
    expect(err.status).toBe(409);
    expect(err.code).toBe('lock-expired');
    expect(err.details).toEqual({ expiresAt: 'x' });
    expect(err).toBeInstanceOf(Error);
  });
});
