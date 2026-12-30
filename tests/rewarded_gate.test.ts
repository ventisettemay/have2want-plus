import { describe, it, expect } from 'vitest';
import { runGateOnce, type GateDeps } from '../src/lib/rewardedGate';

function deps(overrides: Partial<GateDeps> = {}): GateDeps {
  return {
    now: () => 0,
    sleep: async () => {},
    isCancelled: () => false,
    isHidden: () => false,
    ...overrides,
  };
}

describe('Gate video — deve bloccare senza spot completato', () => {
  it('Pi Ads con AD_REWARDED sblocca', async () => {
    const res = await runGateOnce(deps({ showPiAds: async () => 'AD_REWARDED' }));
    expect(res.completed).toBe(true);
    expect(res.provider).toBe('PI_ADS');
    expect(res.reason).toBe('pi_ads_rewarded');
  });

  it('Pi Ads con AD_CLOSED non sblocca', async () => {
    const res = await runGateOnce(deps({ showPiAds: async () => 'AD_CLOSED' }));
    expect(res.completed).toBe(false);
    expect(res.reason).toBe('ad_closed');
  });

  it('Pi Ads in timeout non sblocca', async () => {
    const res = await runGateOnce(
      deps({ showPiAds: () => new Promise<string | undefined>(() => {}) })
    );
    expect(res.completed).toBe(false);
    expect(res.reason).toBe('pi_ads_timeout');
  });

  it('Pi Ads con esito sconosciuto non sblocca', async () => {
    const res = await runGateOnce(deps({ showPiAds: async () => 'AD_SOMETHING' }));
    expect(res.completed).toBe(false);
    expect(res.reason).toBe('pi_ads_error');
  });

  it('Pi Ads in errore ricade sullo spot interno, che sblocca solo se completato', async () => {
    const res = await runGateOnce(
      deps({
        showPiAds: async () => {
          throw new Error('sdk');
        },
      })
    );
    expect(res.completed).toBe(true);
    expect(res.provider).toBe('H2W_INTERNAL');
    expect(res.reason).toBe('internal_spot_completed');
  });

  it('senza Pi Ads lo spot interno completato sblocca', async () => {
    const res = await runGateOnce(deps());
    expect(res.completed).toBe(true);
    expect(res.reason).toBe('internal_spot_completed');
  });

  it('spot interno annullato non sblocca', async () => {
    const res = await runGateOnce(deps({ isCancelled: () => true }));
    expect(res.completed).toBe(false);
    expect(res.reason).toBe('cancelled');
  });

  it('scheda nascosta durante lo spot interno non sblocca', async () => {
    const res = await runGateOnce(deps({ isHidden: () => true }));
    expect(res.completed).toBe(false);
    expect(res.reason).toBe('hidden');
  });

  it('nessun percorso restituisce completed true senza una visione completata', async () => {
    const outcomes = ['AD_CLOSED', 'AD_SOMETHING', undefined];
    for (const outcome of outcomes) {
      const res = await runGateOnce(deps({ showPiAds: async () => outcome }));
      expect(res.completed).toBe(false);
    }
  });
});
