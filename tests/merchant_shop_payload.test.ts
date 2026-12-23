import { describe, it, expect } from 'vitest';
import {
  buildMerchantShopPayload,
  categoryLabelFor,
} from '../src/lib/merchantShopPayload';
import { buildShopId } from '../src/lib/shopIdentity';

const baseInput = {
  uid: 'pi_abc123',
  name: 'Bottega del Gusto',
  category: 'ristorazione',
  city: 'Milano',
  region: 'Lombardia',
  countryCode: 'IT',
  lat: 45.46,
  lng: 9.19,
  description: 'Cucina tradizionale a chilometro zero.',
  hours: 'Lun-Sab 09:00-19:00',
  phone: '0212345678',
  website: 'https://esempio.it',
};

const SHOP_RULE_KEYS = ['id', 'ownerUid', 'name'];

describe('Payload scheda esercente gratuita', () => {
  it('contiene i campi obbligatori delle regole Firestore', () => {
    const payload = buildMerchantShopPayload(baseInput);
    expect(payload).not.toBeNull();
    expect(SHOP_RULE_KEYS.filter((k) => k !== 'ownerUid').every((k) => k in payload!)).toBe(true);
    expect(payload!.name).toBe('Bottega del Gusto');
    expect(payload!.id).toBe(buildShopId(baseInput.uid));
  });

  it('non contiene campi pubblicitari: la campagna è un passo separato', () => {
    const payload = buildMerchantShopPayload(baseInput)!;
    expect(payload.hasAd).toBe(false);
    expect(payload.isAd).toBe(false);
    ['adHeadline', 'adPlacementType', 'paidPricePi', 'listPricePi', 'txId', 'expiresAt', 'promo'].forEach(
      (key) => expect(key in payload).toBe(false)
    );
  });

  it('due registrazioni dello stesso esercente danno lo stesso documento', () => {
    const first = buildMerchantShopPayload(baseInput)!;
    const second = buildMerchantShopPayload({ ...baseInput, description: 'Testo aggiornato' })!;
    expect(first.id).toBe(second.id);
  });

  it('scarta dati incompleti invece di scrivere una scheda rotta', () => {
    expect(buildMerchantShopPayload({ ...baseInput, name: '   ' })).toBeNull();
    expect(buildMerchantShopPayload({ ...baseInput, description: '' })).toBeNull();
    expect(buildMerchantShopPayload({ ...baseInput, uid: '' })).toBeNull();
    expect(buildMerchantShopPayload({ ...baseInput, lat: Number.NaN })).toBeNull();
  });

  it('non lascia campi vuoti nel documento', () => {
    const payload = buildMerchantShopPayload({ ...baseInput, phone: '', website: '' })!;
    expect('phone' in payload).toBe(false);
    expect('website' in payload).toBe(false);
  });

  it('etichetta di categoria coerente', () => {
    expect(categoryLabelFor('tecnologia')).toBe('Informatica');
    expect(categoryLabelFor('sconosciuta')).toBe('Artigianato & Servizi');
  });
});
