// Servizio di integrazione e ponte per Pi Network SDK 2.0 (Autenticazione e Pagamenti)
// Compatibile con Pi Browser nativo (window.Pi) ed endpoint backend (/api/pi/*)
import { resolvePiSandboxMode, resolvePiNetworkConfig } from './piNetworkConfig';
import { isValidPiWalletAddress, normalizePiWalletAddress } from './piWalletAddress';

declare global {
  interface Window {
    Pi?: {
      init: (options: { version: string; sandbox?: boolean }) => void;
      authenticate: (
        scopes: string[],
        onIncompletePaymentFound?: (payment: any) => void
      ) => Promise<{
        accessToken: string;
        user: {
          uid: string;
          username: string;
          wallet_address?: string;
        };
      }>;
      createPayment: (
        paymentData: {
          amount: number;
          memo: string;
          metadata?: Record<string, any>;
        },
        callbacks?: {
          onReadyForServerApproval?: (paymentId: string) => void;
          onReadyForServerCompletion?: (paymentId: string, txid: string) => void;
          onCancel?: (paymentId: string) => void;
          onError?: (error: Error, payment?: any) => void;
        }
      ) => Promise<any>;
    };
  }
}

export { resolvePiSandboxMode };

export interface PiAuthState {
  isAuthenticated: boolean;
  isPiBrowser: boolean;
  username: string | null;
  uid: string | null;
  accessToken: string | null;
  error: string | null;
  loading: boolean;
}

// Configurazione Ufficiale Pi App Wallet
export const PI_APP_WALLET_ADDRESS = 'GC4QNJHVWYXOJ5ZO3SDCCAITO7IE6VM22CKPPGQJL737AOWUTVLJQE7X';
export const PI_SANDBOX_APP_URL = 'https://sandbox.minepi.com/app/have2want-plus-zc2j';

// Inizializza Pi SDK in modo sicuro rispettando l'ambiente reale configurato
export function initPiSdk(sandbox?: boolean) {
  if (typeof window !== 'undefined' && window.Pi) {
    try {
      const config = resolvePiNetworkConfig(sandbox);
      window.Pi.init({ version: '2.0', sandbox: config.sandbox });
      return true;
    } catch (err) {
      console.warn('Pi.init info:', err);
      return false;
    }
  }
  return false;
}

// Verifica se stiamo girando all'interno del Pi Browser
export function checkIsPiBrowser(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isPiUa = /PiBrowser|PiNetwork/i.test(ua);
  return Boolean(window.Pi || isPiUa);
}

// ---- Wallet verificato dall'autenticazione Pi ----

const WALLET_KEYS = {
  address: 'have2want_pi_wallet_address',
  uid: 'have2want_pi_wallet_uid',
  verified: 'have2want_pi_wallet_verified',
  source: 'have2want_pi_wallet_source',
  updatedAt: 'have2want_pi_wallet_updated_at',
} as const;

export interface VerifiedPiWallet {
  address: string;
  uid: string;
  verified: true;
  source: 'pi_sdk_auth';
  updatedAt: number;
}

/** Salva il wallet solo se l'indirizzo è un vero StrKey pubblico Pi. */
export function setVerifiedPiWallet(uid: string, address: string): VerifiedPiWallet | null {
  const normalized = normalizePiWalletAddress(address);
  if (!uid || !normalized) return null;
  const record: VerifiedPiWallet = {
    address: normalized,
    uid,
    verified: true,
    source: 'pi_sdk_auth',
    updatedAt: Date.now(),
  };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(WALLET_KEYS.address, record.address);
      localStorage.setItem(WALLET_KEYS.uid, record.uid);
      localStorage.setItem(WALLET_KEYS.verified, 'true');
      localStorage.setItem(WALLET_KEYS.source, record.source);
      localStorage.setItem(WALLET_KEYS.updatedAt, String(record.updatedAt));
    } catch {}
  }
  return record;
}

/** Restituisce il wallet verificato, opzionalmente solo se appartiene all'uid indicato. */
export function getVerifiedPiWallet(expectedUid?: string | null): VerifiedPiWallet | null {
  if (typeof window === 'undefined') return null;
  try {
    const address = localStorage.getItem(WALLET_KEYS.address);
    const uid = localStorage.getItem(WALLET_KEYS.uid);
    if (!address || !uid) return null;
    if (localStorage.getItem(WALLET_KEYS.verified) !== 'true') return null;
    if (expectedUid && uid !== expectedUid) return null;
    if (!isValidPiWalletAddress(address)) return null;
    return {
      address,
      uid,
      verified: true,
      source: 'pi_sdk_auth',
      updatedAt: Number(localStorage.getItem(WALLET_KEYS.updatedAt) || 0),
    };
  } catch {
    return null;
  }
}

function clearVerifiedPiWallet(): void {
  if (typeof window === 'undefined') return;
  try {
    Object.values(WALLET_KEYS).forEach((key) => localStorage.removeItem(key));
  } catch {}
}

// Esegue l'autenticazione tramite Portale Pi
export async function authenticateWithPiPortal(sandboxOverride?: boolean): Promise<{
  success: boolean;
  user?: {
    uid: string;
    username: string;
    wallet_address?: string;
    walletVerified?: boolean;
    firebaseUid?: string;
    accessToken?: string;
  };
  firebaseUid?: string;
  accessToken?: string;
  walletAddress?: string;
  walletVerified?: boolean;
  isSimulated?: boolean;
  outsidePiBrowser?: boolean;
  sandbox?: boolean;
  error?: string;
}> {
  const resolveSandboxSafe = (): boolean | undefined => {
    try {
      return resolvePiNetworkConfig(sandboxOverride).sandbox;
    } catch {
      return undefined;
    }
  };

  try {
    const config = resolvePiNetworkConfig(sandboxOverride);
    const initialized = initPiSdk(config.sandbox);

    if (!initialized || typeof window === 'undefined' || !window.Pi) {
      // Fuori dal Pi Browser non esiste un'identità verificabile: nessuna sessione simulata.
      return {
        success: false,
        outsidePiBrowser: true,
        isSimulated: false,
        sandbox: config.sandbox,
        error:
          "Autenticazione Pi non disponibile: apri l'applicazione nel Pi Browser per accedere con il tuo account.",
      };
    }

    const pendingPayments: any[] = [];
    const onIncomplete = (incompletePayment: any) => {
      if (incompletePayment?.identifier) pendingPayments.push(incompletePayment);
    };
    let authResult: any;
    try {
      authResult = await window.Pi.authenticate(
        ['username', 'payments', 'wallet_address'],
        onIncomplete
      );
    } catch (scopeError) {
      // Lo scope wallet_address può non essere concesso: si prosegue senza, mai inventando il wallet.
      console.warn('Pi.authenticate senza scope wallet_address:', scopeError);
      authResult = await window.Pi.authenticate(['username', 'payments'], onIncomplete);
    }

    if (!authResult?.user?.uid || !authResult?.accessToken) {
      return {
        success: false,
        sandbox: config.sandbox,
        error: 'Risposta di autenticazione Pi incompleta.',
      };
    }

    setPiAccessToken(authResult.accessToken);

    // Lo scope wallet_address è documentato ma non sempre restituito: si usa solo se presente e valido.
    const rawWallet = (authResult.user as { wallet_address?: string }).wallet_address;
    const verifiedWallet = rawWallet ? setVerifiedPiWallet(authResult.user.uid, rawWallet) : null;

    for (const pendingPayment of pendingPayments) {
      void reconcileIncompletePayment(pendingPayment);
    }

    return {
      success: true,
      user: {
        ...authResult.user,
        wallet_address: verifiedWallet?.address,
        walletVerified: Boolean(verifiedWallet),
        accessToken: authResult.accessToken,
      },
      accessToken: authResult.accessToken,
      walletAddress: verifiedWallet?.address,
      walletVerified: Boolean(verifiedWallet),
      isSimulated: false,
      sandbox: config.sandbox,
    };
  } catch (err: any) {
    return {
      success: false,
      sandbox: resolveSandboxSafe(),
      error: err.message || 'Errore durante la connessione al Portale Pi',
    };
  }
}

async function notifyServerApproval(paymentId: string): Promise<boolean> {
  if (typeof fetch !== 'function') return false;
  try {
    const token = getCurrentPiAccessToken();
    const response = await fetch('/api/pi/approve', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ paymentId }),
    });
    return Boolean(response.ok);
  } catch {
    return false;
  }
}

async function notifyServerCompletion(paymentId: string, txid: string): Promise<boolean> {
  if (typeof fetch !== 'function') return false;
  try {
    const token = getCurrentPiAccessToken();
    const response = await fetch('/api/pi/complete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ paymentId, txid }),
    });
    return Boolean(response.ok);
  } catch {
    return false;
  }
}

/** Riallinea un pagamento rimasto incompleto: approvazione e, se già su chain, completamento. */
async function reconcileIncompletePayment(payment: any): Promise<void> {
  const paymentId = String(payment?.identifier || '');
  if (!paymentId) return;
  await notifyServerApproval(paymentId);
  const txid = String(payment?.transaction?.txid ?? payment?.transaction?.tx_id ?? '');
  if (txid) {
    await notifyServerCompletion(paymentId, txid);
  }
}

export function setPiAccessToken(token: string | null | undefined): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) localStorage.setItem('have2want_pi_access_token', token);
    else localStorage.removeItem('have2want_pi_access_token');
  } catch {}
}

export function getCurrentPiAccessToken(): string | null {
  if (typeof window !== 'undefined' && window.location) {
    const stored = localStorage.getItem('have2want_pi_access_token');
    if (stored) return stored;
    try {
      const url = new URL(window.location.href || '');
      const token = url.searchParams.get('pi_access_token') || url.searchParams.get('access_token');
      if (token) return token;
    } catch {}
  }
  return null;
}

export function clearPiSession(): void {
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem('have2want_pi_access_token');
      localStorage.removeItem('have2want_pioneer_user');
      clearVerifiedPiWallet();
    } catch {}
    if (typeof window.location !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('pi_access_token');
        url.searchParams.delete('access_token');
        window.history.replaceState({}, '', url.toString());
      } catch {}
    }
  }
}

export async function exchangePiTokenForFirebaseSession(piToken: string): Promise<{
  success: boolean;
  customToken?: string;
  firebaseUid?: string;
  error?: string;
}> {
  if (typeof fetch !== 'function') {
    return { success: false, error: 'Fetch API non disponibile' };
  }
  if (!piToken) {
    return { success: false, error: 'Token Pi mancante' };
  }
  try {
    // Il backend verifica il token Pi su /v2/me e restituisce un Firebase Custom Token.
    const response = await fetch('/api/auth/firebase-token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${piToken}`,
      },
      body: JSON.stringify({}),
    });
    const data = await response.json().catch(() => ({} as Record<string, unknown>));
    if (!response.ok || !data?.customToken) {
      return {
        success: false,
        error: (data as any)?.error || `Server rispose ${response.status}`,
      };
    }
    return {
      success: true,
      customToken: String((data as any).customToken),
      firebaseUid: (data as any)?.firebaseUid,
    };
  } catch (err: any) {
    return { success: false, error: err.message || 'Errore nello scambio token Pi→Firebase' };
  }
}

// Verifica che frontend e backend stiano usando la stessa rete Pi.
let backendNetworkChecked: { ok: boolean; error?: string } | null = null;

export function resetBackendNetworkCheckForTests(): void {
  backendNetworkChecked = null;
}

export async function assertBackendNetworkMatches(): Promise<{ ok: boolean; error?: string }> {
  if (backendNetworkChecked) return backendNetworkChecked;

  let local: ReturnType<typeof resolvePiNetworkConfig>;
  try {
    local = resolvePiNetworkConfig();
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Rete Pi non configurata.' };
  }

  if (typeof fetch !== 'function') return { ok: true };
  try {
    const res = await fetch('/api/pi/config', { headers: { Accept: 'application/json' } });
    if (!res.ok) return { ok: true };
    const data: any = await res.json().catch(() => null);
    const backendNetwork = String(data?.network || '').toLowerCase();
    if (!backendNetwork || backendNetwork === 'unconfigured') {
      backendNetworkChecked = {
        ok: false,
        error: 'Rete Pi del backend non configurata: nessuna transazione eseguita.',
      };
      return backendNetworkChecked;
    }
    if (backendNetwork !== local.network) {
      backendNetworkChecked = {
        ok: false,
        error: `Rete incoerente: frontend ${local.network}, backend ${backendNetwork}. Nessuna transazione eseguita.`,
      };
      return backendNetworkChecked;
    }
    backendNetworkChecked = { ok: true };
    return backendNetworkChecked;
  } catch {
    return { ok: true };
  }
}

// Esegue un pagamento tramite funzione Pi SDK con approvazione/completamento su backend Express
export async function executePiSdkPayment(options: {
  amount: number;
  memo: string;
  metadata?: Record<string, any>;
  sandbox?: boolean;
}): Promise<{
  success: boolean;
  txId?: string;
  isSimulated?: boolean;
  sandbox?: boolean;
  error?: string;
}> {
  try {
    const isSandbox = resolvePiSandboxMode(options.sandbox);
    initPiSdk(isSandbox);

    const networkCheck = await assertBackendNetworkMatches();
    if (!networkCheck.ok) {
      return { success: false, isSimulated: false, sandbox: isSandbox, error: networkCheck.error };
    }

    // SEC_12 — l'ordine è creato dal server: l'importo viene congelato qui
    const piToken = getCurrentPiAccessToken();
    if (!piToken) {
      return {
        success: false,
        isSimulated: false,
        sandbox: isSandbox,
        error: 'Sessione Pi non disponibile: impossibile creare l\'ordine di pagamento.',
      };
    }
    const orderResponse = await fetch('/api/pi/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${piToken}`,
      },
      body: JSON.stringify({
        amountPi: options.amount,
        metadata: options.metadata || {},
        idempotencyKey: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`,
      }),
    });
    const orderData = await orderResponse.json().catch(() => ({}));
    const orderId = orderData?.order?.orderId as string | undefined;
    if (!orderResponse.ok || !orderId) {
      return {
        success: false,
        isSimulated: false,
        sandbox: isSandbox,
        error: orderData?.error || 'Ordine di pagamento non creato dal server.',
      };
    }

    if (typeof window !== 'undefined' && window.Pi && typeof window.Pi.createPayment === 'function') {
      return new Promise((resolve) => {
        window.Pi!.createPayment(
          {
            amount: options.amount,
            memo: options.memo,
            metadata: { ...(options.metadata || {}), orderId },
          },
          {
            onReadyForServerApproval: (paymentId: string) => {
              console.log('Pi Payment Pronto per Approvazione:', paymentId);
              void notifyServerApproval(paymentId);
            },
            onReadyForServerCompletion: (paymentId: string, txid: string) => {
              void notifyServerCompletion(paymentId, txid).then((confirmed) => {
                if (confirmed) {
                  resolve({
                    success: true,
                    txId: txid,
                    isSimulated: false,
                    sandbox: isSandbox,
                  });
                  return;
                }
                resolve({
                  success: false,
                  isSimulated: false,
                  sandbox: isSandbox,
                  error: 'Pagamento inviato su Pi ma non confermato dal server: verificare lo storico pagamenti.',
                });
              });
            },
            onCancel: () => {
              resolve({
                success: false,
                error: "Pagamento Pi annullato dall'utente.",
              });
            },
            onError: (error: Error) => {
              resolve({
                success: false,
                error: error.message || 'Errore durante la transazione Pi SDK',
              });
            },
          }
        );
      });
    } else {
      // Senza Pi Browser non è possibile eseguire un pagamento reale: nessun fallback simulato
      return {
        success: false,
        isSimulated: false,
        sandbox: isSandbox,
        error: 'Pi Browser non disponibile: il pagamento reale non può essere completato.',
      };
    }
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Impossibile completare il pagamento Pi SDK',
    };
  }
}
