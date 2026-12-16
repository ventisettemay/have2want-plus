import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { handleWorkerRequest } from '../worker';
import { saveA2uRecord, getA2uRecord, resetA2uStoreForTests } from '../server/a2uStore';
import { reconcileA2uWithdrawal } from '../server/a2uReconciliation';

const SECRET = 'test_secret_blocco3';
const env = { AD_SESSION_SECRET: SECRET, PI_API_KEY: 'pi_test_key' } as any;

function post(path: string, body: unknown, extra: Record<string, string> = {}, e: any = env) {
  return handleWorkerRequest(
    new Request(`https://app.example${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...extra },
      body: JSON.stringify(body),
    }),
    e
  );
}

describe('Ads: sessioni firmate, contatori, impressioni', () => {
  it('firma un token e lo verifica', async () => {
    const tokenRes = await post('/api/ads/session/token', { userId: 'u1', campaignId: 'c1' });
    const { token, expiresAt } = (await tokenRes.json()) as any;
    expect(tokenRes.status).toBe(200);
    expect(expiresAt).toBeGreaterThan(Date.now());

    const verifyRes = await post('/api/ads/session/verify', { token });
    const verified = (await verifyRes.json()) as any;
    expect(verified.valid).toBe(true);
    expect(verified.userId).toBe('u1');
    expect(verified.campaignId).toBe('c1');
  });

  it('rifiuta un token manomesso', async () => {
    const tokenRes = await post('/api/ads/session/token', { userId: 'u1', campaignId: 'c1' });
    const { token } = (await tokenRes.json()) as any;
    const [body, sig] = token.split('.');
    const tampered = `${body}.${sig.slice(0, -2)}xx`;
    const res = await post('/api/ads/session/verify', { token: tampered });
    expect(((await res.json()) as any).valid).toBe(false);
  });

  it('senza AD_SESSION_SECRET risponde 503 e non finge', async () => {
    const res = await post('/api/ads/session/token', { userId: 'u1', campaignId: 'c1' }, {}, {});
    expect(res.status).toBe(503);
    expect(((await res.json()) as any).configured).toBe(false);
  });

  it('incrementa i contatori reali', async () => {
    const inc = await post('/api/ads/counter', { adId: 'ad_1', type: 'impression', delta: 3 });
    expect(inc.status).toBe(200);
    const incBody = (await inc.json()) as any;
    expect(incBody.counters.impressions).toBe(3);

    const read = await handleWorkerRequest(
      new Request('https://app.example/api/ads/counter?adId=ad_1'),
      env
    );
    expect(((await read.json()) as any).counters.impressions).toBe(3);
  });

  it('certifica una impression, deduplica e incrementa il contatore', async () => {
    const tokenRes = await post('/api/ads/session/token', { userId: 'u9', campaignId: 'cmp_9' });
    const { token } = (await tokenRes.json()) as any;
    const payload = {
      campaignId: 'cmp_9',
      userId: 'u9',
      sessionToken: token,
      idempotencyKey: 'imp_key_1',
      nonce: 'n1',
    };
    const first = await post('/api/impressions/certify', payload);
    const firstBody = (await first.json()) as any;
    expect(first.status).toBe(201);
    expect(firstBody.duplicate).toBe(false);
    expect(firstBody.reward).toBe(1);

    const second = await post('/api/impressions/certify', payload);
    const secondBody = (await second.json()) as any;
    expect(second.status).toBe(200);
    expect(secondBody.duplicate).toBe(true);
    expect(secondBody.reward).toBe(0);
  });

  it('rifiuta la certificazione se il token appartiene a un altra campagna', async () => {
    const tokenRes = await post('/api/ads/session/token', { userId: 'u9', campaignId: 'cmp_A' });
    const { token } = (await tokenRes.json()) as any;
    const res = await post('/api/impressions/certify', {
      campaignId: 'cmp_B',
      userId: 'u9',
      sessionToken: token,
      idempotencyKey: 'imp_key_2',
      nonce: 'n2',
    });
    expect(res.status).toBe(403);
  });
});

describe('A2U: store e riconciliazione', () => {
  beforeEach(() => resetA2uStoreForTests());
  afterEach(() => vi.restoreAllMocks());

  const record = {
    paymentId: 'a2u_pay_1',
    uid: 'uid_1',
    txid: 'tx_onchain_1',
    requestedPi: 1,
    netPiSent: 0.99,
    feeDeducted: 0.01,
    destinationAddress: 'GC4QNJHVWYXOJ5ZO3SDCCAITO7IE6VM22CKPPGQJL737AOWUTVLJQE7X',
    status: 'submitted' as const,
    attempts: 1,
    idempotencyKey: 'wth_1',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  it('salva e rilegge il prelievo', async () => {
    await saveA2uRecord(record, {});
    const loaded = await getA2uRecord('a2u_pay_1', {});
    expect(loaded?.uid).toBe('uid_1');
    expect(loaded?.status).toBe('submitted');
  });

  it('rifiuta la riconciliazione di un altro utente', async () => {
    await saveA2uRecord(record, {});
    const result = await reconcileA2uWithdrawal({
      apiKey: 'pi_test_key',
      paymentId: 'a2u_pay_1',
      uid: 'uid_altro',
      env: {},
    });
    expect(result.status).toBe(403);
    expect((result.body as any).code).toBe('A2U_UID_MISMATCH');
  });

  it('segnala un prelievo inesistente', async () => {
    const result = await reconcileA2uWithdrawal({
      apiKey: 'pi_test_key',
      paymentId: 'assente',
      uid: 'uid_1',
      env: {},
    });
    expect(result.status).toBe(404);
    expect((result.body as any).code).toBe('A2U_RECORD_NOT_FOUND');
  });

  it('completa la riconciliazione quando il pagamento e gia on-chain', async () => {
    await saveA2uRecord(record, {});
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ payment: { identifier: 'a2u_pay_1' } }), { status: 200 })
    );
    const result = await reconcileA2uWithdrawal({
      apiKey: 'pi_test_key',
      paymentId: 'a2u_pay_1',
      uid: 'uid_1',
      env: {},
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain('/payments/a2u_pay_1/complete');
    expect(result.status).toBe(200);
    expect((result.body as any).status).toBe('completed');
    const after = await getA2uRecord('a2u_pay_1', {});
    expect(after?.status).toBe('completed');
  });
});
