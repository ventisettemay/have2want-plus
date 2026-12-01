import { describe, it, expect } from 'vitest';
import { isCertifiedAirdropUrl, VERIFIED_AIRDROPS, VERIFIED_AIRDROP_DOMAINS } from '../src/components/have2want/ActionFlowAirdrops';

describe('ActionFlowAirdrops — certificazione', () => {
  it('accetta domini ufficiali Pi (https)', () => {
    expect(isCertifiedAirdropUrl('https://developers.minepi.com')).toBe(true);
    expect(isCertifiedAirdropUrl('https://minepi.com/app')).toBe(true);
    expect(isCertifiedAirdropUrl('https://sub.minepi.com/x')).toBe(true);
  });

  it('blocca domini non certificati e http', () => {
    expect(isCertifiedAirdropUrl('https://evil-airdrop.com')).toBe(false);
    expect(isCertifiedAirdropUrl('http://minepi.com')).toBe(false);
    expect(isCertifiedAirdropUrl('not a url')).toBe(false);
    expect(isCertifiedAirdropUrl('')).toBe(false);
  });

  it('solo campagne verificate nel catalogo', () => {
    expect(VERIFIED_AIRDROPS.length).toBeGreaterThan(0);
    expect(VERIFIED_AIRDROPS.every((c) => c.verified === true)).toBe(true);
    expect(VERIFIED_AIRDROPS.every((c) => isCertifiedAirdropUrl(c.url))).toBe(true);
    expect(VERIFIED_AIRDROP_DOMAINS).toContain('minepi.com');
  });
});