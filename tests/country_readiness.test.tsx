import { describe, expect, it } from 'vitest';
import {
  APP_LANGUAGES,
  CALIBRATED_PRICING_COUNTRIES,
  READINESS_STEPS,
  attackList,
  countryReadiness,
  firstGap,
  gapDistribution,
} from '../src/data/countryReadiness';
import { WORLD_COUNTRIES } from '../src/lib/worldAtlas';
import { COUNTRY_PRICING_CATALOG } from '../src/lib/countryAdvertisingPricing';

describe('Scala dei gradini: cosa manca per primo, Paese per Paese', () => {
  it('ogni Stato dell’atlante ha tutti e sei i gradini, in ordine', () => {
    WORLD_COUNTRIES.forEach((country) => {
      const steps = countryReadiness(country.code);
      expect(steps.map((s) => s.id)).toEqual(READINESS_STEPS.map((s) => s.id));
    });
  });

  it('l’Italia ha lingua e prezzo a posto', () => {
    const steps = countryReadiness('IT');
    expect(steps[0].status).toBe('pronto');
    expect(steps[1].status).toBe('pronto');
    expect(firstGap('IT').id).not.toBe('lingua');
  });

  it('Nigeria, Vietnam e India sono fermi alla lingua', () => {
    ['NG', 'VN', 'IN', 'BR', 'ID'].forEach((code) => {
      const gap = firstGap(code);
      expect(gap.id, code).toBe('lingua');
      expect(gap.status).toBe('assente');
    });
  });

  it('il prezzo locale esiste solo per gli Stati del catalogo', () => {
    const fromCatalog = Object.keys(COUNTRY_PRICING_CATALOG).filter((code) => code !== 'GLOBAL');
    expect([...CALIBRATED_PRICING_COUNTRIES]).toEqual(fromCatalog.sort());
    expect(CALIBRATED_PRICING_COUNTRIES).toContain('IT');
    expect(CALIBRATED_PRICING_COUNTRIES).not.toContain('NG');
    expect(countryReadiness('NG')[1].status).toBe('parziale');
  });

  it('la lingua blocca tutto il resto: una sola lingua disponibile', () => {
    expect([...APP_LANGUAGES]).toEqual(['it']);
    expect(firstGap('US').id).toBe('lingua');
  });

  it('la distribuzione dei blocchi copre tutti gli Stati e non ne perde nessuno', () => {
    const dist = gapDistribution();
    const total = Object.values(dist).reduce((sum, n) => sum + n, 0);
    expect(total).toBe(WORLD_COUNTRIES.length);
    expect(dist.lingua).toBe(WORLD_COUNTRIES.length - 1);
  });

  it('l’ordine di attacco parte dall’Italia e non esclude nessuno', () => {
    const list = attackList();
    expect(list).toHaveLength(WORLD_COUNTRIES.length);
    expect(list[0].code).toBe('IT');
    expect(new Set(list.map((c) => c.code)).size).toBe(WORLD_COUNTRIES.length);
    const firstCore = list.findIndex((c) => c.piGroup === 'core');
    const firstRest = list.findIndex((c) => c.piGroup === 'rest');
    expect(firstCore).toBeGreaterThan(0);
    expect(firstCore).toBeLessThan(firstRest);
  });

  it('ogni voce dell’ordine di attacco dichiara un primo buco reale', () => {
    attackList().forEach((item) => {
      expect(item.gap.detail.length).toBeGreaterThan(10);
      expect(READINESS_STEPS.map((s) => s.id)).toContain(item.gap.id);
    });
  });
});
