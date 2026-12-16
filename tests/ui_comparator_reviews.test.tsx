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

describe('Regressioni corrette dopo la verifica', () => {
  it('conta e ordina solo le offerte che corrispondono alla ricerca', () => {
    const listings = [
      { id: 'l1', title: 'Olio extravergine 1L', price: 8, quantity: '1 L' },
      { id: 'l2', title: 'Trattore agricolo usato', price: 1, quantity: '1 pz' },
    ];
    const html = renderToStaticMarkup(
      React.createElement(PriceComparator, { listings, initialQuery: 'olio' })
    );
    expect(html).not.toContain('Trattore');
    expect(html).toContain('1 identici');
    expect(html).not.toContain('2 identici');
  });

  it('verifica il livello identità solo con una prova KYC datata sull ordine', () => {
    const ordine = {
      id: 'ord-9',
      title: 'Olio extravergine',
      status: 'completato_ritirato',
      buyerUid: 'u1',
      sellerUid: 's1',
      paymentTxId: 'TX-77',
      buyerKycVerifiedAt: '2026-04-02T09:00:00.000Z',
    };
    const html = renderToStaticMarkup(
      React.createElement(OrderReviewModal, { isOpen: true, order: ordine, onClose: () => {} })
    );
    expect(html).toContain('5 di 5');
    expect(html).toContain('Verifica registrata il 2026-04-02');
  });

  it('senza prova KYC il livello identità resta non verificato', () => {
    const ordine = {
      id: 'ord-10',
      title: 'Olio extravergine',
      status: 'completato_ritirato',
      buyerUid: 'u1',
      sellerUid: 's1',
      paymentTxId: 'TX-78',
    };
    const html = renderToStaticMarkup(
      React.createElement(OrderReviewModal, { isOpen: true, order: ordine, onClose: () => {} })
    );
    expect(html).toContain('4 di 5');
    expect(html).toContain('Identità non verificata');
  });
});
