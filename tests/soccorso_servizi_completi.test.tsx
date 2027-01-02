import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import WorldEmergencyModal from '../src/components/have2want/WorldEmergencyModal';
import { GlobalMarketplaceView } from '../src/components/have2want/GlobalMarketplaceView';
import TrackTrickPage from '../src/components/have2want/TrackTrickPage';
import ProdottiMondoPage from '../src/components/have2want/ProdottiMondoPage';
import {
  SOCCORSO_CATEGORY_ITEMS,
  KM0_CATEGORY_ITEMS,
  MARKETPLACE_CATEGORY_ITEMS,
  TRACKTRICK_CATEGORY_ITEMS,
} from '../src/data/pageCategories';

describe('Soccorso 112 — tutti i corpi, non solo i cinque numeri base', () => {
  const ids = SOCCORSO_CATEGORY_ITEMS.map((item) => item.id);

  it('include i corpi oltre a emergenza unica, sanitario, polizia, vigili del fuoco e antiviolenza', () => {
    expect(ids).toEqual(
      expect.arrayContaining([
        'vigili_urbani',
        'forestale',
        'guardia_costiera',
        'soccorso_alpino',
        'guardia_finanza',
        'protezione_civile',
        'croce_rossa',
      ])
    );
    expect(SOCCORSO_CATEGORY_ITEMS.length).toBe(12);
  });

  it('ogni riquadro ha foto e numero da chiamare', () => {
    for (const item of SOCCORSO_CATEGORY_ITEMS) {
      expect(item.image).toBeTruthy();
      expect(item.phone).toMatch(/^[0-9]{3,9}$/);
    }
  });

  it('la pagina Soccorso mostra i nuovi servizi', () => {
    const html = renderToStaticMarkup(React.createElement(WorldEmergencyModal, { isOpen: true, embedded: true }));

    for (const label of ['Vigili Urbani', 'Forestale', 'Guardia Costiera', 'Soccorso Alpino', 'Guardia di Finanza']) {
      expect(html).toContain(label);
    }
    expect(html).toContain('Protezione Civile');
    expect(html).toContain('Croce Rossa');
  });
});

describe('Categorie fotografiche delle altre pagine', () => {
  it('Market: ogni sezione interna ha la sua foto', () => {
    expect(MARKETPLACE_CATEGORY_ITEMS.map((item) => item.id)).toEqual([
      'annunci',
      'catalogo',
      'baratto',
      'comparatore',
      'lavoro',
    ]);
    for (const item of MARKETPLACE_CATEGORY_ITEMS) expect(item.image).toBeTruthy();
  });

  it('Km 0: le categorie corrispondono alle scelte di pubblicazione', () => {
    expect(KM0_CATEGORY_ITEMS.length).toBe(10);
    for (const item of KM0_CATEGORY_ITEMS) expect(item.image).toBeTruthy();
  });

  it('Track & Trick: sedici tipologie con foto locale', () => {
    expect(TRACKTRICK_CATEGORY_ITEMS.length).toBe(16);
    for (const item of TRACKTRICK_CATEGORY_ITEMS) expect(String(item.image)).toContain('/track-trick/');
  });
});

describe('Le pagine con categorie fotografiche si aprono senza errori', () => {
  it('Marketplace mostra la sezione delle categorie', () => {
    const html = renderToStaticMarkup(
      React.createElement(GlobalMarketplaceView, { embedded: true, listings: [] } as never)
    );
    expect(html).toContain('Categorie del Market');
  });

  it('Track & Trick mostra la sezione delle categorie', () => {
    const html = renderToStaticMarkup(React.createElement(TrackTrickPage, { embedded: true } as never));
    expect(html).toContain('Categorie sotto esame');
  });

  it('Prodotti del Mondo si monta anche senza dati esterni', () => {
    expect(renderToStaticMarkup(React.createElement(ProdottiMondoPage, {} as never)).length).toBeGreaterThan(100);
  });
});
