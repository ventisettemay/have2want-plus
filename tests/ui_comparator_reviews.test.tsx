import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import PriceComparator from '../src/components/have2want/PriceComparator';
import OrderReviewModal from '../src/components/have2want/OrderReviewModal';

describe('Comparatore prezzi (interfaccia)', () => {
  const listings = [
    { id: 'l1', title: 'Olio extravergine 1L', price: 8, quantity: '1 L' },
    { id: 'l2', title: 'Olio extravergine 5L', price: 30, quantity: '5 L' },
  ];

  it('mostra le offerte con prezzo unitario quando c è una ricerca', () => {
    const html = renderToStaticMarkup(
      React.createElement(PriceComparator, { listings, initialQuery: 'olio extravergine' })
    );
    expect(html).toContain('Annuncio P2P');
    expect(html).toContain('8 PI/L');
    expect(html).toContain('6 PI/L');
    expect(html).toContain('prezzo unitario');
    expect(html).toContain('Identico');
    expect(html).toContain('senza marchio');
    expect(html).toContain('Criterio di confronto');
  });

  it('segnala l assenza di dati senza inventare prezzi', () => {
    const html = renderToStaticMarkup(
      React.createElement(PriceComparator, { listings, initialQuery: 'trattore' })
    );
    expect(html).toContain('Nessun prezzo viene stimato');
    expect(html).not.toContain('Annuncio P2P');
  });
});

describe('Modale recensione', () => {
  const order = { id: 'ord-1', title: 'Olio extravergine', status: 'completato_ritirato', sellerUid: 's1' };

  it('mostra cinque stelle e il pulsante di pubblicazione', () => {
    const html = renderToStaticMarkup(
      React.createElement(OrderReviewModal, { isOpen: true, order, onClose: () => {} })
    );
    for (const n of [1, 2, 3, 4, 5]) {
      expect(html).toContain(`aria-label="${n} stelle"`);
    }
    expect(html).toContain('Pubblica recensione');
    expect(html).toContain('Commento facoltativo');
    expect(html).toContain('Livelli verificati');
    expect(html).toContain('Identità');
    expect(html).toContain('Pagamento');
    expect(html).toContain('Consegna');
  });

  it('non renderizza nulla a modale chiusa', () => {
    const html = renderToStaticMarkup(
      React.createElement(OrderReviewModal, { isOpen: false, order, onClose: () => {} })
    );
    expect(html).toBe('');
  });
});
