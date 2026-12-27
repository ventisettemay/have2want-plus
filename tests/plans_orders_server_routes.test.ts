// Rotte server /api/plans/activate e /api/orders/confirm.
// Nessun servizio reale: fetch è stubbata a livello di rete (Pi API, OAuth Google,
// Firestore REST) e la chiave del service account è generata nel test.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { generateKeyPairSync } from 'node:crypto';
import { handleWorkerRequest, resetWorkerDeduplicationStateForTests } from '../worker';
import { decodeDocumentFields } from '../server/firestoreRest';
import { timingSafeStringEqual } from '../server/orderConfirmation';

const { privateKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

const SERVICE_ACCOUNT_JSON = JSON.stringify({
  project_id: 'progetto-di-prova',
  client_email: 'prova@progetto-di-prova.iam.gserviceaccount.com',
  private_key: privateKey,
});

const CALLERS: Record<string, { uid: string; username: string }> = {
  'pi-token-buyer': { uid: 'pioneer_buyer', username: 'compratore' },
  'pi-token-seller': { uid: 'pioneer_seller', username: 'venditore' },
  'pi-token-intruder': { uid: 'pioneer_intruder', username: 'intruso' },
};

interface StubState {
  docs: Map<string, Record<string, any>>;
  patchOrder: string[];
  payments: Record<string, any>;
}

function createFirestoreAndPiStub(state: StubState) {
  return vi.fn(async (input: any, init?: any) => {
    const urlString = typeof input === 'string' ? input : input?.url || '';
    const method = String(init?.method || 'GET').toUpperCase();
    const url = new URL(urlString, 'https://app.example');
    const headers = (init?.headers || {}) as Record<string, string>;

    if (url.hostname === 'api.minepi.com') {
      if (url.pathname === '/v2/me') {
        const token = String(headers.Authorization || '').replace(/^Bearer\s+/i, '');
        const caller = CALLERS[token];
        if (!caller) return json({ error: 'unauthorized' }, 401);
        return json(caller);
      }
      const paymentMatch = url.pathname.match(/^\/v2\/payments\/(.+)$/);
      if (paymentMatch) {
        if (!String(headers.Authorization || '').startsWith('Key ')) {
          return json({ error: 'forbidden' }, 403);
        }
        const payment = state.payments[decodeURIComponent(paymentMatch[1])];
        if (!payment) return json({ message: 'Payment not found' }, 404);
        return json(payment);
      }
      return json({ error: 'not found' }, 404);
    }

    if (url.hostname === 'oauth2.googleapis.com') {
      return json({ access_token: 'google-admin-token', expires_in: 3600 });
    }

    if (url.hostname === 'firestore.googleapis.com') {
      const marker = '/documents/';
      const path = url.pathname.slice(url.pathname.indexOf(marker) + marker.length);
      if (method === 'GET') {
        const stored = state.docs.get(path);
        if (!stored) return new Response('{}', { status: 404 });
        return json({ name: path, fields: stored });
      }
      if (method === 'PATCH') {
        const payload = JSON.parse(String(init?.body || '{}'));
        const mask = url.searchParams.getAll('updateMask.fieldPaths');
        // Senza maschera il PATCH è un inserimento completo (documento assente).
        const current = mask.length === 0 ? { ...(payload.fields || {}) } : { ...(state.docs.get(path) || {}) };
        for (const key of mask) {
          if (payload.fields?.[key] !== undefined) current[key] = payload.fields[key];
        }
        state.docs.set(path, current);
        state.patchOrder.push(path);
        return json({ name: path, fields: current });
      }
      return json({ error: 'unsupported' }, 405);
    }

    throw new Error(`fetch inattesa: ${method} ${urlString}`);
  });
}

function json(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function makeEnv(overrides: Record<string, any> = {}) {
  return {
    PI_API_KEY: 'pi-api-key-di-prova',
    FIREBASE_SERVICE_ACCOUNT_JSON: SERVICE_ACCOUNT_JSON,
    ...overrides,
  } as any;
}

function postJson(pathname: string, body: Record<string, any>, token?: string): Request {
  return new Request(`https://app.example${pathname}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

const ctx = { waitUntil: () => {}, passThroughOnException: () => {} } as any;

function paidPayment(overrides: Record<string, any> = {}) {
  return {
    identifier: 'pay_1',
    user_uid: 'pioneer_buyer',
    amount: 25,
    status: { developer_approved: true, transaction_verified: true, developer_completed: true },
    transaction: { txid: 'tx_pay_1' },
    ...overrides,
  };
}

describe('POST /api/plans/activate', () => {
  let state: StubState;

  beforeEach(() => {
    resetWorkerDeduplicationStateForTests();
    state = { docs: new Map(), patchOrder: [], payments: { pay_1: paidPayment() } };
    vi.stubGlobal('fetch', createFirestoreAndPiStub(state));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('attiva il piano verificato dal server scrivendo entitlements e ricevuta', async () => {
    const res = await handleWorkerRequest(
      postJson('/api/plans/activate', { planId: 'VIP', paymentId: 'pay_1', txid: 'tx_pay_1' }, 'pi-token-buyer'),
      makeEnv(),
      ctx
    );

    expect(res.status).toBe(200);
    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(body.cloudPersisted).toBe(true);
    expect(body.activePlan).toBe('VIP');
    expect(body.alreadyActivated).toBe(false);

    const entitlement = decodeDocumentFields(state.docs.get('user_entitlements/pioneer_buyer')!);
    expect(entitlement.userUid).toBe('pioneer_buyer');
    expect(entitlement.activePlan).toBe('VIP');
    expect(entitlement.purchasedPlans).toEqual(['VIP']);
    expect(entitlement.lastPaymentId).toBe('pay_1');
    expect(entitlement.lastTxId).toBe('tx_pay_1');

    const receipt = decodeDocumentFields(state.docs.get('plan_purchases/plan_pay_1')!);
    expect(receipt.id).toBe('plan_pay_1');
    expect(receipt.planId).toBe('VIP');
    expect(receipt.amountPi).toBe(25);
    expect(receipt.status).toBe('completato');
    expect(receipt.verificationMode).toBe('live_pi_api');
  });

  it('non declassa un piano già superiore e accumula gli acquisti', async () => {
    state.docs.set('user_entitlements/pioneer_buyer', {
      userUid: { stringValue: 'pioneer_buyer' },
      username: { stringValue: 'compratore' },
      activePlan: { stringValue: 'PREMIUM' },
      purchasedPlans: { arrayValue: { values: [{ stringValue: 'PREMIUM' }] } },
      lastPaymentId: { stringValue: 'pay_old' },
      lastTxId: { stringValue: 'tx_old' },
    });
    state.payments.pay_vip = paidPayment({ identifier: 'pay_vip' });

    const res = await handleWorkerRequest(
      postJson('/api/plans/activate', { planId: 'VIP', paymentId: 'pay_vip', txid: 'tx_pay_1' }, 'pi-token-buyer'),
      makeEnv(),
      ctx
    );

    expect(res.status).toBe(200);
    const entitlement = decodeDocumentFields(state.docs.get('user_entitlements/pioneer_buyer')!);
    expect(entitlement.activePlan).toBe('PREMIUM');
    expect(entitlement.purchasedPlans).toEqual(['PREMIUM', 'VIP']);
  });

  it('è idempotente: la ricevuta completata blocca la doppia attivazione', async () => {
    const first = await handleWorkerRequest(
      postJson('/api/plans/activate', { planId: 'VIP', paymentId: 'pay_1', txid: 'tx_pay_1' }, 'pi-token-buyer'),
      makeEnv(),
      ctx
    );
    expect(first.status).toBe(200);
    const patchesAfterFirst = state.patchOrder.length;

    const second = await handleWorkerRequest(
      postJson('/api/plans/activate', { planId: 'VIP', paymentId: 'pay_1', txid: 'tx_pay_1' }, 'pi-token-buyer'),
      makeEnv(),
      ctx
    );
    const body: any = await second.json();
    expect(second.status).toBe(200);
    expect(body.alreadyActivated).toBe(true);
    expect(body.activePlan).toBe('VIP');
    expect(state.patchOrder.length).toBe(patchesAfterFirst);
  });

  it('rifiuta un pagamento di un altro utente', async () => {
    const res = await handleWorkerRequest(
      postJson('/api/plans/activate', { planId: 'VIP', paymentId: 'pay_1', txid: 'tx_pay_1' }, 'pi-token-intruder'),
      makeEnv(),
      ctx
    );
    expect(res.status).toBe(403);
    expect(state.patchOrder).toEqual([]);
  });

  it('rifiuta un importo inferiore al prezzo del piano', async () => {
    state.payments.pay_1 = paidPayment({ amount: 5 });
    const res = await handleWorkerRequest(
      postJson('/api/plans/activate', { planId: 'PREMIUM', paymentId: 'pay_1', txid: 'tx_pay_1' }, 'pi-token-buyer'),
      makeEnv(),
      ctx
    );
    expect(res.status).toBe(409);
    expect(state.patchOrder).toEqual([]);
  });

  it('rifiuta un pagamento non completato', async () => {
    state.payments.pay_1 = paidPayment({
      status: { developer_approved: true, transaction_verified: false, developer_completed: false },
      transaction: undefined,
    });
    const res = await handleWorkerRequest(
      postJson('/api/plans/activate', { planId: 'VIP', paymentId: 'pay_1', txid: 'tx_pay_1' }, 'pi-token-buyer'),
      makeEnv(),
      ctx
    );
    expect(res.status).toBe(409);
    expect(state.patchOrder).toEqual([]);
  });

  it('rifiuta un txid diverso da quello verificato su Pi', async () => {
    const res = await handleWorkerRequest(
      postJson('/api/plans/activate', { planId: 'VIP', paymentId: 'pay_1', txid: 'tx_falso' }, 'pi-token-buyer'),
      makeEnv(),
      ctx
    );
    expect(res.status).toBe(409);
    expect(state.patchOrder).toEqual([]);
  });

  it('valida input, token e configurazione del server', async () => {
    const badPlan = await handleWorkerRequest(
      postJson('/api/plans/activate', { planId: 'FREE', paymentId: 'pay_1', txid: 'tx_pay_1' }, 'pi-token-buyer'),
      makeEnv(),
      ctx
    );
    expect(badPlan.status).toBe(400);

    const noToken = await handleWorkerRequest(
      postJson('/api/plans/activate', { planId: 'VIP', paymentId: 'pay_1', txid: 'tx_pay_1' }),
      makeEnv(),
      ctx
    );
    expect(noToken.status).toBe(401);

    const noApiKey = await handleWorkerRequest(
      postJson('/api/plans/activate', { planId: 'VIP', paymentId: 'pay_1', txid: 'tx_pay_1' }, 'pi-token-buyer'),
      makeEnv({ PI_API_KEY: '' }),
      ctx
    );
    expect(noApiKey.status).toBe(503);

    const noServiceAccount = await handleWorkerRequest(
      postJson('/api/plans/activate', { planId: 'VIP', paymentId: 'pay_1', txid: 'tx_pay_1' }, 'pi-token-buyer'),
      makeEnv({ FIREBASE_SERVICE_ACCOUNT_JSON: '' }),
      ctx
    );
    expect(noServiceAccount.status).toBe(503);
    expect(state.patchOrder).toEqual([]);
  });
});

describe('POST /api/orders/confirm', () => {
  let state: StubState;

  const ORDER_ID = 'h2w_ord_km0_01';

  function seedOrder(overrides: Record<string, any> = {}) {
    const fields: Record<string, any> = {
      id: { stringValue: ORDER_ID },
      buyerUid: { stringValue: 'pioneer_buyer' },
      sellerUid: { stringValue: 'pioneer_seller' },
      status: { stringValue: 'pagato_in_preparazione' },
      qrPickupCode: { stringValue: 'H2W-QR-00001-ABC123' },
      qrPickupValidated: { booleanValue: false },
      ...overrides,
    };
    state.docs.set(`marketplace_orders/${ORDER_ID}`, fields);
  }

  beforeEach(() => {
    resetWorkerDeduplicationStateForTests();
    state = { docs: new Map(), patchOrder: [], payments: {} };
    vi.stubGlobal('fetch', createFirestoreAndPiStub(state));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('il venditore conferma il ritiro con il codice del compratore', async () => {
    seedOrder();

    const res = await handleWorkerRequest(
      postJson(
        '/api/orders/confirm',
        { orderId: ORDER_ID, code: 'h2w-qr-00001-abc123', txid: 'tx_ritiro_1' },
        'pi-token-seller'
      ),
      makeEnv(),
      ctx
    );

    expect(res.status).toBe(200);
    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(body.qrPickupValidated).toBe(true);
    expect(body.confirmedBy).toBe('seller');

    const updated = decodeDocumentFields(state.docs.get(`marketplace_orders/${ORDER_ID}`)!);
    expect(updated.status).toBe('completato_ritirato');
    expect(updated.qrPickupValidated).toBe(true);
    expect(updated.pickupConfirmedBy).toBe('seller');
    expect(updated.txId).toBe('tx_ritiro_1');
    expect(String(updated.pickupConfirmedAt)).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('il compratore può registrare la ricezione con il proprio codice', async () => {
    seedOrder();
    const res = await handleWorkerRequest(
      postJson('/api/orders/confirm', { orderId: ORDER_ID, code: 'H2W-QR-00001-ABC123' }, 'pi-token-buyer'),
      makeEnv(),
      ctx
    );
    expect(res.status).toBe(200);
    const body: any = await res.json();
    expect(body.confirmedBy).toBe('buyer');
  });

  it('un terzo utente non può confermare', async () => {
    seedOrder();
    const res = await handleWorkerRequest(
      postJson('/api/orders/confirm', { orderId: ORDER_ID, code: 'H2W-QR-00001-ABC123' }, 'pi-token-intruder'),
      makeEnv(),
      ctx
    );
    expect(res.status).toBe(403);
    expect(state.patchOrder).toEqual([]);
  });

  it('un codice errato non modifica l’ordine', async () => {
    seedOrder();
    const res = await handleWorkerRequest(
      postJson('/api/orders/confirm', { orderId: ORDER_ID, code: 'H2W-QR-SBAGLIATO' }, 'pi-token-seller'),
      makeEnv(),
      ctx
    );
    expect(res.status).toBe(403);
    expect(state.patchOrder).toEqual([]);
  });

  it('risponde 404 per un ordine inesistente', async () => {
    const res = await handleWorkerRequest(
      postJson('/api/orders/confirm', { orderId: 'h2w_ord_mancante', code: 'H2W-QR-00001-ABC123' }, 'pi-token-seller'),
      makeEnv(),
      ctx
    );
    expect(res.status).toBe(404);
  });

  it('è idempotente su un ordine già confermato', async () => {
    seedOrder({
      status: { stringValue: 'completato_ritirato' },
      qrPickupValidated: { booleanValue: true },
      pickupConfirmedBy: { stringValue: 'seller' },
      pickupConfirmedAt: { stringValue: '2026-01-01T10:00:00.000Z' },
    });
    const res = await handleWorkerRequest(
      postJson('/api/orders/confirm', { orderId: ORDER_ID, code: 'H2W-QR-00001-ABC123' }, 'pi-token-seller'),
      makeEnv(),
      ctx
    );
    expect(res.status).toBe(200);
    const body: any = await res.json();
    expect(body.alreadyConfirmed).toBe(true);
    expect(state.patchOrder).toEqual([]);
  });

  it('rifiuta un ordine non ancora pagato', async () => {
    seedOrder({ status: { stringValue: 'in_attesa_pagamento' } });
    const res = await handleWorkerRequest(
      postJson('/api/orders/confirm', { orderId: ORDER_ID, code: 'H2W-QR-00001-ABC123' }, 'pi-token-seller'),
      makeEnv(),
      ctx
    );
    expect(res.status).toBe(409);
    expect(state.patchOrder).toEqual([]);
  });

  it('valida input, token e service account', async () => {
    seedOrder();

    const noCode = await handleWorkerRequest(
      postJson('/api/orders/confirm', { orderId: ORDER_ID }, 'pi-token-seller'),
      makeEnv(),
      ctx
    );
    expect(noCode.status).toBe(400);

    const badOrderId = await handleWorkerRequest(
      postJson('/api/orders/confirm', { orderId: 'ord/../x', code: 'H2W-QR-00001-ABC123' }, 'pi-token-seller'),
      makeEnv(),
      ctx
    );
    expect(badOrderId.status).toBe(400);

    const noToken = await handleWorkerRequest(
      postJson('/api/orders/confirm', { orderId: ORDER_ID, code: 'H2W-QR-00001-ABC123' }),
      makeEnv(),
      ctx
    );
    expect(noToken.status).toBe(401);

    const noServiceAccount = await handleWorkerRequest(
      postJson('/api/orders/confirm', { orderId: ORDER_ID, code: 'H2W-QR-00001-ABC123' }, 'pi-token-seller'),
      makeEnv({ FIREBASE_SERVICE_ACCOUNT_JSON: '' }),
      ctx
    );
    expect(noServiceAccount.status).toBe(503);
    expect(state.patchOrder).toEqual([]);
  });
});

describe('timingSafeStringEqual', () => {
  it('confronta stringhe senza uscita anticipata', async () => {
    expect(await timingSafeStringEqual('H2W-QR-1', 'H2W-QR-1')).toBe(true);
    expect(await timingSafeStringEqual('H2W-QR-1', 'h2w-qr-1')).toBe(false);
    expect(await timingSafeStringEqual('', '')).toBe(true);
  });
});
