import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { isValidPiWalletAddress, normalizePiWalletAddress } from '../src/lib/piWalletAddress';
import { resolvePiNetworkConfig, assertNetworkCoherence } from '../src/lib/piNetworkConfig';
import {
  resetBackendNetworkCheckForTests,
  authenticateWithPiPortal,
  getVerifiedPiWallet,
  setVerifiedPiWallet,
  clearPiSession,
  PI_APP_WALLET_ADDRESS,
} from '../src/lib/piSdkService';
import {
  createPiOrderToken,
  verifyPiOrderToken,
  handleWorkerRequest,
} from '../worker';
import { executeServerA2uPayout, encodeStellarStrKey } from '../server/piA2uService';
import { executePiWithdrawal } from '../src/lib/communityRewardsService';

const WALLET = PI_APP_WALLET_ADDRESS;

describe('Pi wallet address (StrKey)', () => {
  it('accetta un indirizzo pubblico valido', () => {
    expect(isValidPiWalletAddress(WALLET)).toBe(true);
    expect(normalizePiWalletAddress(`  ${WALLET}  `)).toBe(WALLET);
  });

  it('rifiuta checksum corrotto, lunghezza errata e valori non stringa', () => {
    const corrupted = WALLET.slice(0, -1) + (WALLET.endsWith('X') ? 'Y' : 'X');
    expect(isValidPiWalletAddress(corrupted)).toBe(false);
    expect(isValidPiWalletAddress('GABC')).toBe(false);
    expect(isValidPiWalletAddress(WALLET.toLowerCase())).toBe(false);
    expect(isValidPiWalletAddress(null)).toBe(false);
    expect(isValidPiWalletAddress(123)).toBe(false);
  });
});

describe('Configurazione rete Pi', () => {
  it('separa Testnet e Mainnet', () => {
    const testnet = resolvePiNetworkConfig(true);
    expect(testnet.network).toBe('testnet');
    expect(testnet.horizonUrl).toContain('testnet');
    expect(testnet.networkPassphrase).toBe('Pi Testnet');

    const mainnet = resolvePiNetworkConfig(false);
    expect(mainnet.network).toBe('mainnet');
    expect(mainnet.horizonUrl).toContain('mainnet');
    expect(mainnet.networkPassphrase).toBe('Pi Network');
  });

  it('rifiuta configurazioni incoerenti', () => {
    expect(() =>
      assertNetworkCoherence({ ...resolvePiNetworkConfig(true), horizonUrl: 'https://api.mainnet.minepi.com' })
    ).toThrow(/incoerente/i);
  });
});

describe('Wallet verificato Pi', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('salva solo indirizzi validi e li lega all’uid', () => {
    expect(setVerifiedPiWallet('uid-1', 'indirizzo-non-valido')).toBeNull();

    const saved = setVerifiedPiWallet('uid-1', WALLET);
    expect(saved?.address).toBe(WALLET);
    expect(getVerifiedPiWallet()?.address).toBe(WALLET);
    expect(getVerifiedPiWallet('uid-1')?.address).toBe(WALLET);
    expect(getVerifiedPiWallet('uid-2')).toBeNull();
  });

  it('cancella il wallet alla chiusura della sessione', () => {
    setVerifiedPiWallet('uid-1', WALLET);
    clearPiSession();
    expect(getVerifiedPiWallet()).toBeNull();
  });
});

describe('Autenticazione Pi con scope wallet_address', () => {
  beforeEach(() => {
    localStorage.clear();
    delete (global as any).window.Pi;
  });

  afterEach(() => {
    delete (global as any).window.Pi;
  });

  it('fuori dal Pi Browser non crea sessioni simulate', async () => {
    const res = await authenticateWithPiPortal(false);
    expect(res.success).toBe(false);
    expect(res.outsidePiBrowser).toBe(true);
    expect(res.user).toBeUndefined();
  });

  it('richiede username, payments e wallet_address e salva il wallet restituito', async () => {
    const authenticate = vi.fn(async (scopes: string[]) => {
      expect(scopes).toEqual(['username', 'payments', 'wallet_address']);
      return {
        accessToken: 'token-abc',
        user: { uid: 'uid-1', username: 'pioneer', wallet_address: WALLET },
      };
    });
    (global as any).window.Pi = { init: vi.fn(), authenticate };

    const res = await authenticateWithPiPortal(false);
    expect(res.success).toBe(true);
    expect(res.walletVerified).toBe(true);
    expect(res.walletAddress).toBe(WALLET);
    expect(getVerifiedPiWallet('uid-1')?.address).toBe(WALLET);
  });

  it('resta valida anche se lo scope wallet_address non viene restituito', async () => {
    (global as any).window.Pi = {
      init: vi.fn(),
      authenticate: async () => ({ accessToken: 'token', user: { uid: 'uid-2', username: 'p2' } }),
    };

    const res = await authenticateWithPiPortal(false);
    expect(res.success).toBe(true);
    expect(res.walletVerified).toBe(false);
    expect(getVerifiedPiWallet()).toBeNull();
  });
});

describe('Ordini Pi firmati (worker edge)', () => {
  const secret = 'test-secret';

  it('firma e verifica un ordine', async () => {
    const { orderId, payload } = await createPiOrderToken(secret, 'uid-1', 1.5, { item: 'ad' });
    expect(orderId.startsWith('ord_')).toBe(true);

    const verified = await verifyPiOrderToken(secret, orderId);
    expect(verified.ok).toBe(true);
    expect(verified.payload?.uid).toBe('uid-1');
    expect(verified.payload?.amountPi).toBe(1.5);
    expect(verified.payload?.exp).toBe(payload.exp);
  });

  it('rifiuta firma alterata, token assente e segreto diverso', async () => {
    const { orderId } = await createPiOrderToken(secret, 'uid-1', 1);
    const tampered = orderId.slice(0, -2) + (orderId.endsWith('AA') ? 'BB' : 'AA');
    expect((await verifyPiOrderToken(secret, tampered)).ok).toBe(false);
    expect((await verifyPiOrderToken(secret, undefined)).ok).toBe(false);
    expect((await verifyPiOrderToken('altro-segreto', orderId)).ok).toBe(false);
  });
});

describe('Rotte worker: ordini e approvazione pagamenti', () => {
  const env = { PI_API_KEY: 'test-key', PI_NETWORK: 'testnet' } as any;

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('crea un ordine firmato dopo aver verificato il token su /v2/me', async () => {
    const fetchMock = vi.fn(async (input: any) => {
      const url = String(input);
      if (url.endsWith('/v2/me')) {
        return new Response(JSON.stringify({ uid: 'uid-1', username: 'pioneer' }), { status: 200 });
      }
      throw new Error(`unexpected fetch ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await handleWorkerRequest(
      new Request('https://app.test/api/pi/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token' },
        body: JSON.stringify({ amountPi: 2, metadata: { sku: 'x' } }),
      }),
      env
    );

    expect(res.status).toBe(201);
    const body: any = await res.json();
    expect(body.order.orderId.startsWith('ord_')).toBe(true);
    expect(body.order.amountPi).toBe(2);
  });

  it('blocca l’approvazione se l’importo del pagamento non coincide con l’ordine', async () => {
    const { orderId } = await createPiOrderToken('test-key', 'uid-1', 5);

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: any) => {
        const url = String(input);
        if (url.endsWith('/v2/me')) {
          return new Response(JSON.stringify({ uid: 'uid-1' }), { status: 200 });
        }
        if (url.includes('/v2/payments/')) {
          return new Response(
            JSON.stringify({
              payment: {
                identifier: 'pay_123',
                user_uid: 'uid-1',
                amount: 1,
                metadata: { orderId },
                status: { developer_approved: false },
              },
            }),
            { status: 200 }
          );
        }
        throw new Error(`unexpected fetch ${url}`);
      })
    );

    const res = await handleWorkerRequest(
      new Request('https://app.test/api/pi/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token' },
        body: JSON.stringify({ paymentId: 'pay_123' }),
      }),
      env
    );

    expect(res.status).toBe(409);
    const body: any = await res.json();
    expect(body.code).toBe('AMOUNT_MISMATCH');
  });
});

const TEST_SEED = encodeStellarStrKey('seed', new Uint8Array(32).fill(7));

describe('A2U: destinazione e ledger', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('non firma se Pi non restituisce il wallet destinatario', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: any) => {
        const url = String(input);
        if (url.endsWith('/payments/incomplete_server_payments')) {
          return new Response(JSON.stringify({ incomplete_server_payments: [] }), { status: 200 });
        }
        if (url.endsWith('/v2/payments')) {
          return new Response(JSON.stringify({ identifier: 'a2u_1' }), { status: 200 });
        }
        throw new Error(`unexpected fetch ${url}`);
      })
    );
    const signer = vi.fn();

    const result = await executeServerA2uPayout({
      apiKey: 'k',
      uid: 'uid-1',
      walletAddress: WALLET,
      netPiSent: 0.99,
      requestedPi: 1,
      feeDeducted: 0.01,
      sandbox: true,
      env: { PI_WALLET_SEED: TEST_SEED },
      horizonSigner: signer,
    });

    expect(result.status).toBe(409);
    expect((result.body as any).stage).toBe('missing_pi_destination_address');
    expect(signer).not.toHaveBeenCalled();
  });

  it('paga il wallet indicato da Pi, non quello digitato dal client', async () => {
    const piWallet = WALLET;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: any) => {
        const url = String(input);
        if (url.endsWith('/payments/incomplete_server_payments')) {
          return new Response(JSON.stringify({ incomplete_server_payments: [] }), { status: 200 });
        }
        if (url.endsWith('/v2/payments')) {
          return new Response(
            JSON.stringify({ identifier: 'a2u_2', to_address: piWallet }),
            { status: 200 }
          );
        }
        if (url.includes('/complete')) {
          return new Response(JSON.stringify({ identifier: 'a2u_2' }), { status: 200 });
        }
        throw new Error(`unexpected fetch ${url}`);
      })
    );
    const signer = vi.fn(async (params: any) => {
      expect(params.destinationAddress).toBe(piWallet);
      expect(params.networkPassphrase).toBe('Pi Testnet');
      return { txid: 'tx_ok' };
    });

    const result = await executeServerA2uPayout({
      apiKey: 'k',
      uid: 'uid-1',
      walletAddress: 'GINDIRIZZOINSERITODALLUTENTE',
      netPiSent: 0.99,
      requestedPi: 1,
      feeDeducted: 0.01,
      sandbox: true,
      env: { PI_WALLET_SEED: TEST_SEED },
      horizonSigner: signer,
    });

    expect(result.status).toBe(200);
    expect((result.body as any).destinationMatchesRequest).toBe(false);
    expect(signer).toHaveBeenCalledTimes(1);
  });
});

describe('Prelievo: idempotenza e rete', () => {
  beforeEach(() => {
    localStorage.clear();
    resetBackendNetworkCheckForTests();
    vi.stubEnv('VITE_PI_NETWORK', 'mainnet');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('invia Idempotency-Key e usa il wallet verificato', async () => {
    setVerifiedPiWallet('uid-1', WALLET);
    const fetchMock = vi.fn(async (input: any, init: any) => {
      if (String(input).includes('/api/pi/config')) {
        return new Response(JSON.stringify({ network: 'mainnet' }), { status: 200 });
      }
      const headers = init?.headers || {};
      expect(headers['Idempotency-Key']).toMatch(/^wth_/);
      const payload = JSON.parse(String(init?.body || '{}'));
      expect(payload.walletAddress).toBe(WALLET);
      expect(payload.walletVerified).toBe(true);
      return new Response(JSON.stringify({ txHash: 'tx_1', netPiSent: 0.99, feeDeducted: 0.01 }), {
        status: 200,
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await executePiWithdrawal(0.1, 'indirizzo-digitato-a-mano', '@pioneer', 'uid-1');
    expect(res.success).toBe(true);
    const withdrawCalls = fetchMock.mock.calls.filter((call) => String(call[0]).includes('/api/pi/withdraw'));
    expect(withdrawCalls.length).toBe(1);
  });

  it('tratta reconciliation_required come invio avvenuto e non come errore', async () => {
    setVerifiedPiWallet('uid-1', WALLET);
    const fetchMock = vi.fn(async (input: any) => {
      if (String(input).includes('/api/pi/config')) {
        return new Response(JSON.stringify({ network: 'mainnet' }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          success: false,
          status: 'reconciliation_required',
          stage: 'pi_payment_complete_failed',
          txHash: 'tx_onchain_1',
          netPiSent: 0.09,
          feeDeducted: 0.01,
        }),
        { status: 502 }
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await executePiWithdrawal(0.1, 'indirizzo-digitato-a-mano', '@pioneer', 'uid-1');

    expect(res.success).toBe(true);
    expect(res.pendingReconciliation).toBe(true);
    expect(res.txHash).toBe('tx_onchain_1');
  });

  it('blocca il pagamento se frontend e backend sono su reti diverse', async () => {
    const { assertBackendNetworkMatches } = await import('../src/lib/piSdkService');
    resetBackendNetworkCheckForTests();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ network: 'testnet' }), { status: 200 })
      )
    );
    // il modulo cachea l'esito: si forza una configurazione locale mainnet
    vi.stubEnv('VITE_PI_NETWORK', 'mainnet');
    const check = await assertBackendNetworkMatches();
    expect(check.ok).toBe(false);
    expect(check.error).toContain('incoerente');
  });
});
