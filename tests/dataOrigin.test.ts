import { describe, it, expect } from 'vitest';
import {
  resolveDataOrigin,
  isDemoRecord,
  getKycStatus,
  canDisplayAsVerified,
} from '../src/lib/dataOrigin';
import { CURRENT_PIONEER, INITIAL_CITIZENS, INITIAL_SHOPS, INITIAL_LISTINGS } from '../src/data';

describe('Distinzione tra dati dimostrativi e reali', () => {
  it('marca come dimostrativi tutti i dati seed, senza rimuoverli', () => {
    expect(INITIAL_CITIZENS.length).toBeGreaterThan(0);
    expect(INITIAL_SHOPS.length).toBeGreaterThan(0);
    expect(INITIAL_LISTINGS.length).toBe(33);
    for (const record of [...INITIAL_CITIZENS, ...INITIAL_SHOPS, ...INITIAL_LISTINGS]) {
      expect(isDemoRecord(record)).toBe(true);
    }
    expect(resolveDataOrigin(CURRENT_PIONEER)).toBe('demo');
  });

  it('non interpreta un flag KYC dimostrativo come verifica reale', () => {
    const demoShop = INITIAL_SHOPS.find((shop) => (shop as any).isKYCVerified === true);
    expect(demoShop).toBeTruthy();
    const status = getKycStatus(demoShop);
    expect(status.verified).toBe(false);
    expect(status.origin).toBe('demo');
    expect(status.label).toBe('Dato dimostrativo');
    expect(canDisplayAsVerified(demoShop)).toBe(false);
  });

  it('non considera verificato un profilo dimostrativo con verifiedKYC', () => {
    const status = getKycStatus(CURRENT_PIONEER);
    expect(status.verified).toBe(false);
    expect(status.reason).toContain('dimostrativo');
  });

  it('considera verificata solo un identità reale con prova datata', () => {
    const real = { dataOrigin: 'real', kycVerifiedAt: '2026-03-04T10:00:00.000Z' };
    const status = getKycStatus(real);
    expect(status.verified).toBe(true);
    expect(status.label).toBe('Identità verificata su Pi');
    expect(status.reason).toContain('2026-03-04');
  });

  it('rifiuta una verifica dichiarata senza prova, anche su record reale', () => {
    const declaredOnly = { dataOrigin: 'real', isKYCVerified: true, verifiedKYC: true };
    const status = getKycStatus(declaredOnly);
    expect(status.verified).toBe(false);
    expect(status.reason).toContain('priva di prova');
  });

  it('tratta come dimostrativo un record sconosciuto o nullo', () => {
    expect(resolveDataOrigin(null)).toBe('demo');
    expect(getKycStatus(undefined).verified).toBe(false);
    expect(resolveDataOrigin({})).toBe('demo');
  });

  it('riconosce come reale un annuncio P2P marcato REAL_P2P', () => {
    expect(resolveDataOrigin({ originType: 'REAL_P2P' })).toBe('real');
    expect(resolveDataOrigin({ originType: 'SAMPLE' })).toBe('demo');
  });
});
