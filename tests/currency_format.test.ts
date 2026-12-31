import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { formatLocalCurrency } from '../src/lib/formatCurrency';
import { getCountryAdPricingByType, DEFAULT_LAUNCH_COEFFICIENT } from '../src/lib/countryAdvertisingPricing';

function read(rel: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), rel), 'utf-8');
}

describe('Formato valuta unico (Intl it-IT)', () => {
  it('formatta l\'euro con simbolo e separatori italiani', () => {
    const out = formatLocalCurrency(1234.5, 'EUR').replace(/\u00a0/g, ' ');
    expect(out).toContain('€');
    expect(out).toMatch(/1\.?234,50/);
    expect(out).not.toContain('$');
  });

  it('ricade su "importo codice" con valuta non valida, senza USD', () => {
    expect(formatLocalCurrency(12.5, 'NOT_A_CODE')).toBe('12.5 NOT_A_CODE');
  });

  it('Km 0, Bacheca Lavoro e Price Lock usano lo stesso formatter', () => {
    for (const rel of [
      'src/components/have2want/VetrinaKmZero.tsx',
      'src/components/have2want/BachecaLavoroP2P.tsx',
      'src/components/have2want/PriceLockCheckout.tsx',
    ]) {
      const src = read(rel);
      expect(src).toContain('formatLocalCurrency');
      expect(src).not.toContain('toFixed(2)} ${');
    }
  });
});

describe('Coefficiente di lancio senza override dal browser', () => {
  it('countryAdvertisingPricing non legge ne scrive localStorage', () => {
    const src = read('src/lib/countryAdvertisingPricing.ts');
    expect(src).not.toContain('h2w_ad_launch_coefficient_v2');
    expect(src).not.toContain('localStorage');
  });

  it('una scrittura del browser non cambia il coefficiente applicato', () => {
    localStorage.setItem('h2w_ad_launch_coefficient_v2', '0.35');
    const pricing = getCountryAdPricingByType('IT', 'EXTERNAL_GLOBE_PIN', 'WEEKLY');
    expect(pricing.appliedCoefficient).toBe(DEFAULT_LAUNCH_COEFFICIENT);
  });
});
