import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  initPiSdk,
  checkIsPiBrowser,
  authenticateWithPiPortal,
  executePiSdkPayment,
  resetBackendNetworkCheckForTests,
} from '../src/lib/piSdkService';

describe('Pi Network SDK 2.0 - Autenticazione Pioneer & Pagamenti Blockchain', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubEnv('VITE_PI_NETWORK', 'mainnet');
    resetBackendNetworkCheckForTests();
    delete (window as any).Pi;
    // SEC_12 — il pagamento richiede un ordine creato dal server
    localStorage.setItem('have2want_pi_access_token', 'pi_test_access_token');
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: any) => {
        if (String(input).includes('/api/pi/config')) {
          return new Response(JSON.stringify({ network: 'mainnet' }), { status: 200 });
        }
        return new Response(
          JSON.stringify({ success: true, order: { orderId: 'ord_test_001' } }),
          { status: 201 }
        );
      })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('Dovrebbe riconoscere se l\'app gira all\'interno di Pi Browser', () => {
    // Caso 1: Browser generico
    expect(checkIsPiBrowser()).toBe(false);

    // Caso 2: Finestra con oggetto bridge Pi presente
    (window as any).Pi = { init: vi.fn() };
    expect(checkIsPiBrowser()).toBe(true);
  });

  it('Dovrebbe inizializzare Pi SDK con versione 2.0 e sandbox', () => {
    const mockInit = vi.fn();
    (window as any).Pi = { init: mockInit };

    const res = initPiSdk(true);
    expect(res).toBe(true);
    expect(mockInit).toHaveBeenCalledWith({ version: '2.0', sandbox: true });
  });

  it('Dovrebbe eseguire l\'autenticazione ufficiale tramite Pi SDK in ambiente nativo', async () => {
    const mockAuthenticate = vi.fn().mockResolvedValue({
      accessToken: 'pi_access_token_123',
      user: {
        uid: 'pi_pioneer_uid_456',
        username: 'Pioneer_Marco',
      },
    });

    (window as any).Pi = {
      init: vi.fn(),
      authenticate: mockAuthenticate,
    };

    const result = await authenticateWithPiPortal();
    expect(result.success).toBe(true);
    expect(result.isSimulated).toBe(false);
    expect(result.user?.username).toBe('Pioneer_Marco');
    expect(result.user?.uid).toBe('pi_pioneer_uid_456');
    expect(result.accessToken).toBe('pi_access_token_123');
    expect(localStorage.getItem('have2want_pi_access_token')).toBe('pi_access_token_123');
    expect(mockAuthenticate).toHaveBeenCalled();
  });

  it('Dovrebbe fornire fallback sicuro di anteprima quando non è presente il bridge Pi', async () => {
    const result = await authenticateWithPiPortal();
    expect(result.success).toBe(false);
    expect(result.outsidePiBrowser).toBe(true);
    expect(result.user).toBeUndefined();
    expect(result.error).toMatch(/Pi Browser/i);
  });

  it('Dovrebbe gestire correttamente i pagamenti tramite il bridge Pi', async () => {
    const mockCreatePayment = vi.fn().mockImplementation((paymentData, callbacks) => {
      expect(paymentData.amount).toBe(3.14);
      expect(paymentData.memo).toBe('Acquisto annuncio Have2Want');
      // Simula callback di completamento con txid blockchain
      callbacks.onReadyForServerCompletion('pay_id_789', 'txid_blockchain_abc');
    });

    (window as any).Pi = {
      init: vi.fn(),
      createPayment: mockCreatePayment,
    };

    const paymentResult = await executePiSdkPayment({
      amount: 3.14,
      memo: 'Acquisto annuncio Have2Want',
      metadata: { listingId: 'item_101' },
    });

    expect(paymentResult.success).toBe(true);
    expect(paymentResult.txId).toBe('txid_blockchain_abc');
    expect(paymentResult.isSimulated).toBe(false);
  });

  it('Dovrebbe gestire l\'annullamento del pagamento Pi da parte dell\'utente', async () => {
    const mockCreatePayment = vi.fn().mockImplementation((_, callbacks) => {
      callbacks.onCancel('pay_id_canceled');
    });

    (window as any).Pi = {
      init: vi.fn(),
      createPayment: mockCreatePayment,
    };

    const paymentResult = await executePiSdkPayment({
      amount: 1.0,
      memo: 'Test Annullamento',
    });

    expect(paymentResult.success).toBe(false);
    expect(paymentResult.error).toContain('annullato');
  });

  it('Dovrebbe gestire errori imprevisti della transazione Pi SDK', async () => {
    const mockCreatePayment = vi.fn().mockImplementation((_, callbacks) => {
      callbacks.onError(new Error('Fondi non sufficienti nel Pi Wallet'));
    });

    (window as any).Pi = {
      init: vi.fn(),
      createPayment: mockCreatePayment,
    };

    const paymentResult = await executePiSdkPayment({
      amount: 100.0,
      memo: 'Test Errore',
    });

    expect(paymentResult.success).toBe(false);
    expect(paymentResult.error).toContain('Fondi non sufficienti');
  });

  it('Dovrebbe restituire errore quando il bridge Pi non è presente (nessun pagamento simulato)', async () => {
    delete (window as any).Pi;

    const result = await executePiSdkPayment({
      amount: 5.0,
      memo: 'Simulated Payment Test',
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain('Pi Browser');
  });

  it('Dovrebbe invocare onReadyForServerApproval durante il flusso di pagamento Pi', async () => {
    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const mockCreatePayment = vi.fn().mockImplementation((paymentData, callbacks) => {
      callbacks.onReadyForServerApproval('pay_approval_456');
      callbacks.onReadyForServerCompletion('pay_approval_456', 'tx_completed_999');
    });

    (window as any).Pi = {
      init: vi.fn(),
      createPayment: mockCreatePayment,
    };

    const res = await executePiSdkPayment({
      amount: 2.5,
      memo: 'Test Server Approval',
    });

    expect(res.success).toBe(true);
    expect(consoleSpy).toHaveBeenCalledWith('Pi Payment Pronto per Approvazione:', 'pay_approval_456');
    consoleSpy.mockRestore();
  });

  it('Dovrebbe gestire errori di inizializzazione Pi SDK in modo controllato', () => {
    (window as any).Pi = {
      init: () => {
        throw new Error('Init error');
      },
    };
    const res = initPiSdk(true);
    expect(res).toBe(false);
  });

  it('Dovrebbe approvare i pagamenti incompleti dopo l\'autenticazione riuscita', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ approved: true }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    (window as any).Pi = {
      init: vi.fn(),
      authenticate: vi.fn().mockImplementation(async (_scopes, onIncomplete) => {
        onIncomplete?.({ identifier: 'incomplete_123' });
        return { accessToken: 'pi_incomplete_token', user: { uid: 'uid_inc', username: 'Inc' } };
      }),
    };

    const res = await authenticateWithPiPortal();
    expect(res.success).toBe(true);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, { headers: Record<string, string> }];
    expect(String(url)).toContain('/api/pi/approve');
    expect(init.headers.Authorization).toBe('Bearer pi_incomplete_token');
  });

  it('Non dovrebbe approvare pagamenti incompleti se l\'autenticazione fallisce', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({}), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    (window as any).Pi = {
      init: vi.fn(),
      authenticate: vi.fn().mockImplementation((_scopes, onIncomplete) => {
        onIncomplete?.({ identifier: 'incomplete_123' });
        return Promise.reject(new Error('Auth rejected'));
      }),
    };

    const res = await authenticateWithPiPortal();
    expect(res.success).toBe(false);
    expect(res.error).toContain('Auth rejected');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('Dovrebbe considerare il pagamento riuscito solo dopo la conferma del server', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (String(url).includes('/api/pi/orders')) {
          return new Response(JSON.stringify({ success: true, order: { orderId: 'ord_test_002' } }), { status: 201 });
        }
        return new Response(JSON.stringify({ completed: false, error: 'Ordine non approvato' }), { status: 409 });
      })
    );
    const mockCreatePayment = vi.fn().mockImplementation((_data, callbacks) => {
      callbacks.onReadyForServerCompletion('pay_id_rejected', 'txid_rejected');
    });
    (window as any).Pi = { init: vi.fn(), createPayment: mockCreatePayment };

    const result = await executePiSdkPayment({ amount: 1.5, memo: 'Test conferma server' });
    expect(result.success).toBe(false);
    expect(result.error).toContain('non confermato');
  });
});
