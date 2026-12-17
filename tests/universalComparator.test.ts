import { describe, it, expect } from 'vitest';
import {
  buildUniversalComparison,
  classifyOffer,
  normalizeOffer,
  scoreQuality,
  detectDenominations,
} from '../src/lib/universalComparatorLegacy';

const olioBase = {
  id: 'a', title: 'Olio extravergine 1L', price: 8, quantity: '1 L', currency: 'PI',
  availability: 'disponibile', retrievedAt: '2026-05-01', shippingCost: 2,
  certifications: ['DOP'], denomination: 'DOP', origin: 'Sicilia', productionMethod: 'spremitura a freddo',
};
const olioGrande = {
  id: 'b', title: 'Olio extravergine 5L', price: 30, quantity: '5 L', currency: 'PI',
  availability: 'disponibile', retrievedAt: '2026-05-02',
};
const franciacorta = {
  id: 'f', title: 'Franciacorta DOCG Brut', price: 25, quantity: '1 L',
  denomination: 'DOCG', origin: 'Lombardia', productionMethod: 'metodo classico',
  certifications: ['DOCG'], retrievedAt: '2026-05-01', availability: 'disponibile',
};
const prosecco = {
  id: 'p', title: 'Prosecco DOC Treviso', price: 9, quantity: '1 L',
  denomination: 'DOC', origin: 'Veneto', productionMethod: 'charmat',
  certifications: ['DOC'], retrievedAt: '2026-05-01', availability: 'disponibile',
};

describe('Comparatore universale', () => {
  it('riconosce i prodotti identici tramite EAN', () => {
    const a = normalizeOffer({ id: 'x', title: 'Olio 1L', price: 8, ean: '800111' })!;
    const b = normalizeOffer({ id: 'y', title: 'Olio confezione 1 litro', price: 9, ean: '800111' })!;
    expect(classifyOffer(b, a).category).toBe('IDENTICO');
  });

  it('riconosce i prodotti equivalenti', () => {
    const a = normalizeOffer(olioBase)!;
    const b = normalizeOffer(olioGrande)!;
    expect(classifyOffer(b, a).category).toBe('EQUIVALENTE');
  });

  it('non presenta Franciacorta e Prosecco come equivalenti', () => {
    const a = normalizeOffer(franciacorta)!;
    const b = normalizeOffer(prosecco)!;
    const result = classifyOffer(b, a);
    expect(result.category).toBe('ALTERNATIVO');
    expect(result.differences.join(' ')).toContain('Denominazione diversa');
    expect(result.differences.join(' ')).toContain('Provenienza diversa');
  });

  it('non presenta come equivalente un prodotto di qualità molto inferiore', () => {
    const alto = normalizeOffer({ ...olioBase, id: 'alto' })!;
    const basso = normalizeOffer({
      id: 'basso', title: 'Olio extravergine 1L', price: 5, quantity: '1 L', condition: 'usato',
    })!;
    const result = classifyOffer(basso, alto);
    expect(result.category).toBe('ALTERNATIVO');
    expect(result.differences.join(' ')).toContain('Qualità non allineata');
  });

  it('calcola la qualità solo su attributi presenti', () => {
    expect(scoreQuality(normalizeOffer(olioBase)!)).toBeGreaterThan(0);
    expect(scoreQuality(normalizeOffer({ id: 'z', title: 'Prodotto', price: 3 })!)).toBeNull();
  });

  it('somma i costi accessori nel prezzo totale', () => {
    const offer = normalizeOffer({ id: 'c', title: 'Olio', price: 10, quantity: '1 L', shippingCost: 2.5, otherCosts: 1 })!;
    expect(offer.totalPrice).toBe(13.5);
    expect(offer.unitPrice).toBe(10);
  });

  it('segnala i dati mancanti senza inventarli', () => {
    const result = buildUniversalComparison({
      query: 'olio',
      offers: [{ id: 'a', title: 'Olio 1L', price: 8, quantity: '1 L' }],
    });
    const offer = result.offers[0];
    expect(offer.missingData).toContain('data di rilevazione assente');
    expect(offer.missingData).toContain('disponibilità non dichiarata');
    expect(result.missingData.length).toBeGreaterThan(0);
  });

  it('ordina secondo il criterio scelto dall utente', () => {
    const offers = [olioBase, olioGrande, { ...olioBase, id: 'c2', price: 40, certifications: [], denomination: 'IGP' }];
    const perPrezzo = buildUniversalComparison({ query: 'olio', offers, criterion: 'PREZZO' });
    expect(perPrezzo.offers[0].unitPrice).toBe(6);
    const perQualita = buildUniversalComparison({ query: 'olio', offers, criterion: 'QUALITA' });
    expect(perQualita.offers[0].qualityScore).toBeGreaterThanOrEqual(perQualita.offers[1].qualityScore ?? 0);
  });

  it('non produce confronti quando non ci sono offerte', () => {
    const result = buildUniversalComparison({ query: 'trattore', offers: [] });
    expect(result.offers).toEqual([]);
    expect(result.best).toBeNull();
    expect(result.note).toContain('nessun confronto viene stimato');
  });

  it('riconosce le denominazioni nel testo', () => {
    expect(detectDenominations('Franciacorta DOCG millesimato')).toEqual(['docg', 'franciacorta']);
  });
});
