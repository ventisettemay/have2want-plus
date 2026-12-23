import { describe, it, expect } from 'vitest';
import { searchGlobalProducts, GLOBAL_PHYSICAL_PRODUCTS } from '../src/lib/globalProductsCatalog';
import { REAL_CATEGORIES_MATRIX } from '../src/categories';

describe('Prodotti del Mondo: artigianato e specialità locali', () => {
  it('espone miele, salumi, biscotti e olio nella categoria Artigianato', () => {
    const artigianato = searchGlobalProducts(undefined, 'artigianato');
    const titoli = artigianato.map((p) => p.title.toLowerCase());

    expect(artigianato.length).toBeGreaterThanOrEqual(4);
    expect(titoli.some((t) => t.includes('miele'))).toBe(true);
    expect(titoli.some((t) => t.includes('salumi'))).toBe(true);
    expect(titoli.some((t) => t.includes('biscotti'))).toBe(true);
    expect(titoli.some((t) => t.includes('olio'))).toBe(true);
  });

  it('ogni referenza artigianale ha SKU, EAN e Part Number', () => {
    for (const p of GLOBAL_PHYSICAL_PRODUCTS.filter((x) => x.category === 'artigianato')) {
      expect(p.sku.length).toBeGreaterThan(0);
      expect(p.ean.length).toBeGreaterThan(0);
      expect(p.partNumber.length).toBeGreaterThan(0);
    }
  });
});

describe('Km 0: fresco di filiera', () => {
  it('include frutta e verdura, carne e pesce', () => {
    const km0 = REAL_CATEGORIES_MATRIX.find((c) => c.key === 'alimentari_km0');
    const chiavi = km0!.subcategories.map((s) => s.key);

    expect(chiavi).toContain('ortofrutta_fresca_stagione');
    expect(chiavi).toContain('carne_salumi_filiera');
    expect(chiavi).toContain('pesce_ittico_locale');
  });
});
