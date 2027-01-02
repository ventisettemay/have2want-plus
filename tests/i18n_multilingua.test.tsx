import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import PageLogo from '../src/components/have2want/PageLogo';
import {
  LANGUAGES,
  detectLanguage,
  format,
  getLanguage,
  levelLabel,
  missingKeys,
  pageLabel,
  setLanguage,
  subscribeLanguage,
  t,
} from '../src/lib/i18n';
import { HORIZONTAL_PAGES } from '../src/lib/invertedTNavigation';

afterEach(() => setLanguage('it'));

describe('Interfaccia multilingue', () => {
  it('italiano e inglese hanno esattamente le stesse chiavi', () => {
    expect(missingKeys()).toEqual([]);
    expect(LANGUAGES.map((l) => l.code)).toEqual(['it', 'en']);
  });

  it('tutte e 16 le pagine hanno nome e nome breve in entrambe le lingue', () => {
    HORIZONTAL_PAGES.forEach((page) => {
      const it = pageLabel(page.id, 'it');
      const en = pageLabel(page.id, 'en');
      expect(it.length, page.id).toBeGreaterThan(1);
      expect(en.length, page.id).toBeGreaterThan(1);
      expect(pageLabel(page.id, 'en', true).length, page.id).toBeGreaterThan(1);
    });
  });

  it('i marchi HAVE2WANT non si traducono', () => {
    ['home', 'defiance', 'tracktrick', 'actionflow'].forEach((id) => {
      expect(pageLabel(id as never, 'en')).toBe(pageLabel(id as never, 'it'));
    });
    expect(pageLabel('home', 'en')).toBe('HOME');
    expect(pageLabel('defiance', 'en')).toBe('DefiancePulse');
    expect(pageLabel('tracktrick', 'en')).toBe('Track & Trick');
    expect(pageLabel('actionflow', 'en')).toBe('ActionFlow Hub');
  });

  it('le pagine comuni cambiano lingua', () => {
    expect(pageLabel('soccorso', 'it')).toBe('Soccorso');
    expect(pageLabel('soccorso', 'en')).toBe('Emergency');
    expect(pageLabel('prodotti_mondo', 'en')).toBe('World Products');
    expect(levelLabel(3, 'en')).toBe('Live Weather');
    expect(levelLabel(0, 'it')).toBe('HOME · Globo 3D');
  });

  it('la lingua si riconosce dal dispositivo e ripiega sull’italiano', () => {
    expect(detectLanguage(['en-GB', 'it-IT'])).toBe('en');
    expect(detectLanguage(['it-CH'])).toBe('it');
    expect(detectLanguage(['de-DE', 'fr-FR'])).toBe('it');
    expect(detectLanguage([])).toBe('it');
  });

  it('il cambio lingua avvisa chi ascolta e si può leggere', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeLanguage(listener);
    setLanguage('en');
    expect(getLanguage()).toBe('en');
    expect(listener).toHaveBeenCalledTimes(1);
    setLanguage('en');
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    setLanguage('it');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('i testi con segnaposto si compilano', () => {
    expect(format('Servizi di emergenza · {name}', { name: 'Italia' })).toBe(
      'Servizi di emergenza · Italia'
    );
    expect(format('Emergency services · {name}', { name: 'Vietnam' })).toBe(
      'Emergency services · Vietnam'
    );
  });

  it('una chiave mancante non rompe la pagina: torna la chiave', () => {
    expect(t('chiave.inesistente', 'en')).toBe('chiave.inesistente');
  });

  it('il nome della pagina nella testata segue la lingua scelta', () => {
    setLanguage('it');
    expect(renderToStaticMarkup(React.createElement(PageLogo, { page: 'soccorso' }))).toContain(
      'Soccorso'
    );
    setLanguage('en');
    const english = renderToStaticMarkup(React.createElement(PageLogo, { page: 'soccorso' }));
    expect(english).toContain('Emergency');
    expect(english).not.toContain('Soccorso');
  });

  it('anche la testata della HOME resta HAVE2WANT in inglese', () => {
    setLanguage('en');
    const html = renderToStaticMarkup(React.createElement(PageLogo, { page: 'home' }));
    expect(html).toContain('HAVE2WANT');
    expect(html).toContain('PLUS');
  });
});
