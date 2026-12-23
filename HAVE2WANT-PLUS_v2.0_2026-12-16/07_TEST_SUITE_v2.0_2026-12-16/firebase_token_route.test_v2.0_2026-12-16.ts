// Verifica dei prerequisiti Firebase/Pi della registrazione esercente.
// La chiave di servizio è generata qui: nessun segreto reale, nessuna rete.

import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { generateKeyPairSync, createVerify } from 'node:crypto';
import { handleWorkerRequest, resetWorkerDeduplicationStateForTests } from '../worker';

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

const SERVICE_ACCOUNT_JSON = JSON.stringify({
  project_id: 'progetto-di-prova',
  client_email: 'prova@progetto-di-prova.iam.gserviceaccount.com',
  private_key: privateKey,
});

function decodeJwtPayload(token: string): Record<string, any> {
  const part = token.split('.')[1] || '';
  return JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
}

function verifyJwtSignature(token: string): boolean {
  const [header, payload, signature] = token.split('.');
  const verifier = createVerify('RSA-SHA256');
  verifier.update(`${header}.${payload}`);
  verifier.end();
  return verifier.verify(publicKey, Buffer.from(signature, 'base64url'));
}

function tokenRequest(accessToken?: string): Request {
  return new Request('https://app.example/api/auth/firebase-token', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify(accessToken ? { accessToken } : {}),
  });
}

describe('Prerequisiti: Pi -> Firebase Custom Token', () => {
  beforeEach(() => {
    resetWorkerDeduplicationStateForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('senza access token risponde 401', async () => {
    const res = await handleWorkerRequest(tokenRequest(), { FIREBASE_SERVICE_ACCOUNT_JSON: SERVICE_ACCOUNT_JSON }, {});
    expect(res.status).toBe(401);
    const body: any = await res.json();
    expect(body.success).toBe(false);
  });

  it('senza service account risponde 503 e dichiara configured:false', async () => {
    const res = await handleWorkerRequest(tokenRequest('token-pi'), {}, {});
    expect(res.status).toBe(503);
    const body: any = await res.json();
    expect(body.configured).toBe(false);
  });

  it('/api/health riflette la presenza della service account', async () => {
    const senza = await handleWorkerRequest(new Request('https://app.example/api/health'), {}, {});
    expect((await senza.json() as any).firebaseCustomAuthConfigured).toBe(false);

    const con = await handleWorkerRequest(
      new Request('https://app.example/api/health'),
      { FIREBASE_SERVICE_ACCOUNT_JSON: SERVICE_ACCOUNT_JSON },
      {}
    );
    expect((await con.json() as any).firebaseCustomAuthConfigured).toBe(true);
  });

  it('con service account emette un custom token firmato con l\'uid Pi normalizzato', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ uid: '@TestUser42', username: 'testuser42' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );

    const res = await handleWorkerRequest(
      tokenRequest('token-pi-valido'),
      { FIREBASE_SERVICE_ACCOUNT_JSON: SERVICE_ACCOUNT_JSON },
      {}
    );
    expect(res.status).toBe(200);
    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(body.firebaseUid).toBe('testuser42');

    const payload = decodeJwtPayload(body.customToken);
    expect(payload.uid).toBe('testuser42');
    expect(payload.iss).toBe('prova@progetto-di-prova.iam.gserviceaccount.com');
    expect(payload.claims.piUid).toBe('@TestUser42');
    expect(payload.claims.provider).toBe('pi_network');
    expect(verifyJwtSignature(body.customToken)).toBe(true);
  });

  it('un token Pi rifiutato da Pi Network non produce sessione', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: 'invalid_token' }), {
        status: 401,
        headers: { 'content-type': 'application/json' },
      })
    );

    const res = await handleWorkerRequest(
      tokenRequest('token-scaduto'),
      { FIREBASE_SERVICE_ACCOUNT_JSON: SERVICE_ACCOUNT_JSON },
      {}
    );
    expect(res.status).toBe(401);
    expect((await res.json() as any).customToken).toBeUndefined();
  });

  it('l\'uid Pi normalizzato coincide con quello del negozio deterministico', async () => {
    const { buildShopId } = await import('../src/lib/shopIdentity');
    const { normalizePiFirebaseUid } = await import('../server/firebaseAuthToken');
    const piUid = '@TestUser42';
    expect(buildShopId(normalizePiFirebaseUid(piUid))).toBe(buildShopId('testuser42'));
  });
});
