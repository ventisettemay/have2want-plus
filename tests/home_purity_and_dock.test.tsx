import React from 'react';
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToString } from 'react-dom/server';
import App from '../src/App';
import { H2WProvider } from '../src/lib/h2wContext';

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf-8');

const renderApp = () =>
  renderToString(React.createElement(H2WProvider, null, React.createElement(App)));

describe('HOME pulita: barra alta con nome app, globo e meteo solo nella pagina dedicata', () => {
  it('la barra alta e sempre presente con il nome HAVE2WANT PLUS', () => {
    const html = renderApp();

    expect(html.match(/<header/g) || []).toHaveLength(1);
    expect(html).toContain('id="main-app-header"');
    expect(html).toContain('id="btn-brand-home"');
    expect(html).toContain('HAVE2WANT');
    expect(html).toContain('PLUS');
  });

  it('Stato e Pubblica restano a scomparsa: chiusi di default', () => {
    const html = renderApp();

    expect(html).toContain('id="btn-toggle-top-controls"');
    expect(html).not.toContain('id="btn-open-country-selector"');
    expect(html).not.toContain('id="btn-create-listing"');
  });

  it('la HOME mantiene globo persistente e fasce gestuali, senza dock', () => {
    const html = renderApp();
    const ids = Array.from(html.matchAll(/id="([^"]+)"/g)).map((match) => match[1]);

    expect(ids).toContain('inverted-t-page-home');
    expect(ids).toContain('inverted-t-globo-persistent-layer');
    expect(ids).toContain('inverted-t-band-top');
    expect(ids).toContain('inverted-t-band-bottom');
    expect(ids).not.toContain('rotating-dock-handle');
    expect(ids).not.toContain('rotating-dock-track');
  });
});

describe('Nessun dock o barra inferiore extra', () => {
  it('RotatingDockBar non esiste piu nel codice', () => {
    expect(existsSync(resolve(process.cwd(), 'src/components/have2want/RotatingDockBar.tsx'))).toBe(false);
    expect(read('src/App.jsx')).not.toContain('RotatingDockBar');
  });

  it('il dock satelliti non e montato nel livello Meteo', () => {
    const container = read('src/components/have2want/MapView3DContainer.jsx');

    expect(container).not.toContain('OrbitalSatellitesHub');
  });
});

describe('Barra alta: sempre visibile, pannello ricerca a parte', () => {
  it('l header non e condizionato dal pannello ricerca', () => {
    const source = read('src/App.jsx');

    expect(source).toContain('const isImmersivePage = horizontalIndex === 4 || horizontalIndex === 12;');
    expect(source).toContain('{showSearchBarPanel && !isImmersivePage && (');
    expect(source).not.toMatch(/\{showSearchBarPanel\s*&&\s*!isImmersivePage\s*&&\s*\(\s*<header/);
    expect(source).not.toContain('isVideoHeaderVisible');
    expect(source).not.toContain('Mostra i comandi');
  });

  it('la barra alta non mostra nomi di pagina', () => {
    const app = read('src/App.jsx');

    expect(app).not.toContain('getHorizontalPage(horizontalIndex).label');
    expect(app).not.toContain('getVerticalLevelDef(verticalLevel).label');
  });
});

describe('Gergo tecnico satellite rimosso dalla HOME', () => {
  it('la scheda telemetria e il gergo non sono piu nel globo', () => {
    const globo = read('src/components/have2want/Globo3D.jsx');

    expect(globo).not.toContain('Scheda Telemetria');
    expect(globo).not.toContain('NORAD');
    expect(globo).not.toContain('CelesTrak');
    expect(globo).not.toContain('SGP4');
    expect(globo).not.toContain('SDP4');
    expect(globo).not.toContain('Riprova CelesTrak');
    expect(globo).not.toContain('Canale Logico');
    expect(globo).not.toContain('isWeatherMarker');
    expect(globo).not.toContain('getGlobalHubWeatherSnapshots');
  });

  it('i satelliti usano i nomi reali delle pagine', () => {
    const engine = read('src/lib/satelliteModularEngine.ts');

    expect(engine).not.toContain("codeName: 'Landsat 9'");
    expect(engine).not.toContain("codeName: 'GOES-18'");
    expect(engine).not.toContain("codeName: 'NOAA-20'");
    expect(engine).toContain("codeName: 'Meteo'");
    expect(engine).toContain("codeName: 'Km0'");
    expect(engine).toContain("codeName: 'Marketplace'");
    expect(engine).toContain("codeName: 'Chat'");
  });
});

describe('Pagine interne e swipe', () => {
  it('lo swipe orizzontale cambia pagina da ogni pagina, non solo in HOME', () => {
    const src = read('src/components/have2want/InvertedTPages.tsx');

    expect(src).toContain('id="inverted-t-band-bottom"');
    expect(src).not.toMatch(/isHome\s*&&\s*\(\s*<div\s+id="inverted-t-band-bottom"/);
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
