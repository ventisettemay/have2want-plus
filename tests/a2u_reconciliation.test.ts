import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  getA2uRecord,
  saveA2uRecord,
  resetA2uStoreForTests,
  type A2uWithdrawalRecord,
} from '../server/a2uStore';
import { PI_MAX_FEE_STROOPS, completeA2uPayment } from '../server/piA2uService';
import { handleWorkerRequest } from '../worker';
import {
  resolveA2uStatusFromPayout,
  shouldRefundPoints,
  persistA2uOutcome,
  reconcileA2uWithdrawal,
  reconcilePendingA2uForUid,
} from '../server/a2uReconciliation';

function makeRecord(overrides: Partial<A2uWithdrawalRecord> = {}): A2uWithdrawalRecord {
  return {
    paymentId: 'a2u_pay_1',
    uid: 'uid_1',
    txid: 'tx_onchain_1',
    requestedPi: 1,
    netPiSent: 0.99,
    feeDeducted: 0.01,
    destinationAddress: 'GC4QNJHVWYXOJ5ZO3SDCCAITO7IE6VM22CKPPGQJL737AOWUTVLJQE7X',
    status: 'submitted',
    idempotencyKey: 'wth_1',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    attempts: 1,
    lastError: null,
    stage: 'horizon_submitted:42',
    ...overrides,
  };
}

describe('A2U: stati e regola di rimborso', () => {
  it('mappa il risultato del payout sugli stati espliciti', () => {
    expect(
      resolveA2uStatusFromPayout({
        status: 200,
        createdRemotePayment: true,
        body: { completed: true, txHash: 'tx1' },
      })
    ).toBe('completed');

    expect(
      resolveA2uStatusFromPayout({
        status: 502,
        createdRemotePayment: true,
        body: { stage: 'pi_payment_complete_failed', txHash: 'tx1' },
      })
    ).toBe('reconciliation_required');

    expect(
      resolveA2uStatusFromPayout({
        status: 502,
        createdRemotePayment: true,
        body: { stage: 'horizon_submit_failed' },
      })
    ).toBe('failed');

    expect(
      resolveA2uStatusFromPayout({
        status: 409,
        createdRemotePayment: false,
        body: { stage: 'missing_pi_destination_address' },
      })
    ).toBe('failed');
  });

  it('non rimborsa i punti quando esiste una transazione on-chain', () => {
    expect(
      shouldRefundPoints({ status: 502, createdRemotePayment: true, body: { txHash: 'tx1' } })
    ).toBe(false);
    expect(
      shouldRefundPoints({ status: 502, createdRemotePayment: true, body: { txHash: '' } })
    ).toBe(true);
    expect(shouldRefundPoints({ status: 400, createdRemotePayment: false, body: {} })).toBe(true);
  });

  it('persiste paymentId, txid, importo e stato', async () => {
    const record = await persistA2uOutcome(
      {
        paymentId: 'a2u_pay_2',
        uid: 'uid_2',
        requestedPi: 2,
        netPiSent: 1.99,
        feeDeducted: 0.01,
        destinationAddress: 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF',
        idempotencyKey: 'wth_2',
      },
      { status: 502, createdRemotePayment: true, body: { txHash: 'tx_onchain_2', stage: 'pi_payment_complete_failed' } },
      {}
    );

    expect(record.status).toBe('reconciliation_required');
    const stored = await getA2uRecord('a2u_pay_2', {});
    expect(stored?.txid).toBe('tx_onchain_2');
    expect(stored?.requestedPi).toBe(2);
    expect(stored?.status).toBe('reconciliation_required');
  });
});

describe('A2U: fee massima dichiarata', () => {
  it('copre la fee di base misurata e la congestione osservata (118209 stroops)', () => {
    // Base misurata su Testnet e Mainnet: 100000 stroops (0.01 π)
    expect(PI_MAX_FEE_STROOPS).toBeGreaterThanOrEqual(100000);
    // Massimo osservato su Testnet in congestione: 118209 stroops
    expect(PI_MAX_FEE_STROOPS).toBeGreaterThanOrEqual(118209);
    // Tetto prudente: 0.02 π
    expect(PI_MAX_FEE_STROOPS).toBe(200000);
  });
});

describe('A2U: hook di collaudo per il complete', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('fuori produzione può forzare il fallimento del complete', async () => {
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('PI_A2U_FORCE_COMPLETE_FAILURE', 'true');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const result = await completeA2uPayment('k', 'pay_1', 'tx_1');

    expect(result.ok).toBe(false);
    expect(result.error).toContain('[TEST]');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('in produzione ignora l\'hook e chiama davvero Pi', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('PI_A2U_FORCE_COMPLETE_FAILURE', 'true');
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await completeA2uPayment('k', 'pay_1', 'tx_1');

    expect(result.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('A2U: riconciliazione senza secondo pagamento', () => {
  beforeEach(() => {
    resetA2uStoreForTests();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('ritenta solo complete e non crea un nuovo pagamento', async () => {
    await saveA2uRecord(makeRecord(), {});

    const fetchMock = vi.fn(async (input: any) => {
      const url = String(input);
      if (url.endsWith('/payments/a2u_pay_1/complete')) {
        return new Response(JSON.stringify({ identifier: 'a2u_pay_1', transaction: { txid: 'tx_onchain_1' } }), {
          status: 200,
        });
      }
      throw new Error(`Chiamata inattesa: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await reconcileA2uWithdrawal({ apiKey: 'k', paymentId: 'a2u_pay_1', uid: 'uid_1', env: {} });

    expect(result.status).toBe(200);
    expect(result.body.status).toBe('completed');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const calledUrls = fetchMock.mock.calls.map((c) => String(c[0]));
    expect(calledUrls.every((u) => u.endsWith('/complete'))).toBe(true);
    expect(calledUrls.some((u) => u.endsWith('/v2/payments'))).toBe(false);

    const stored = await getA2uRecord('a2u_pay_1', {});
    expect(stored?.status).toBe('completed');
    expect(stored?.txid).toBe('tx_onchain_1');
  });

  it('mantiene reconciliation_required e il txid se il complete fallisce ancora', async () => {
    await saveA2uRecord(makeRecord(), {});
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ message: 'Pi unavailable' }), { status: 503 }))
    );

    const result = await reconcileA2uWithdrawal({ apiKey: 'k', paymentId: 'a2u_pay_1', uid: 'uid_1', env: {} });

    expect(result.status).toBe(503);
    expect(result.body.status).toBe('reconciliation_required');
    expect(result.body.txid).toBe('tx_onchain_1');
    const stored = await getA2uRecord('a2u_pay_1', {});
    expect(stored?.status).toBe('reconciliation_required');
    expect(stored?.attempts).toBe(2);
  });

  it('rifiuta record assenti, uid diversi e assenza di txid', async () => {
    const missing = await reconcileA2uWithdrawal({
      apiKey: 'k',
      paymentId: 'sconosciuto',
      uid: 'uid_1',
      env: {},
    });
    expect(missing.status).toBe(404);

    await saveA2uRecord(makeRecord(), {});
    const wrongUid = await reconcileA2uWithdrawal({
      apiKey: 'k',
      paymentId: 'a2u_pay_1',
      uid: 'uid_altro',
      env: {},
    });
    expect(wrongUid.status).toBe(403);

    await saveA2uRecord(makeRecord({ paymentId: 'a2u_pay_3', txid: null, status: 'failed' }), {});
    const noTx = await reconcileA2uWithdrawal({
      apiKey: 'k',
      paymentId: 'a2u_pay_3',
      uid: 'uid_1',
      env: {},
    });
    expect(noTx.status).toBe(409);
    expect(noTx.body.code).toBe('A2U_NO_ONCHAIN_TX');
  });

  it('completa i pendenti noti e lascia intatti quelli senza txid', async () => {
    await saveA2uRecord(makeRecord({ paymentId: 'a2u_pay_ok', txid: 'tx_ok' }), {});
    await saveA2uRecord(makeRecord({ paymentId: 'a2u_pay_ignoto', txid: null, status: 'failed' }), {});

    const fetchMock = vi.fn(async (input: any) => {
      const url = String(input);
      if (url.endsWith('/payments/incomplete_server_payments')) {
        return new Response(
          JSON.stringify({
            incomplete_server_payments: [
              { identifier: 'a2u_pay_ok' },
              { identifier: 'a2u_pay_ignoto' },
              { identifier: 'a2u_non_nostro' },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.endsWith('/payments/a2u_pay_ok/complete')) {
        return new Response(JSON.stringify({ identifier: 'a2u_pay_ok' }), { status: 200 });
      }
      throw new Error(`Chiamata inattesa: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await reconcilePendingA2uForUid({ apiKey: 'k', uid: 'uid_1', env: {} });

    expect(result.reconciled).toEqual(['a2u_pay_ok']);
    expect(result.stillPending).toEqual(['a2u_pay_ignoto', 'a2u_non_nostro']);
    expect(fetchMock.mock.calls.some((c) => String(c[0]).endsWith('/v2/payments'))).toBe(false);
  });
});

describe('A2U: endpoint /api/pi/a2u/reconcile (worker)', () => {
  const env = { PI_API_KEY: 'pi_test_key', PI_NETWORK: 'testnet' } as any;

  beforeEach(() => {
    resetA2uStoreForTests();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function reconcileRequest(paymentId: string, token = 'Bearer tok') {
    return new Request('https://app.example/api/pi/a2u/reconcile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: token },
      body: JSON.stringify({ paymentId }),
    });
  }

  it('richiede un paymentId valido e un token', async () => {
    const badId = await handleWorkerRequest(reconcileRequest('non valido!'), env);
    expect(badId.status).toBe(400);

    const noToken = await handleWorkerRequest(
      new Request('https://app.example/api/pi/a2u/reconcile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentId: 'a2u_pay_route' }),
      }),
      env
    );
    expect(noToken.status).toBe(401);
  });

  it('completa un prelievo già on-chain senza creare un nuovo pagamento', async () => {
    await saveA2uRecord(makeRecord({ paymentId: 'a2u_pay_route' }), env);

    const fetchMock = vi.fn(async (input: any) => {
      const url = String(input);
      if (url.endsWith('/v2/me')) {
        return new Response(JSON.stringify({ uid: 'uid_1', username: 'pioneer' }), { status: 200 });
      }
      if (url.endsWith('/payments/a2u_pay_route/complete')) {
        return new Response(JSON.stringify({ identifier: 'a2u_pay_route' }), { status: 200 });
      }
      throw new Error(`Chiamata inattesa: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await handleWorkerRequest(reconcileRequest('a2u_pay_route'), env);
    const body: any = await res.json();

    expect(res.status).toBe(200);
    expect(body.status).toBe('completed');
    expect(body.txid).toBe('tx_onchain_1');
    expect(fetchMock.mock.calls.some((c) => String(c[0]).endsWith('/v2/payments'))).toBe(false);
  });

  it('rifiuta il prelievo se la rete Pi non è dichiarata', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: any) => {
        const url = String(input);
        if (url.endsWith('/v2/me')) {
          return new Response(JSON.stringify({ uid: 'uid_1' }), { status: 200 });
        }
        if (url.includes('incomplete_server_payments')) {
          return new Response(JSON.stringify({ incomplete_server_payments: [] }), { status: 200 });
        }
        throw new Error(`Chiamata inattesa: ${url}`);
      })
    );

    const res = await handleWorkerRequest(
      new Request('https://app.example/api/pi/withdraw', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer tok',
          'Idempotency-Key': 'wth_senza_rete_1',
        },
        body: JSON.stringify({
          requestedPi: 1,
          walletAddress: 'GC4QNJHVWYXOJ5ZO3SDCCAITO7IE6VM22CKPPGQJL737AOWUTVLJQE7X',
          uid: 'uid_1',
          pioneerUsername: '@p',
        }),
      }),
      { PI_API_KEY: 'pi_test_key' } as any
    );
    const body: any = await res.json();

    expect(res.status).toBe(503);
    expect(body.code).toBe('PI_NETWORK_UNCONFIGURED');
  });

  it('rifiuta la riconciliazione di un prelievo di un altro utente', async () => {
    await saveA2uRecord(makeRecord({ paymentId: 'a2u_pay_route', uid: 'uid_altro' }), env);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ uid: 'uid_1' }), { status: 200 }))
    );

    const res = await handleWorkerRequest(reconcileRequest('a2u_pay_route'), env);
    expect(res.status).toBe(403);
  });
});
