import { describe, it, expect } from 'vitest';
import {
  HORIZONTAL_PAGES,
  HOME_HORIZONTAL_INDEX,
  VERTICAL_GLOBE_LEVELS,
} from '../src/lib/invertedTNavigation';
import { CONFIRMED_SATELLITES } from '../src/lib/confirmedSatellites';
import { INITIAL_SATELLITES_CATALOG } from '../src/lib/satelliteModularEngine';

const PAGINE_ATTESE = [
  'Soccorso',
  'Profilo & Wallet',
  'Pubblicità',
  'Vetrina PIN',
  'DefiancePulse',
  'Chat & Videochat',
  'HOME',
  'Marketplace',
  'Km0',
  'Prodotti del Mondo',
  'Market Esterni',
  'Track & Trick',
  'ActionFlow Hub',
  'Geopolitico',
  'Mappa 3D',
  'Meteo Live',
];

describe('Contratto fissato: 16 pagine orizzontali e 13 satelliti', () => {
  it('le pagine orizzontali sono esattamente 16, con i nomi e l ordine definiti', () => {
    expect(HORIZONTAL_PAGES).toHaveLength(16);
    expect(HORIZONTAL_PAGES.map((p) => p.label)).toEqual(PAGINE_ATTESE);
    expect(HORIZONTAL_PAGES.map((p) => p.index)).toEqual([...Array(16).keys()]);
    expect(HOME_HORIZONTAL_INDEX).toBe(6);
    expect(HORIZONTAL_PAGES[HOME_HORIZONTAL_INDEX].label).toBe('HOME');
  });

  it('i livelli verticali restano 4 e non entrano nelle pagine orizzontali', () => {
    expect(VERTICAL_GLOBE_LEVELS).toHaveLength(4);
    const ids = HORIZONTAL_PAGES.map((p) => p.id) as string[];
    for (const livello of VERTICAL_GLOBE_LEVELS) {
      expect(ids).not.toContain(livello.id);
    }
  });

  it('i satelliti confermati sono esattamente 13 e comprendono i due mancanti', () => {
    expect(CONFIRMED_SATELLITES).toHaveLength(13);
    const ids = CONFIRMED_SATELLITES.map((s) => s.id);
    expect(ids).toContain('WORLD_PRODUCTS_SAT');
    expect(ids).toContain('TRACKTRICK_SAT');
  });

  it('ogni satellite di pagina esiste nell elenco confermato', () => {
    const confermati = new Set(CONFIRMED_SATELLITES.map((s) => s.id) as string[]);
    for (const pagina of HORIZONTAL_PAGES) {
      if (pagina.satelliteId) expect(confermati.has(pagina.satelliteId)).toBe(true);
    }
  });

  it('il motore orbitale ha gli stessi 13 satelliti dell elenco confermato', () => {
    expect(INITIAL_SATELLITES_CATALOG).toHaveLength(13);
    const daMotore = INITIAL_SATELLITES_CATALOG.map((s) => s.id).sort();
    const daElenco = CONFIRMED_SATELLITES.map((s) => s.id).sort();
    expect(daMotore).toEqual(daElenco);
  });
});
