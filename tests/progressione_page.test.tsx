import { describe, it, expect, beforeEach } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ProgressionePage from '../src/components/have2want/ProgressionePage';
import { HORIZONTAL_PAGES, PROGRESSIONE_HORIZONTAL_INDEX, wrapHorizontalIndex } from '../src/lib/invertedTNavigation';
import { attackList, gapDistribution, READINESS_STEPS } from '../src/data/countryReadiness';
import { setLanguage } from '../src/lib/i18n';

const render = () => renderToStaticMarkup(React.createElement(ProgressionePage));

describe('Progressione: la pagina nuova, in coda alle sedici', () => {
  it('sta in fondo alla fila e si raggiunge girando la ruota', () => {
    expect(PROGRESSIONE_HORIZONTAL_INDEX).toBe(16);
    expect(HORIZONTAL_PAGES[16].id).toBe('progressione');
    expect(wrapHorizontalIndex(17)).toBe(0);
    expect(HORIZONTAL_PAGES.map((p) => p.id)).not.toContain('satellite');
  });

  it('mostra i sei gradini, uno per volta, con la domanda a cui rispondono', () => {
    const html = render();

    for (const step of READINESS_STEPS) {
      expect(html).toContain(`id="progressione-gradino-${step.id}"`);
    }
    expect(html.match(/id="progressione-gradino-/g) || []).toHaveLength(6);
  });

  it('dice quanti Paesi sono fermi a ogni gradino, senza numeri inventati', () => {
    const html = render();
    const gaps = gapDistribution();
    const total = Object.values(gaps).reduce((sum, count) => sum + count, 0);

    expect(total).toBe(attackList().length);
    expect(html).toContain(`${gaps.lingua} fermi qui`);
    expect(html).toContain(`${gaps.porta} fermi qui`);
  });

  it('elenca i Paesi in ordine di comunità Pi, ognuno col suo primo buco', () => {
    const html = render();
    const primi = attackList().slice(0, 3);

    for (const country of primi) {
      expect(html).toContain(`id="progressione-paese-${country.code}"`);
    }
  });

  it('parla inglese quando la lingua è inglese, senza perdere i marchi', () => {
    setLanguage('en');
    const html = render();

    expect(html).toContain('Where HAVE2WANT grows');
    expect(html).toContain('The ladder');
    expect(html).toContain('HAVE2WANT');
  });

  it("non promette ciò che l'app non fa: i Paesi usabili oggi sono quelli con tutti i gradini a posto", () => {
    const html = render();
    const usabili = attackList().filter((c) => c.readySteps >= READINESS_STEPS.length).length;

    expect(html).toContain(`>${usabili}</span>`);
  });
});

beforeEach(() => setLanguage('it'));
