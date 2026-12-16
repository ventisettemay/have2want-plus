import { describe, it, expect } from 'vitest';
import { comparePrices, computeUnitPrice, parseQuantity } from '../src/lib/priceComparator';

const listings = [
  { id: 'l1', title: 'Olio extravergine 1L', price: 8, quantity: '1 L', ean: '8001234567890' },
  { id: 'l2', title: 'Olio extravergine 5L', price: 30, quantity: '5 L' },
];
const km0 = [
  { id: 'k1', name: 'Olio extravergine del produttore', pricePi: 12, quantity: '2 L', ean: '8001234567890' },
];

describe('Comparatore prezzi', () => {
  it('calcola il prezzo unitario', () => {
    expect(computeUnitPrice(10, 2)).toBe(5);
    expect(computeUnitPrice(0, 2)).toBeNull();
    expect(computeUnitPrice(10, 0)).toBeNull();
  });

  it('legge quantità e unità da testo libero', () => {
    expect(parseQuantity('2 kg')).toEqual({ quantity: 2, unit: 'kg' });
    expect(parseQuantity('500 g')).toEqual({ quantity: 500, unit: 'g' });
  });

  it('confronta P2P e Km0 sulla stessa unità', () => {
    const result = comparePrices({ query: 'olio extravergine', listings, km0Products: km0 });
    expect(result.offers.length).toBe(3);
    expect(result.comparable).toBe(true);
    expect(result.matchedBy).toBe('nome');
    expect(result.best?.unitPrice).toBe(6);
    expect(result.spreadPct).toBeCloseTo(33.3, 1);
  });

  it('usa l EAN quando la ricerca è un codice', () => {
    const result = comparePrices({ query: '8001234567890', listings, km0Products: km0 });
    expect(result.matchedBy).toBe('EAN');
    expect(result.offers.map((o) => o.source).sort()).toEqual(['KM0', 'P2P']);
  });

  it('esclude i mercati esterni senza prezzo verificabile', () => {
    const result = comparePrices({
      query: 'olio extravergine',
      listings,
      km0Products: km0,
      externalResults: [{ id: 'e1', title: 'Olio extravergine', price: '', url: 'https://example.org' }],
      externalMarketsAvailable: 3,
    });
    expect(result.offers.every((o) => o.source !== 'EXTERNAL')).toBe(true);
    expect(result.unavailableExternal).toBe(3);
    expect(result.note).toContain('senza prezzo verificabile');
  });

  it('non dichiara un migliore con una sola offerta valida', () => {
    const result = comparePrices({ query: 'olio extravergine', listings: [listings[0]] });
    expect(result.comparable).toBe(false);
    expect(result.best).toBeNull();
    expect(result.note).toContain('non è possibile');
  });

  it('non confronta valute diverse', () => {
    const result = comparePrices({
      query: 'olio extravergine',
      listings,
      externalResults: [{ id: 'e1', title: 'Olio extravergine', price: '7.50', currency: 'EUR' }],
    });
    expect(result.comparable).toBe(false);
    expect(result.note).toContain('valute diverse');
  });

  it('segnala quando non esiste alcun dato', () => {
    const result = comparePrices({ query: 'trattore agricolo', listings, km0Products: km0 });
    expect(result.offers).toEqual([]);
    expect(result.matchedBy).toBe('nessuno');
    expect(result.note).toContain('Nessun prezzo viene stimato');
  });
});
