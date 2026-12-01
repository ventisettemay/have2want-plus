import { describe, it, expect } from 'vitest';
import {
  getAffiliateOffers,
  buildAffiliateLink,
  piCostForFaceValue,
  PI_GIFT_CARD_RATE_EUR,
  AFFILIATE_OFFERS,
} from '../src/config/affiliateConfig';

describe('affiliateConfig', () => {
  it('1 Pi = 0.05 EUR e calcolo costo gift card', () => {
    expect(PI_GIFT_CARD_RATE_EUR).toBe(0.05);
    expect(piCostForFaceValue(25)).toBe(500);
    expect(piCostForFaceValue(10)).toBe(200);
    expect(piCostForFaceValue(0)).toBe(0);
  });

  it('canale external: esclude i non conformi? no, include tutti ordinati per commissione', () => {
    const list = getAffiliateOffers({ countryCode: 'IT', channel: 'external' });
    expect(list.length).toBeGreaterThan(0);
    for (let i = 1; i < list.length; i++) {
      expect(list[i - 1].commissionRate).toBeGreaterThanOrEqual(list[i].commissionRate);
    }
  });

  it('canale pi: solo offerte conformi Pi (gift card in Pi)', () => {
    const list = getAffiliateOffers({ countryCode: 'IT', channel: 'pi' });
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((o) => o.piCompliant)).toBe(true);
    expect(list.every((o) => o.category === 'gift_card_pi')).toBe(true);
  });

  it('geo-localizzazione: offerta solo IT non appare in FR', () => {
    const it = getAffiliateOffers({ countryCode: 'IT', channel: 'external' }).map((o) => o.id);
    const fr = getAffiliateOffers({ countryCode: 'FR', channel: 'external' }).map((o) => o.id);
    expect(it).toContain('tim_ricarica_it');
    expect(fr).not.toContain('tim_ricarica_it');
    // GLOBAL sempre presente
    expect(fr).toContain('ledger_wallet');
  });

  it('buildAffiliateLink aggiunge un solo subId', () => {
    const offer = AFFILIATE_OFFERS.find((o) => o.id === 'ledger_wallet')!;
    const link = buildAffiliateLink(offer, 'tg2');
    expect(link).toContain('subId=tg2');
    // non duplica subId
    expect(link.match(/subId=/g)?.length).toBe(1);
  });

  it('gift card in Pi non ha link esterno', () => {
    const offer = AFFILIATE_OFFERS.find((o) => o.id === 'pi_giftcard_amazon')!;
    expect(buildAffiliateLink(offer, 'wa1')).toBe('pi://giftcard/amazon');
  });
});