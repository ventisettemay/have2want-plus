import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  HOME_HORIZONTAL_INDEX,
  HORIZONTAL_PAGES,
  VERTICAL_GLOBE_LEVELS,
  clampHorizontalIndex,
  clampVerticalLevel,
  wrapHorizontalIndex,
  wrapVerticalLevel,
  getHorizontalPage,
  getVerticalLevelDef,
  resolvePageRoute,
  isSafeCoordinates,
  extractSafeCoords,
  resolveSafeGeoContext,
  classifySwipeDirection,
} from '../src/lib/invertedTNavigation';

describe('HAVE2WANT PLUS — Inverted-T (⊥) Navigation Architecture', () => {
  it('defines exact 17 horizontal pages (0..16) with HOME at center index 6', () => {
    expect(HORIZONTAL_PAGES).toHaveLength(17);
    expect(HOME_HORIZONTAL_INDEX).toBe(6);
    expect(HORIZONTAL_PAGES[6].id).toBe('home');

    const expectedOrder = [
      'soccorso',
      'profilo',
      'pubblicita',
      'vetrina_pin',
      'defiance',
      'chat',
      'home',
      'marketplace',
      'km0',
      'prodotti_mondo',
      'market_esterni',
      'tracktrick',
      'actionflow',
      'geopolitico',
      'mappa_3d',
      'meteo',
      'progressione',
    ];
    expect(HORIZONTAL_PAGES.map((p) => p.id)).toEqual(expectedOrder);
  });

  it('defines exact 4 vertical globe levels from bottom (0) to top (+3)', () => {
    expect(VERTICAL_GLOBE_LEVELS).toHaveLength(4);
    expect(VERTICAL_GLOBE_LEVELS.map((l) => [l.level, l.id])).toEqual([
      [0, 'HOME'],
      [1, 'GEOPOLITICO'],
      [2, 'MAPPA'],
      [3, 'METEO'],
    ]);
    expect(clampVerticalLevel(-3)).toBe(0);
    expect(clampVerticalLevel(9)).toBe(3);
    expect(clampHorizontalIndex(-2)).toBe(0);
    expect(clampHorizontalIndex(99)).toBe(16);
    expect(getHorizontalPage(6).id).toBe('home');
    expect(getVerticalLevelDef(3).id).toBe('METEO');
  });

  it('routes every function to its own horizontal page, with no satellite in the middle', () => {
    for (const page of HORIZONTAL_PAGES) {
      const route = resolvePageRoute(page.id);
      expect(route.horizontalIndex).toBeGreaterThanOrEqual(0);
      expect(route.horizontalIndex).toBeLessThanOrEqual(16);
    }

    expect(resolvePageRoute('EMERGENCY').horizontalIndex).toBe(0);
    expect(resolvePageRoute('PROFILO').horizontalIndex).toBe(1);
    expect(resolvePageRoute('CREATOR_ADS').horizontalIndex).toBe(2);
    expect(resolvePageRoute('CREATIVE_STUDIO')).toMatchObject({ horizontalIndex: 2, subTab: 'STUDIO' });
    expect(resolvePageRoute('PUBLISH_STORE').horizontalIndex).toBe(3);
    expect(resolvePageRoute('DEFIANCE_PULSE').horizontalIndex).toBe(4);
    expect(resolvePageRoute('VIDEO_CREATOR')).toMatchObject({ horizontalIndex: 4, subTab: 'VIDEO_CREATOR' });
    expect(resolvePageRoute('CHAT').horizontalIndex).toBe(5);
    expect(resolvePageRoute('GEOPOLITICO').horizontalIndex).toBe(13);
    expect(resolvePageRoute('MAPPA').horizontalIndex).toBe(14);
    expect(resolvePageRoute('METEO').horizontalIndex).toBe(15);
    expect(resolvePageRoute('MARKETPLACE').horizontalIndex).toBe(7);
    expect(resolvePageRoute('KM0').horizontalIndex).toBe(8);
    expect(resolvePageRoute('WORLD_PRODUCTS').horizontalIndex).toBe(9);
    expect(resolvePageRoute('EXTERNAL').horizontalIndex).toBe(10);
    expect(resolvePageRoute('TRACKTRICK').horizontalIndex).toBe(11);
    expect(resolvePageRoute('ACTIONFLOW').horizontalIndex).toBe(12);
    expect(resolvePageRoute('SCONOSCIUTO')).toMatchObject({ horizontalIndex: HOME_HORIZONTAL_INDEX });
  });

  it('keeps no satellite reference in the navigation engine', () => {
    const src = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/invertedTNavigation.ts'), 'utf8');
    expect(src).not.toMatch(/satellite/i);
  });

  it('guards targetCoords against null, NaN, (0,0), and preserves valid coordinates without Roma fallback', () => {
    expect(isSafeCoordinates(null, undefined)).toBe(false);
    expect(isSafeCoordinates(0, 0)).toBe(false);
    expect(isSafeCoordinates(Number.NaN, 12.4)).toBe(false);
    expect(isSafeCoordinates(45.4642, 9.19)).toBe(true);

    expect(extractSafeCoords({ lat: 0, lng: 0 })).toBeNull();
    expect(extractSafeCoords({ lat: 48.8566, lng: 2.3522 })).toEqual({
      lat: 48.8566,
      lng: 2.3522,
    });

    const emptyCtx = resolveSafeGeoContext({
      targetCoords: null,
      selectedCountry: null,
      identifiedZone: null,
    });
    expect(emptyCtx.coords).toBeNull();
    expect(emptyCtx.label).toBe('Territorio non selezionato');

    const validCtx = resolveSafeGeoContext({
      targetCoords: { lat: 35.6762, lng: 139.6503 },
      selectedCountry: { code: 'JP', name: 'Giappone', capital: 'Tokyo', timezone: 'Asia/Tokyo' },
    });
    expect(validCtx.coords).toEqual({ lat: 35.6762, lng: 139.6503 });
    expect(validCtx.countryCode).toBe('JP');
    expect(validCtx.timezone).toBe('Asia/Tokyo');
  });

  it('classifies swipe directions accurately without triggering on short or diagonal noise', () => {
    expect(classifySwipeDirection(-90, 12)).toBe('LEFT');
    expect(classifySwipeDirection(90, -10)).toBe('RIGHT');
    expect(classifySwipeDirection(8, -80)).toBe('UP');
    expect(classifySwipeDirection(-5, 80)).toBe('DOWN');
    expect(classifySwipeDirection(20, 10)).toBeNull();
    expect(classifySwipeDirection(60, 58)).toBeNull();
  });

  it('keeps a single persistent <Globo3D instance and renders all the structural containers without legacy footer/top scroll bar', () => {
    const mapSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/have2want/MapView3DContainer.jsx'),
      'utf8'
    );
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.jsx'), 'utf8');

    const globoMounts = mapSrc.match(/<Globo3D\s+listings=/g) || [];
    expect(globoMounts).toHaveLength(1);

    const expectedContainers = [
      'inverted-t-page-soccorso',
      'inverted-t-page-vetrina-pin',
      'inverted-t-page-pubblicita',
      'inverted-t-page-defiance',
      'inverted-t-page-chat',
      'inverted-t-page-home',
      'inverted-t-level-mappa',
      'inverted-t-level-meteo',
      'inverted-t-page-marketplace',
      'inverted-t-page-market-esterni',
      'inverted-t-page-km0',
      'inverted-t-page-actionflow',
      'inverted-t-page-profilo',
      'inverted-t-page-progressione',
      'inverted-t-globo-persistent-layer',
    ];
    for (const id of expectedContainers) {
      expect(mapSrc).toContain(`id="${id}"`);
    }

    expect(mapSrc).not.toContain('id="main-app-footer"');
    expect(appSrc).not.toContain('id="unified-horizontal-scroll-bar"');
    expect(appSrc).not.toContain('id="btn-toggle-autoscroll"');
  });

  it('wraps horizontal pages (continuous pie 0..16) and vertical globe levels (continuous wheel 0..3)', () => {
    expect(wrapHorizontalIndex(-1)).toBe(16);
    expect(wrapHorizontalIndex(17)).toBe(0);
    expect(wrapHorizontalIndex(5)).toBe(5);
    expect(getHorizontalPage(-1).id).toBe('progressione');
    expect(getHorizontalPage(17).id).toBe('soccorso');

    expect(wrapVerticalLevel(-1)).toBe(3);
    expect(wrapVerticalLevel(4)).toBe(0);
    expect(getVerticalLevelDef(4 as any).id).toBe('HOME');
  });

  it('keeps continuous ring overlay without dead-end disabled flags and unifies VENDO/SCAMBIO/CERCO inside GlobalMarketplaceView', () => {
    const pagesSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/have2want/InvertedTPages.tsx'),
      'utf8'
    );
    const mapSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/have2want/MapView3DContainer.jsx'),
      'utf8'
    );
    const marketSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/have2want/GlobalMarketplaceView.tsx'),
      'utf8'
    );
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.jsx'), 'utf8');

    expect(pagesSrc).toContain('wrapHorizontalIndex');
    expect(pagesSrc).toContain('wrapVerticalLevel');
    expect(pagesSrc).not.toContain('atStart = horizontalIndex <= 0');
    expect(pagesSrc).not.toContain('atEnd = horizontalIndex >= HORIZONTAL_PAGES.length - 1');

    expect(mapSrc).toContain('wrapHorizontalIndex');
    expect(mapSrc).toContain('wrapVerticalLevel');
    expect(mapSrc).toContain('setVertical(0)');

    expect(marketSrc).toContain('ANNUNCI_P2P');
    expect(marketSrc).toContain('ListingDetailModal');
    expect(marketSrc).toContain('TerritorialAdBanner');

    expect(pagesSrc).not.toContain('id="inverted-t-hud"');
    expect(pagesSrc).not.toContain('isClassicMode');
    // HOME puro: nessun rail, nessuna barra. La navigazione vive nel dock delle pagine interne.
    expect(pagesSrc).not.toContain('id="inverted-t-vertical-rail"');
    expect(appSrc).toContain('RotatingDockBar');

    expect(appSrc).toContain('HOME');
    expect(appSrc).not.toContain('HomeFeedView');
    expect(appSrc).not.toContain('ClassicEssentialView');
    expect(appSrc).not.toContain('DedicatedCategoryPage');
    // L'etichetta del selettore Stato vive nel dizionario multilingue.
    expect(appSrc).toMatch(/SCEGLI STATO|header\.pickCountry/);
    expect(appSrc).toContain('w-full flex-1 min-h-0 relative overflow-hidden flex flex-col');
  });
});
