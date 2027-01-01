import { describe, it, expect } from 'vitest';
import { HORIZONTAL_PAGES, HOME_HORIZONTAL_INDEX } from '../src/lib/invertedTNavigation';
import { buildArcCards, centerIndexFor } from '../src/components/have2want/HomePagesArcCarousel';

describe('Arco delle pagine in HOME', () => {
  const cards = buildArcCards();

  it('mostra tutte e sole le 12 pagine orizzontali, senza la HOME', () => {
    const attese = HORIZONTAL_PAGES.filter((page) => page.index !== HOME_HORIZONTAL_INDEX);

    expect(cards).toHaveLength(attese.length);
    expect(cards.map((card) => card.id)).toEqual(attese.map((page) => page.id));
    expect(cards.some((card) => card.id === 'home')).toBe(false);
  });

  it('non duplica i livelli verticali, che restano sulla rotaia', () => {
    for (const verticale of ['geopolitico', 'mappa_3d', 'meteo_live']) {
      expect(cards.some((card) => card.id === verticale)).toBe(false);
    }
  });

  it('ogni scheda porta a una pagina reale e a una sola', () => {
    const indici = cards.map((card) => card.targetIndex);
    expect(new Set(indici).size).toBe(cards.length);
    for (const card of cards) {
      const pagina = HORIZONTAL_PAGES.find((page) => page.index === card.targetIndex);
      expect(pagina?.id).toBe(card.id);
    }
  });

  it('ogni scheda ha due misure WebP e un nome non vuoto', () => {
    for (const card of cards) {
      expect(card.src).toBe(`/cards/${card.id}-400.webp`);
      expect(card.srcSet).toContain(`/cards/${card.id}-800.webp 800w`);
      expect(card.label.trim().length).toBeGreaterThan(0);
      expect(card.accentColor).toMatch(/^#[0-9a-fA-F]{6}$/);
    }
  });

  it('centra la pagina attiva quando la si conosce, altrimenti la scheda di mezzo', () => {
    expect(cards[centerIndexFor(cards, 9)]?.id).toBe('prodotti_mondo');
    const mezzo = centerIndexFor(cards);
    expect(mezzo).toBe(Math.floor((cards.length - 1) / 2));
  });
});
