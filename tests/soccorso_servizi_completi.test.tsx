import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import WorldEmergencyModal from '../src/components/have2want/WorldEmergencyModal';
import { GlobalMarketplaceView } from '../src/components/have2want/GlobalMarketplaceView';
import TrackTrickPage from '../src/components/have2want/TrackTrickPage';
import ProdottiMondoPage from '../src/components/have2want/ProdottiMondoPage';
import { getEmergencyServicesForCountry } from '../src/lib/externalGatewayServices';
import { EMERGENCY_COUNTRY_OPTIONS, resolveEmergencyNumbers } from '../src/lib/worldEmergency';
import { WORLD_COUNTRIES } from '../src/lib/worldAtlas';
import {
  buildSoccorsoCategoryItems,
  toDialablePhone,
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
    const html = renderToStaticMarkup(React.createElement(WorldEmergencyModal, { isOpen: true, embedded: true, defaultCountryCode: 'IT' }));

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

describe('Soccorso negli altri Stati: i riquadri seguono il numero ufficiale', () => {
  const usa = getEmergencyServicesForCountry('US');
  const uk = getEmergencyServicesForCountry('GB');

  it('gli Stati Uniti non mostrano i corpi italiani ma i loro quattro servizi', () => {
    const items = buildSoccorsoCategoryItems(usa);
    expect(items.map((item) => item.id)).toEqual(['sanitario', 'polizia', 'pompieri', 'antiviolenza']);
    expect(items.map((item) => item.value)).toEqual(['911', '911', '911', '988']);
    for (const item of items) {
      expect(item.image).toBeUndefined();
      expect(item.badge).toBe('🇺🇸');
    }
  });

  it('il Regno Unito usa 999 e la linea antiviolenza nazionale', () => {
    const items = buildSoccorsoCategoryItems(uk);
    expect(items.find((item) => item.id === 'sanitario')?.value).toBe('111');
    expect(items.find((item) => item.id === 'pompieri')?.value).toBe('999');
    expect(items.find((item) => item.id === 'antiviolenza')?.value).toBe('0808 2000 247');
    expect(toDialablePhone(items.find((item) => item.id === 'antiviolenza')!.phone)).toBe('08082000247');
  });

  it('lo Stato Internazionale ricade sullo standard 112', () => {
    const items = buildSoccorsoCategoryItems(getEmergencyServicesForCountry('XY'));
    expect(items.every((item) => item.value === '112')).toBe(true);
  });

  it('la pagina del Soccorso mostra i servizi dello Stato scelto', () => {
    const html = renderToStaticMarkup(
      React.createElement(WorldEmergencyModal, { isOpen: true, embedded: true, defaultCountryCode: 'US' })
    );
    expect(html).toContain('Servizi di emergenza · Stati Uniti (USA)');
    expect(html).toContain('Antiviolenza e ascolto');
    expect(html).toContain('988');
    expect(html).not.toContain('Guardia Costiera');
  });

  it('per l’Italia tornano i dodici corpi con le foto reali', () => {
    const items = buildSoccorsoCategoryItems(getEmergencyServicesForCountry('IT'));
    expect(items.length).toBe(12);
    expect(items.every((item) => Boolean(item.image))).toBe(true);
  });
});

describe('Soccorso: copertura di tutti gli Stati dell’atlante', () => {
  const optionsWithData = EMERGENCY_COUNTRY_OPTIONS.filter(
    (option) => option.code !== 'DEFAULT' && resolveEmergencyNumbers(option.code).hasData
  );

  it('la tendina elenca tutti gli Stati dell’atlante più lo standard internazionale', () => {
    expect(EMERGENCY_COUNTRY_OPTIONS.length).toBe(WORLD_COUNTRIES.length + 1);
  });

  it('243 Stati su 250 hanno numeri, i sette territori disabitati no', () => {
    expect(optionsWithData.length).toBe(243);
    const withoutData = EMERGENCY_COUNTRY_OPTIONS.filter(
      (option) => option.code !== 'DEFAULT' && !resolveEmergencyNumbers(option.code).hasData
    ).map((option) => option.code).sort();
    expect(withoutData).toEqual(['BV', 'HM', 'NF', 'PN', 'SJ', 'TF', 'UM']);
  });

  it('la Russia esce dall’elenco pubblico con 102, 103, 101 e il 112 unico', () => {
    const russia = resolveEmergencyNumbers('RU');
    expect(russia.curated).toBe(false);
    expect(russia.police).toBe('102');
    expect(russia.medicalEmergency).toBe('103');
    expect(russia.firefighters).toBe('101');
    expect(russia.universalEmergency).toBe('112');
  });

  it('l’Irlanda e la Thailandia non inventano un numero unico', () => {
    expect(resolveEmergencyNumbers('IE').universalEmergency).toBe('999');
    const thai = resolveEmergencyNumbers('TH');
    expect(thai.police).toBe('191');
    expect(thai.universalEmergency).toBe('');
  });

  it('i 36 Stati curati mantengono le linee di ascolto', () => {
    expect(resolveEmergencyNumbers('IT').crisisOrWomenHelpline).toBe('1522');
    expect(resolveEmergencyNumbers('GB').crisisOrWomenHelpline).toBeTruthy();
    expect(resolveEmergencyNumbers('RU').crisisOrWomenHelpline).toBe('');
  });

  it('uno Stato senza dati ricade sullo standard 112 dichiarandolo', () => {
    const nowhere = resolveEmergencyNumbers('XX');
    expect(nowhere.hasData).toBe(false);
    expect(nowhere.universalEmergency).toBe('112');
  });

  it('la pagina del Soccorso mostra i servizi russi con il numero unico in evidenza', () => {
    const html = renderToStaticMarkup(
      React.createElement(WorldEmergencyModal, { isOpen: true, embedded: true, defaultCountryCode: 'RU' })
    );
    expect(html).toContain('Servizi di emergenza · Russia');
    expect(html).toContain('Soccorso sanitario');
    expect(html).toContain('102');
    expect(html).toContain('103');
    expect(html).toContain('Elenco pubblico dei numeri di emergenza');
    expect(html).not.toContain('Guardia Costiera');
  });
});
