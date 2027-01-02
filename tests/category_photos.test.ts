import { describe, it, expect } from 'vitest';
import { CATEGORY_PHOTOS, EXTERNAL_MARKET_PHOTOS, getCategoryPhoto, pickPhoto } from '../src/lib/categoryPhotos';
import { REAL_CATEGORIES_MATRIX } from '../src/categories';

describe('Foto per categoria', () => {
  it('ogni categoria e sotto-categoria ha una foto web valida', () => {
    for (const category of REAL_CATEGORIES_MATRIX) {
      expect(getCategoryPhoto(category.key)).toMatch(/^https:\/\/images\.unsplash\.com\//);
      for (const sub of category.subcategories) {
        expect(getCategoryPhoto(sub.key)).toMatch(/^https:\/\/images\.unsplash\.com\//);
      }
    }
  });

  it('non ripete la stessa foto tra categorie diverse', () => {
    const perCategory = REAL_CATEGORIES_MATRIX.map((c) => c.realImage);
    expect(new Set(perCategory).size).toBe(perCategory.length);
  });

  it('le foto delle sotto-categorie non sono tutte identiche alla categoria', () => {
    for (const category of REAL_CATEGORIES_MATRIX) {
      const subs = category.subcategories.map((s) => s.realImage);
      expect(new Set(subs).size).toBeGreaterThan(1);
    }
  });

  it('il pool esterno non contiene duplicati', () => {
    expect(new Set(EXTERNAL_MARKET_PHOTOS).size).toBe(EXTERNAL_MARKET_PHOTOS.length);
  });

  it('pickPhoto è stabile per lo stesso identificativo', () => {
    expect(pickPhoto('ebay_it')).toBe(pickPhoto('ebay_it'));
    expect(EXTERNAL_MARKET_PHOTOS).toContain(pickPhoto('ebay_it'));
  });

  it('gli alias delle produzioni Km 0 puntano a una foto reale', () => {
    for (const alias of [
      'ORTOFRUTTA',
      'FRUTTA',
      'PESCHERIA',
      'CROSTACEI',
      'CASEIFICIO',
      'MACELLERIA',
      'MIELE_OLIO',
      'OLIO_CONSERVE',
      'PANE',
      'OFFERTE_ZONA',
    ]) {
      expect(CATEGORY_PHOTOS[alias]).toMatch(/^(https:\/\/images\.unsplash\.com\/|\/src\/assets\/images\/.+\.jpg$)/);
    }
  });
});
