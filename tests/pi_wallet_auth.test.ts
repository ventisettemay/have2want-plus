import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { isValidPiWalletAddress, normalizePiWalletAddress } from '../src/lib/piWalletAddress';
import { resolvePiNetworkConfig, assertNetworkCoherence } from '../src/lib/piNetworkConfig';
import {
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
