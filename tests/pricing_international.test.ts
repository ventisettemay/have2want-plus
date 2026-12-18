import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'fs';
import {
  BASE_PRICE_USD,
  COUNTRY_CATALOG,
  DURATION_FACTORS,
  LAUNCH_COEFFICIENT,
  ceilToCent,
  computePiAmount,
  getCountryPricing,
  listCountries,
} from '../server/pricing/core';
import {
  getPiPrice,
  PiPriceUnavailableError,
  resetPiPriceCacheForTests,
  setPiPriceCacheForTests,
} from '../server/pricing/coingecko';
import { getUsdToCurrency, resetFxCacheForTests } from '../server/pricing/frankfurter';
import { getCurrencyCatalog, resetCurrencyCatalogCacheForTests } from '../server/pricing/currencyCatalog';

const PI_USD = 0.052907;

describe('Archivio ISO 3166-1 per il pricing', () => {
  it('contiene esattamente i 249 Paesi e territori ufficiali, senza Kosovo', () => {
    const codes = COUNTRY_CATALOG.countries.map((c) => c.alpha2);
    expect(codes).toHaveLength(249);
    expect(new Set(codes).size).toBe(249);
    expect(codes).not.toContain('XK');
    expect(getCountryPricing('XK')).toBeNull();
  });

  it('espone codici alpha2, alpha3 e numerici coerenti', () => {
    for (const country of COUNTRY_CATALOG.countries) {
      expect(country.alpha2).toMatch(/^[A-Z]{2}$/);
      expect(country.alpha3).toMatch(/^[A-Z]{3}$/);
      expect(country.numeric).toMatch(/^\d{3}$/);
      expect(country.nameIt.length).toBeGreaterThan(0);
    }
    expect(getCountryPricing('it')?.alpha3).toBe('ITA');
    expect(getCountryPricing('IT')?.numeric).toBe('380');
  });

  it('dichiara B = 10 USD e il coefficiente di lancio 0.5', () => {
    expect(COUNTRY_CATALOG.B).toBe(10);
    expect(BASE_PRICE_USD).toBe(10);
    expect(LAUNCH_COEFFICIENT).toBe(0.5);
    for (const country of COUNTRY_CATALOG.countries) {
      expect(country.B).toBe(10);
    }
  });

  it('usa I = fullListPricePi / 100 per i 10 Paesi con listino esistente', () => {
    const expected: Record<string, number> = {
      IT: 1.0,
      US: 1.0,
      GB: 1.05,
      FR: 1.0,
      DE: 1.1,
      ES: 0.95,
      JP: 1.05,
      IN: 0.5,
      BR: 0.6,
      CN: 1.0,
    };
    for (const [code, value] of Object.entries(expected)) {
      const country = getCountryPricing(code);
      expect(country?.I).toBeCloseTo(value, 4);
      expect(country?.I_source).toContain('fullListPricePi');
    }
  });

  it('applica il fallback dichiarato I = 1.00 alle altre 239 voci', () => {
    const fallback = COUNTRY_CATALOG.countries.filter((c) => c.I_source === 'default-global-fallback-v1');
    expect(fallback).toHaveLength(239);
    for (const country of fallback) {
      expect(country.I).toBe(1);
    }
  });

  it('copre le valute ISO 4217 e dichiara l assenza per l Antartide', () => {
    const withoutCurrency = COUNTRY_CATALOG.countries.filter((c) => !c.currency).map((c) => c.alpha2);
    expect(withoutCurrency).toEqual(['AQ']);
    const currencies = new Set(COUNTRY_CATALOG.countries.map((c) => c.currency?.code).filter(Boolean));
    expect(currencies.size).toBeGreaterThan(100);
    expect(getCountryPricing('IT')?.currency?.code).toBe('EUR');
    expect(getCountryPricing('US')?.currency?.code).toBe('USD');
    expect(getCountryPricing('CW')?.currency?.code).toBe('XCG');
  });

  it('ordina il catalogo per nome italiano senza perdere voci', () => {
    const list = listCountries();
    expect(list).toHaveLength(249);
    expect(list[0].nameIt.localeCompare(list[1].nameIt, 'it')).toBeLessThanOrEqual(0);
  });

  it('non contiene segreti nel file dati', () => {
    const raw = readFileSync('server/data/iso3166-countries.json', 'utf8');
    expect(raw).not.toMatch(/secret/i);
    expect(raw).not.toMatch(/api[_-]?key/i);
    expect(raw).not.toMatch(/password/i);
  });
});

describe('Formula del prezzo', () => {
  it('arrotonda sempre per eccesso al centesimo', () => {
    expect(ceilToCent(94.505)).toBe(94.51);
    expect(ceilToCent(94.5)).toBe(94.5);
    expect(ceilToCent(94.5000000001)).toBe(94.51);
    expect(ceilToCent(0)).toBe(0);
  });

  it('rispetta la formula B * I * 0.5 * fattore / P', () => {
    const weekly = computePiAmount({
      B: 10,
      I: 1,
      coefficient: 0.5,
      durationFactor: 1,
      piPriceUsd: PI_USD,
    });
    expect(weekly).toBe(94.51);

    const india = computePiAmount({
      B: 10,
      I: 0.5,
      coefficient: 0.5,
      durationFactor: 1,
      piPriceUsd: PI_USD,
    });
    expect(india).toBe(47.26);

    const germany = computePiAmount({
      B: 10,
      I: 1.1,
      coefficient: 0.5,
      durationFactor: 1,
      piPriceUsd: PI_USD,
    });
    expect(germany).toBe(103.96);
  });

  it('applica i fattori durata 0.2 / 1.0 / 2.0 / 3.6', () => {
    expect(DURATION_FACTORS[1]).toBe(0.2);
    expect(DURATION_FACTORS[7]).toBe(1);
    expect(DURATION_FACTORS[14]).toBe(2);
    expect(DURATION_FACTORS[30]).toBe(3.6);
    const base = { B: 10, I: 1, coefficient: 0.5, piPriceUsd: PI_USD };
    expect(computePiAmount({ ...base, durationFactor: 0.2 })).toBe(18.91);
    expect(computePiAmount({ ...base, durationFactor: 2 })).toBe(189.02);
    expect(computePiAmount({ ...base, durationFactor: 3.6 })).toBe(340.22);
  });

  it('rifiuta parametri non validi invece di produrre un prezzo', () => {
    expect(() =>
      computePiAmount({ B: 10, I: 1, coefficient: 0.5, durationFactor: 1, piPriceUsd: 0 })
    ).toThrow();
    expect(() =>
      computePiAmount({ B: 10, I: 1, coefficient: 0.5, durationFactor: 1, piPriceUsd: Number.NaN })
    ).toThrow();
  });
});

describe('Client CoinGecko', () => {
  beforeEach(() => resetPiPriceCacheForTests());
  afterEach(() => resetPiPriceCacheForTests());

  it('legge il prezzo e lo riusa entro 60 secondi senza nuove chiamate', async () => {
    let calls = 0;
    const fetchImpl = async () => {
      calls += 1;
      return { ok: true, status: 200, json: async () => ({ 'pi-network': { usd: PI_USD, eur: 0.0495 } }) };
    };
    const first = await getPiPrice(fetchImpl as any);
    expect(first.usd).toBe(PI_USD);
    expect(first.isStale).toBe(false);
    expect(first.source).toBe('coingecko:pi-network');
    await getPiPrice(fetchImpl as any);
    expect(calls).toBe(1);
  });

  it('serve il dato in cache marcato isStale entro 10 minuti', async () => {
    setPiPriceCacheForTests(PI_USD, 0.0495, 5 * 60 * 1000);
    const failing = async () => {
      throw new Error('rete assente');
    };
    const quote = await getPiPrice(failing as any);
    expect(quote.usd).toBe(PI_USD);
    expect(quote.isStale).toBe(true);
  });

  it('fallisce in modo esplicito oltre 10 minuti: nessun prezzo inventato', async () => {
    setPiPriceCacheForTests(PI_USD, 0.0495, 11 * 60 * 1000);
    const failing = async () => {
      throw new Error('rete assente');
    };
    await expect(getPiPrice(failing as any)).rejects.toBeInstanceOf(PiPriceUnavailableError);
  });

  it('rifiuta risposte senza prezzo valido', async () => {
    const bad = async () => ({ ok: true, status: 200, json: async () => ({ 'pi-network': { usd: 0 } }) });
    await expect(getPiPrice(bad as any)).rejects.toBeInstanceOf(PiPriceUnavailableError);
  });
});

describe('Client Frankfurter v2', () => {
  beforeEach(() => resetFxCacheForTests());
  afterEach(() => resetFxCacheForTests());

  it('conserva la rateDate della singola valuta', async () => {
    const fetchImpl = async () => ({
      ok: true,
      status: 200,
      json: async () => [
        { date: '2026-12-17', base: 'USD', quote: 'EUR', rate: 0.92 },
        { date: '2026-12-19', base: 'USD', quote: 'JPY', rate: 173.17 },
      ],
    });
    const eur = await getUsdToCurrency('EUR', fetchImpl as any);
    const jpy = await getUsdToCurrency('JPY', fetchImpl as any);
    expect(eur.ok && eur.rateDate).toBe('2026-12-17');
    expect(jpy.ok && jpy.rateDate).toBe('2026-12-19');
  });

  it('restituisce identita per USD senza chiamare la rete', async () => {
    const failing = async () => {
      throw new Error('non deve essere chiamata');
    };
    const usd = await getUsdToCurrency('USD', failing as any);
    expect(usd.ok).toBe(true);
    const identity = usd as Extract<typeof usd, { ok: true }>;
    expect(identity.rate).toBe(1);
    expect(identity.source).toBe('identity:USD');
  });

  it('dichiara le valute non coperte invece di inventare un cambio', async () => {
    const fetchImpl = async () => ({
      ok: true,
      status: 200,
      json: async () => [{ date: '2026-12-19', base: 'USD', quote: 'EUR', rate: 0.92 }],
    });
    const result = await getUsdToCurrency('ZZZ', fetchImpl as any);
    expect(result.ok).toBe(false);
    expect((result as Extract<typeof result, { ok: false }>).reason).toContain('not-covered');
  });

  it('segnala la rete assente senza inventare valori', async () => {
    const failing = async () => {
      throw new Error('rete assente');
    };
    const result = await getUsdToCurrency('EUR', failing as any);
    expect(result.ok).toBe(false);
    expect((result as Extract<typeof result, { ok: false }>).reason).toContain('frankfurter-unavailable');
  });
});

describe('Catalogo valute con tipi separati', () => {
  beforeEach(() => resetCurrencyCatalogCacheForTests());
  afterEach(() => resetCurrencyCatalogCacheForTests());

  it('separa fiat, crypto e metal ed esclude TON / TONCOIN', async () => {
    const fetchImpl = async () => ({
      ok: true,
      status: 200,
      json: async () => [
        { iso_code: 'EUR', name: 'Euro', symbol: '€', type: 'currency' },
        { iso_code: 'USD', name: 'US Dollar', symbol: '$', type: 'currency' },
        { iso_code: 'BTC', name: 'Bitcoin', symbol: '₿', type: 'crypto' },
        { iso_code: 'TON', name: 'Toncoin', symbol: 'TON', type: 'crypto' },
        { iso_code: 'TONCOIN', name: 'Wrapped TON', symbol: 'TON', type: 'crypto' },
        { iso_code: 'XAU', name: 'Gold', symbol: 'XAU', type: 'metal' },
      ],
    });
    const catalog = await getCurrencyCatalog(fetchImpl as any);
    expect(catalog.counts).toEqual({ currency: 2, crypto: 1, metal: 1 });
    expect(catalog.excluded.sort()).toEqual(['TON', 'TONCOIN']);
    expect(catalog.currencies.currency.map((c) => c.code)).toEqual(['EUR', 'USD']);
    expect(catalog.currencies.crypto.map((c) => c.code)).toEqual(['BTC']);
    expect(catalog.currencies.metal.map((c) => c.code)).toEqual(['XAU']);
  });
});
