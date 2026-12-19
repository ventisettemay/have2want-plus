import { describe, it, expect } from 'vitest';
import { randomHex, secureId, secureRandomInt, secureUuid, shuffleInPlace } from '../src/lib/secureId';
import { randomHex as serverRandomHex, secureId as serverSecureId, shuffleInPlace as serverShuffle } from '../server/secureId';

describe('secureId (client)', () => {
  it('genera hex della lunghezza richiesta', () => {
    expect(randomHex(4)).toMatch(/^[0-9a-f]{8}$/);
    expect(randomHex(16)).toMatch(/^[0-9a-f]{32}$/);
  });

  it('genera ID con prefisso e suffisso casuale', () => {
    const id = secureId('ord');
    expect(id).toMatch(/^ord_\d+_[0-9a-f]{12}$/);
  });

  it('non ripete gli ID', () => {
    const ids = new Set(Array.from({ length: 200 }, () => secureId('x')));
    expect(ids.size).toBe(200);
  });

  it('secureRandomInt resta nel range', () => {
    for (let i = 0; i < 200; i += 1) {
      const value = secureRandomInt(10);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(10);
    }
  });

  it('secureRandomInt rifiuta range non validi', () => {
    expect(() => secureRandomInt(0)).toThrow();
    expect(() => secureRandomInt(-3)).toThrow();
    expect(() => secureRandomInt(1.5)).toThrow();
  });

  it('secureUuid produce un UUID v4', () => {
    expect(secureUuid()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it('shuffleInPlace è una permutazione', () => {
    const source = Array.from({ length: 20 }, (_, i) => i);
    const shuffled = shuffleInPlace([...source]);
    expect([...shuffled].sort((a, b) => a - b)).toEqual(source);
  });
});

describe('secureId (server)', () => {
  it('genera hex e ID con prefisso', () => {
    expect(serverRandomHex(3)).toMatch(/^[0-9a-f]{6}$/);
    expect(serverSecureId('msg')).toMatch(/^msg_\d+_[0-9a-f]{12}$/);
  });

  it('shuffleInPlace è una permutazione', () => {
    const source = Array.from({ length: 15 }, (_, i) => i);
    const shuffled = serverShuffle([...source]);
    expect([...shuffled].sort((a, b) => a - b)).toEqual(source);
  });
});
