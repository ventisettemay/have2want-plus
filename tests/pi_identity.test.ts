/**
 * SEC_03 / SEC_04 — identità Pi verificata e sessioni legate all'utente.
 * Nessuna chiamata di rete reale: fetch è mockato su /v2/me.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { authenticateRequest, resetAuthCacheForTests } from '../server/adSecurity';
import {
  createCampaign,
  addCreative,
  certifyImpression,
  createSessionToken,
} from '../server/adService';
import { resetForTests } from '../server/adStore';
import { resetMemoryIdempotencyForTests } from '../server/idempotencyStore';
import { normalizePiFirebaseUid } from '../server/firebaseAuthToken';
import type { CertifyImpressionInput, CreateCampaignInput } from '../server/adTypes';

function req(token?: string) {
  return {
    headers: token ? { authorization: `Bearer ${token}` } : {},
    ip: '10.0.0.1',
  } as any;
}

function mockMe(uid: string | null, status = 200) {
  const fetchMock = vi.fn(async () =>
    new Response(JSON.stringify(uid ? { uid, username: 'pioneer' } : {}), { status })
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function campaignInput(overrides: Partial<CreateCampaignInput> = {}): CreateCampaignInput {
  return {
    advertiserId: 'adv_pi_001',
    advertiserUsername: '@adv_pi_001',
    title: 'Campagna identità',
    description: 'Test identità Pi',
    budgetTotal: 1000,
    costPerImpression: 10,
    rewardPercentToUser: 30,
    startDate: Date.now() - 1000,
    endDate: Date.now() + 86400000,
    countryCode: 'IT',
    targeting: { countryCode: 'IT' },
    dailyBudget: 100,
    maxImpressionsPerUserPerDay: 5,
    minVisibilityDurationMs: 2000,
    idempotencyKey: `camp_${Math.random().toString(36).slice(2)}`,
    ...overrides,
  };
}

describe('SEC_04 — identità Pi verificata', () => {
  beforeEach(() => {
    resetAuthCacheForTests();
    resetMemoryIdempotencyForTests();
    resetForTests();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    resetAuthCacheForTests();
  });

  it('token Pi valido: identità normalizzata come Firebase', async () => {
    const fetchMock = mockMe('Pioneer_ABC-123');
    const result = await authenticateRequest(req('valid_token_001'));

    expect(result.authenticated).toBe(true);
    expect(result.userId).toBe(normalizePiFirebaseUid('Pioneer_ABC-123'));
    expect(result.tokenType).toBe('pi_bearer');
    expect(result.role).toBe('user');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as any;
    expect(String(url)).toBe('https://api.minepi.com/v2/me');
    expect((init as any).headers.Authorization).toBe('Bearer valid_token_001');
  });

  it('token Pi invalido: rifiutato e nessuna identità', async () => {
    mockMe(null, 401);
    const result = await authenticateRequest(req('invalid_token'));

    expect(result.authenticated).toBe(false);
    expect(result.userId).toBeUndefined();
    expect(result.error).toContain('rifiutato');
  });

  it('token scaduto o revocato: rifiutato', async () => {
    mockMe(null, 403);
    const result = await authenticateRequest(req('expired_token'));
    expect(result.authenticated).toBe(false);
    expect(result.error).toContain('rifiutato');
  });

  it('risposta senza uid: rifiutata', async () => {
    mockMe(null, 200);
    const result = await authenticateRequest(req('no_uid_token'));
    expect(result.authenticated).toBe(false);
    expect(result.error).toContain('priva di uid');
  });

  it('indisponibilità API Pi: fail-closed', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new Error('network down');
    }));
    const result = await authenticateRequest(req('any_token'));
    expect(result.authenticated).toBe(false);
    expect(result.error).toContain('non disponibile');
  });

  it('cache 60s per token e isolamento tra token diversi', async () => {
    const fetchMock = mockMe('cache_uid');
    await authenticateRequest(req('token_cache_a'));
    await authenticateRequest(req('token_cache_a'));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await authenticateRequest(req('token_cache_b'));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('il token non compare nei messaggi di errore', async () => {
    mockMe(null, 401);
    const secret = 'super_secret_access_token_value';
    const result = await authenticateRequest(req(secret));
    expect(result.error || '').not.toContain(secret);
  });

  it('nessuna autenticazione senza credenziali', async () => {
    const result = await authenticateRequest(req());
    expect(result.authenticated).toBe(false);
  });
});

describe('SEC_03 — sessioni legate all\'identità', () => {
  beforeEach(() => {
    resetMemoryIdempotencyForTests();
    resetForTests();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  async function setup() {
    const { campaign } = await createCampaign(campaignInput());
    const creative = await addCreative(campaign.id, { type: 'banner' });
    return { campaign, creative };
  }

  function baseInput(campaignId: string, creativeId: string, userId: string): CertifyImpressionInput {
    const session = createSessionToken({ userId, campaignId });
    return {
      campaignId,
      creativeId,
      userId,
      sessionToken: session.token,
      sessionSignature: session.signature,
      nonce: session.nonce,
      idempotencyKey: `imp_${Math.random().toString(36).slice(2)}`,
      visibilityDurationMs: 3000,
    };
  }

  it('sessione appartenente a un altro utente: rifiutata', async () => {
    const { campaign, creative } = await setup();
    const input = baseInput(campaign.id, creative.id, 'user_owner');
    input.userId = 'user_intruder';

    const result = await certifyImpression(input);
    expect(result.error).toContain('altro utente');
  });

  it('sessione di un\'altra campagna: rifiutata', async () => {
    const { campaign, creative } = await setup();
    const input = baseInput(campaign.id, creative.id, 'user_camp');
    input.campaignId = 'campagna_diversa';

    const result = await certifyImpression(input);
    expect(result.error).toContain('non valida per questa campagna');
  });

  it('certificazione anonima (senza sessione): rifiutata', async () => {
    const { campaign, creative } = await setup();
    const input = baseInput(campaign.id, creative.id, 'user_anon');
    input.sessionToken = '';
    input.sessionSignature = '';

    const result = await certifyImpression(input);
    expect(result.error).toContain('sessione non valida');
  });

  it('firma manomessa: rifiutata', async () => {
    const { campaign, creative } = await setup();
    const input = baseInput(campaign.id, creative.id, 'user_tamper');
    input.sessionSignature = 'firma_falsa';

    const result = await certifyImpression(input);
    expect(result.error).toContain('sessione non valida');
  });

  it('doppia elaborazione: una sola impressione e un solo addebito', async () => {
    const { campaign, creative } = await setup();
    const input = baseInput(campaign.id, creative.id, 'user_double');

    const first = await certifyImpression(input);
    const second = await certifyImpression(input);

    expect(first.error).toBeUndefined();
    expect(second.duplicate).toBe(true);
    expect(second.impression.id).toBe(first.impression.id);
  });
});
