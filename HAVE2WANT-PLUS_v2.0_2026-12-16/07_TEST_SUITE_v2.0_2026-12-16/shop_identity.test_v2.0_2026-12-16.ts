import { describe, it, expect } from 'vitest';
import { buildShopId, normalizeShopOwnerUid } from '../src/lib/shopIdentity';

const SHOP_ID_RULE = /^[A-Za-z0-9_-]{1,128}$/;

describe('Identità del negozio: un id stabile per esercente', () => {
  it('produce lo stesso id per lo stesso uid, sempre', () => {
    const uid = 'pi_7f3a91';
    expect(buildShopId(uid)).toBe(buildShopId(uid));
    expect(buildShopId(uid)).toBe('shop_pi_7f3a91');
  });

  it('rispetta il formato richiesto dalle regole Firestore', () => {
    ['pi_123', 'UID-ABC', '@MarioRossi', 'a'.repeat(64)].forEach((uid) => {
      const id = buildShopId(uid);
      expect(id).not.toBe('');
      expect(SHOP_ID_RULE.test(id)).toBe(true);
      expect(id.length).toBeLessThanOrEqual(128);
    });
  });

  it('uid diversi non collidono', () => {
    const a = buildShopId('pi_111');
    const b = buildShopId('pi_222');
    expect(a).not.toBe(b);
  });

  it('rifiuta uid vuoti o non validi senza inventare id', () => {
    expect(buildShopId('')).toBe('');
    expect(buildShopId('   ')).toBe('');
    expect(buildShopId('___')).toBe('');
    expect(buildShopId(null as unknown as string)).toBe('');
  });

  it('normalizza maiuscole, simboli e prefisso @', () => {
    expect(normalizeShopOwnerUid('@Mario.Rossi')).toBe('mario_rossi');
    expect(buildShopId('@Mario.Rossi')).toBe('shop_mario_rossi');
  });
});
