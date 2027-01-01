import React from 'react';
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToString } from 'react-dom/server';
import App from '../src/App';
import { H2WProvider } from '../src/lib/h2wContext';
import RotatingDockBar from '../src/components/have2want/RotatingDockBar';

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf-8');

describe('HOME pura: marchio, quattro livelli, nessuna barra delle pagine', () => {
  it('la HOME mostra il marchio HAVE2WANT e i quattro livelli, senza header di pagina', () => {
    const html = renderToString(
      React.createElement(H2WProvider, null, React.createElement(App))
    );

    expect(html).toContain('HAVE2WANT');
    expect(html.match(/<header/g) || []).toHaveLength(0);
    expect(html).toContain('id="home-vertical-levels"');
    for (const level of [0, 1, 2, 3]) {
      expect(html).toContain(`id="btn-level-${level}"`);
    }
    // HOME pura: solo i 4 pulsanti dei livelli verticali, nessuna voce della barra rotante.
    expect(html.match(/id="btn-level-/g) || []).toHaveLength(4);
    expect(html).not.toContain('id="dock-page-');
    expect(html).not.toContain('id="rotating-dock-handle"');
  });

  it('la HOME monta il globo, le due fasce gestuali e la rotaia dei livelli', () => {
    const html = renderToString(
      React.createElement(H2WProvider, null, React.createElement(App))
    );
    const ids = Array.from(html.matchAll(/id="([^"]+)"/g)).map((match) => match[1]);

    const guscio = [
      'home-vertical-levels',
      'btn-level-3',
      'btn-level-2',
      'btn-level-1',
      'btn-level-0',
      'inverted-t-page-home',
      'inverted-t-globo-persistent-layer',
      'inverted-t-band-top',
      'inverted-t-band-bottom',
    ];
    expect(ids.filter((id) => guscio.includes(id))).toEqual(guscio);

    // Arco fotografico in basso: 12 pagine orizzontali + Geopolitico, Mappa 3D, Meteo Live.
    expect(ids).toContain('home-pages-arc-carousel');
    const carte = ids.filter((id) => id.startsWith('home-arc-card-'));
    expect(carte).toHaveLength(15);
    for (const atteso of ['geopolitico', 'mappa_3d', 'meteo_live']) {
      expect(carte).toContain(`home-arc-card-${atteso}`);
    }
  });
});

describe('Barra alta: mai su DefiancePulse e ActionFlow Hub', () => {
  it('l header si monta solo con pannello ricerca aperto e mai sulle pagine immersive', () => {
    const source = read('src/App.jsx');

    expect(source).toContain('const isImmersivePage = horizontalIndex === 4 || horizontalIndex === 12;');
    expect(source).toContain('{showSearchBarPanel && !isImmersivePage && (');
  });

  it('non c e piu il maniglione che richiama la barra in Defiance', () => {
    const source = read('src/App.jsx');

    expect(source).not.toContain('Mostra i comandi');
    expect(source).not.toContain('isVideoHeaderVisible');
  });
});

describe('Barra unica rotante delle pagine interne', () => {
  it('parte chiusa: c e solo la maniglia, non la fila delle voci', () => {
    const html = renderToString(
      React.createElement(RotatingDockBar, {
        items: [
          { id: 'voce-a', label: 'A', icon: null, onClick: () => undefined },
          { id: 'voce-b', label: 'B', icon: null, onClick: () => undefined },
        ],
      })
    );

    expect(html).toContain('id="rotating-dock-handle"');
    expect(html).not.toContain('id="rotating-dock-track"');
    expect(html).toContain('aria-expanded="false"');
  });

  it('ruota da sola e si richiude dopo un periodo di inattivita', () => {
    const source = read('src/components/have2want/RotatingDockBar.tsx');

    expect(source).toContain('setInterval');
    expect(source).toContain('scrollTo');
    expect(source).toContain('hideAfterMs');
    expect(source).toContain('setTimeout');
  });

  it('e montata da App solo fuori dalla HOME pura e dalle pagine immersive', () => {
    const app = read('src/App.jsx');

    expect(app).toContain('<RotatingDockBar');
    expect(app).toMatch(/!isPureHome\s*&&\s*!isImmersivePage\s*&&/);
    expect(app).toContain("const isPureHome = horizontalIndex === HOME_HORIZONTAL_INDEX && verticalLevel === 0;");
    expect(app).toContain('const isImmersivePage = horizontalIndex === 4 || horizontalIndex === 12;');
  });

  it('lo swipe orizzontale cambia pagina da ogni pagina, non solo in HOME', () => {
    const src = read('src/components/have2want/InvertedTPages.tsx');

    expect(src).toContain('id="inverted-t-band-bottom"');
    expect(src).not.toMatch(/isHome\s*&&\s*\(\s*<div\s+id="inverted-t-band-bottom"/);
  });

  it('la barra alta non mostra nomi di pagina', () => {
    const app = read('src/App.jsx');

    expect(app).not.toContain('getHorizontalPage(horizontalIndex).label');
    expect(app).not.toContain('getVerticalLevelDef(verticalLevel).label');
  });

  it('DefiancePulse non mostra la barra delle pagine', () => {
    const hub = read('src/components/have2want/DefiancePulseHub.tsx');

    expect(hub).not.toContain('reveal-video-header');
    expect(hub).not.toContain('Mostra barra rotante pagine');
    expect(hub).toContain('id="btn-pulse-tab-video"');
    expect(hub).toContain('Crea Video Defiance');
  });
});

describe('Pagine interne senza header duplicati', () => {
  it('nessuna pagina monta piu PageHeader', () => {
    for (const file of [
      'src/components/have2want/GlobalMarketplaceView.tsx',
      'src/components/have2want/VetrinaKmZero.tsx',
      'src/components/have2want/MeteoMapView.jsx',
    ]) {
      expect(read(file)).not.toContain('<PageHeader');
    }
  });

  it('i pulsanti del globo che duplicavano voci esistenti sono stati rimossi', () => {
    const globo = read('src/components/have2want/Globo3D.jsx');
    const container = read('src/components/have2want/MapView3DContainer.jsx');

    expect(globo).not.toContain('btn-globe-to-urban-3d');
    expect(globo).not.toContain('btn-globe-toggle-political-layer');
    expect(globo).not.toContain('btn-globe-toggle-weather');
    expect(globo).not.toContain('btn-globe-toggle-tools');
    expect(globo).not.toContain('btn-globe-toggle-fullscreen');
    expect(container).not.toContain('btn-home-tracktrick');
  });
});
