import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  HOME_HORIZONTAL_INDEX,
  HORIZONTAL_PAGES,
  getHorizontalPage,
  resolveSatelliteToInvertedT,
} from '../src/lib/invertedTNavigation';

const read = (relativePath: string) =>
  fs.readFileSync(path.resolve(process.cwd(), relativePath), 'utf8');

describe('Track & Trick come pagina autonoma', () => {
  it('occupa la posizione 11, tra Market esterni e ActionFlow Hub', () => {
    expect(HORIZONTAL_PAGES).toHaveLength(13);
    expect(getHorizontalPage(7).id).toBe('marketplace');
    expect(getHorizontalPage(9).id).toBe('prodotti_mondo');
    expect(getHorizontalPage(10).id).toBe('market_esterni');
    expect(getHorizontalPage(11).id).toBe('tracktrick');
    expect(getHorizontalPage(12).id).toBe('actionflow');
    expect(getHorizontalPage(11).label).toBe('Track & Trick');
    expect(HOME_HORIZONTAL_INDEX).toBe(6);
  });

  it('ha una identità grafica propria, distinta dal verde di HOME', () => {
    const page = getHorizontalPage(11);
    expect(page.accentColor).toBe('#fbbf24');
    expect(page.accentColor).not.toBe(getHorizontalPage(HOME_HORIZONTAL_INDEX).accentColor);
    expect(page.satelliteId).toBe('TRACKTRICK_SAT');
    expect(resolveSatelliteToInvertedT('TRACKTRICK_SAT')).toMatchObject({
      horizontalIndex: 11,
      satelliteChannel: 'TRACKTRICK',
    });
  });

  it('è montata in un contenitore di pagina dedicato dentro il motore di navigazione', () => {
    const container = read('src/components/have2want/MapView3DContainer.jsx');
    expect(container).toContain('id="inverted-t-page-tracktrick"');
    expect(container).toContain("import TrackTrickPage from './TrackTrickPage';");
    expect(container).toMatch(/visitedPages\.has\(11\)[\s\S]{0,400}TrackTrickPage/);
    expect(container).toContain("className={horizontalIndex === 11 ?");
  });

  it('non copre la HOME pura: nessun pulsante al livello 0 del globo', () => {
    const container = read('src/components/have2want/MapView3DContainer.jsx');
    expect(container).toContain('id="btn-home-tracktrick"');
    expect(container).toMatch(
      /horizontalIndex === HOME_HORIZONTAL_INDEX && verticalLevel > 0[\s\S]{0,600}setHorizontal\(11\)/
    );
    expect(container).not.toMatch(
      /horizontalIndex === HOME_HORIZONTAL_INDEX && verticalLevel === 0[\s\S]{0,600}setHorizontal\(11\)/
    );
  });

  it('non duplica il pulsante in testata: la pagina resta raggiungibile dalla navigazione', () => {
    const app = read('src/App.jsx');
    expect(app).not.toContain('id="btn-header-tracktrick"');
    expect(app).not.toContain('showTrackTrickPage');
    expect(app).not.toContain('setShowTrackTrickPage');
    const container = read('src/components/have2want/MapView3DContainer.jsx');
    expect(container).toContain('id="btn-home-tracktrick"');
  });

  it('la pagina ha intestazione e accento propri, senza duplicare il componente', () => {
    const page = read('src/components/have2want/TrackTrickPage.tsx');
    expect(page).toContain('data-page="tracktrick"');
    expect(page).toContain('#fbbf24');
    expect(page).not.toContain('#00ff66');
    const mounts = read('src/components/have2want/MapView3DContainer.jsx').split('<TrackTrickPage').length - 1;
    expect(mounts).toBe(1);
  });

  it('la pagina resta collegata ai due Market senza duplicare le rotte', () => {
    const container = read('src/components/have2want/MapView3DContainer.jsx');
    expect(container).toMatch(/onOpenLocalMarket=\{\(\) => setHorizontal\(7\)\}/);
    expect(container).toMatch(/onOpenExternalMarket=\{\(\) => setHorizontal\(10\)\}/);
  });

  it('la flotta degli 11 satelliti non è più orfana: è collegata al livello METEO', () => {
    const container = read('src/components/have2want/MapView3DContainer.jsx');
    expect(container).toContain("import OrbitalSatellitesHub from './OrbitalSatellitesHub';");
    expect(container).toMatch(/id="inverted-t-level-meteo"[\s\S]{0,2000}<OrbitalSatellitesHub/);
  });
});
