import React from 'react';
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToString } from 'react-dom/server';
import App from '../src/App';
import { H2WProvider } from '../src/lib/h2wContext';
import RotatingDockBar from '../src/components/have2want/RotatingDockBar';

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf-8');

describe('HOME pura: marchio, arco delle pagine, nessun selettore laterale', () => {
  const renderHome = () =>
    renderToString(React.createElement(H2WProvider, null, React.createElement(App)));

  // Struttura esatta della HOME, allineata a AI Studio: 15 schede fotografiche
  // (6 pagine, Geopolitico / Mappa 3D / Meteo Live, 6 pagine).
  const HOME_IDS = [
    'home-pages-arc-carousel',
    'home-arc-card-soccorso',
    'home-arc-card-profilo',
    'home-arc-card-pubblicita',
    'home-arc-card-vetrina_pin',
    'home-arc-card-defiance',
    'home-arc-card-chat',
    'home-arc-card-geopolitico',
    'home-arc-card-mappa_3d',
    'home-arc-card-meteo',
    'home-arc-card-marketplace',
    'home-arc-card-km0',
    'home-arc-card-prodotti_mondo',
    'home-arc-card-market_esterni',
    'home-arc-card-tracktrick',
    'home-arc-card-actionflow',
    'home-arc-card-progressione',
    'inverted-t-page-home',
    'inverted-t-globo-persistent-layer',
    'inverted-t-band-top',
    'inverted-t-band-bottom',
  ];

  it('non ha header, mostra il marchio e nessun selettore testuale dei livelli', () => {
    const html = renderHome();

    expect(html).toContain('HAVE2WANT');
    expect(html.match(/<header/g) || []).toHaveLength(0);
    // I quattro livelli si aprono dalle schede in basso, non da etichette laterali sul globo.
    expect(html).not.toContain('home-vertical-levels');
    expect(html.match(/id="btn-level-/g) || []).toHaveLength(0);
  });

  it('struttura esatta: 20 id in quest ordine, 15 schede, nessun comando di troppo', () => {
    const html = renderHome();
    const ids = Array.from(html.matchAll(/id="([^"]+)"/g)).map((match) => match[1]);

    expect(ids).toEqual(HOME_IDS);
  });

  it('niente barra rotante in HOME: le schede sono pulsanti, non voci di lista', () => {
    const html = renderHome();

    expect(html).not.toContain('id="dock-page-');
    expect(html).not.toContain('id="rotating-dock-handle"');
    expect(html).not.toContain('role="listitem"');
  });

  it('ogni scheda ha la sua foto e un nome accessibile', () => {
    const html = renderHome();

    for (const id of ['soccorso', 'chat', 'geopolitico', 'mappa_3d', 'meteo', 'actionflow']) {
      expect(html).toContain(`id="home-arc-card-${id}"`);
    }
    expect(html).toContain('aria-label="Apri Mappa 3D"');
    expect(html).toContain('aria-label="Apri Meteo Live"');
    expect(html).toContain('aria-label="Apri Geopolitico"');
  });

  it('nessuna scheda ricicla la foto di un\'altra pagina', () => {
    const html = renderHome();
    const immagini = Array.from(html.matchAll(/src="([^"]+)"/g)).map((match) => match[1]);

    // 16 schede: se una pagina non ha la sua foto, cade su quella di Km0 e si vede.
    expect(immagini).toHaveLength(16);
    expect(new Set(immagini).size).toBe(16);
  });

  it('la scheda Meteo mostra il radar, non una foto di cibo', () => {
    const sorgente = read('src/components/have2want/HomePagesArcCarousel.tsx');

    expect(sorgente).toContain('meteo: meteoLiveImg,');
    expect(sorgente).not.toContain('meteo_live: meteoLiveImg,');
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
