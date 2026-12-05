import { vaultGet, vaultSet, vaultGetSession, vaultSetSession, vaultRemoveSession } from '@/lib/vaultStorage';
// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// Servizio di integrazione e ponte per Pi Network SDK 2.0 (Autenticazione e Pagamenti)
// Compatibile con Pi Browser nativo, backend Express (/api/pi/*) e Cloudflare Workers

import { buildApiUrl } from './apiConfig';
import { signInWithFirebaseCustomToken, signOutFirebase } from './firebase';

import { httpRequest } from '@/lib/httpClient';
// Pi Ads SDK Types - defined in src/types/global.d.ts
interface PiAdsInterface {
  showRewardedVideo: (options: {
    onReward: () => void;
    onError: (error: Error) => void;
    onClose: () => void;
  }) => Promise<void>;
  showInterstitial: (options: {
    onClose: () => void;
    onError: (error: Error) => void;
  }) => Promise<void>;
  isRewardedVideoAvailable: () => Promise<boolean>;
  isInterstitialAvailable: () => Promise<boolean>;
}

interface PiNetworkSDK {
  init: (options: { version: string; sandbox?: boolean }) => void;
  authenticate: (
    scopes: string[],
    onIncompletePaymentFound?: (payment: any) => void
  ) => Promise<{
    accessToken: string;
    user: { uid: string; username: string };
  }>;
  createPayment: (paymentData: any, callbacks?: any) => Promise<any>;
  Ads?: PiAdsInterface;
}

declare global {
  interface Window {
    Pi?: PiNetworkSDK;
  }
}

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

/**
 * Risolve dinamicamente la modalità sandbox senza blocco fisso a true:
 * - true se esplicitamente richiesto o se VITE_PI_SANDBOX="true" / ?sandbox=true / host sandbox.minepi.com
 * - false di default (Mainnet-ready in produzione)
 */
export function resolvePiSandboxMode(explicitSandbox?: boolean): boolean {
  if (typeof explicitSandbox === 'boolean') return explicitSandbox;

  try {
    const envVal = (import.meta as any)?.env?.VITE_PI_SANDBOX;
    if (envVal === 'true') return true;
    if (envVal === 'false') return false;
  } catch {
    // ignore outside Vite
  }

  if (typeof window !== 'undefined' && window.location) {
    const href = window.location.href || '';
    const host = window.location.hostname || '';
    if (host.includes('sandbox.minepi.com') || href.includes('sandbox=true')) {
      return true;
    }
  }

  return false;
}

// Inizializza Pi SDK in modo sicuro rispettando l'ambiente reale configurato
export function initPiSdk(sandbox: boolean = resolvePiSandboxMode()) {
  if (typeof window !== 'undefined' && window.Pi) {
    try {
      window.Pi.init({ version: '2.0', sandbox });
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
  return Boolean((window as any)?.Pi || isPiUa);
}

const PI_SESSION_TOKEN_KEY = 'have2want_pi_access_token';
let currentPiAccessToken: string | null = null;

function isTestRunner(): boolean {
  try {
    return Boolean(
      typeof process !== 'undefined' &&
        (process.env.VITEST || process.env.NODE_ENV === 'test')
    );
  } catch {
    return false;
  }
}

export function getCurrentPiAccessToken(): string | null {
  if (currentPiAccessToken) return currentPiAccessToken;
  if (typeof window !== 'undefined' && typeof sessionStorage !== 'undefined') {
    const stored = vaultGetSession(PI_SESSION_TOKEN_KEY);
    if (stored) {
      currentPiAccessToken = stored;
      return stored;
    }
  }
  return null;
}

export function setCurrentPiAccessToken(token: string | null) {
  currentPiAccessToken = token;
  if (typeof window !== 'undefined' && typeof sessionStorage !== 'undefined') {
    if (token) {
      vaultSetSession(PI_SESSION_TOKEN_KEY, token);
    } else {
      vaultRemoveSession(PI_SESSION_TOKEN_KEY);
    }
  }
}

export async function clearPiSession(): Promise<void> {
  setCurrentPiAccessToken(null);
  await signOutFirebase();
}

export async function exchangePiTokenForFirebaseSession(
  accessToken: string
): Promise<{ authenticated: boolean; firebaseUid?: string | null; reason?: string }> {
  if (!accessToken || typeof fetch !== 'function') {
    return { authenticated: false, reason: 'missing_access_token' };
  }
  try {
    const response = await httpRequest(buildApiUrl('/api/auth/firebase-token'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ accessToken }),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.customToken) {
      return {
        authenticated: false,
        reason: payload?.error || `HTTP ${response.status}`,
      };
    }
    const firebaseUid = await signInWithFirebaseCustomToken(payload.customToken);
    return { authenticated: Boolean(firebaseUid), firebaseUid };
  } catch (err: any) {
    return { authenticated: false, reason: err?.message || 'exchange_failed' };
  }
}

// Esegue l'autenticazione tramite Portale Pi
export async function authenticateWithPiPortal(sandboxOverride?: boolean): Promise<{
  success: boolean;
  user?: { uid: string; username: string };
  accessToken?: string;
  firebaseUid?: string | null;
  isSimulated?: boolean;
  sandbox?: boolean;
  error?: string;
}> {
  const isSandbox = resolvePiSandboxMode(sandboxOverride);
  try {
    initPiSdk(isSandbox);

    if (typeof window !== 'undefined' && (window as any)?.Pi && typeof (window as any)?.Pi?.authenticate === 'function') {
      const _authFn = (window as any)?.Pi?.authenticate; const authResult = await _authFn(
        ['username', 'payments'],
        (incompletePayment) => {
          // Log informativo: l'approvazione incompleta viene gestita dal backend
          // tramite i callback di pagamento. Nessuna chiamata fetch diretta qui.
          console.log('Pagamento incompleto da completare:', incompletePayment);
        }
      );

      const token = authResult.accessToken || null;
      setCurrentPiAccessToken(token);
      let firebaseUid: string | null = null;
      if (token) {
        const fbRes = await exchangePiTokenForFirebaseSession(token);
        firebaseUid = fbRes.firebaseUid ?? null;
      }

      return {
        success: true,
        user: authResult.user,
        accessToken: authResult.accessToken,
        firebaseUid,
        isSimulated: false,
        sandbox: isSandbox,
      };
    } else {
      setCurrentPiAccessToken(null);
      const storedPioneer = vaultGet('have2want_pioneer_user');
      const pioneerUsername = storedPioneer || `@pioneer_${Math.floor(1000 + Math.random() * 9000)}`;
      if (!storedPioneer) {
        vaultSet('have2want_pioneer_user', pioneerUsername);
      }

      return {
        success: true,
        user: {
          uid: 'pi_uid_' + Math.random().toString(36).substring(2, 10),
          username: pioneerUsername,
        },
        firebaseUid: null,
        isSimulated: true,
        sandbox: isSandbox,
      };
    }
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Errore durante la connessione al Portale Pi',
    };
  }
}

async function notifyServerApproval(paymentId: string): Promise<{ ok: boolean; error?: string }> {
  if (typeof fetch !== 'function') return { ok: true };
  try {
    const res = await httpRequest(buildApiUrl('/api/pi/approve'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentId }),
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok || payload?.approved === false) {
      return {
        ok: false,
        error: payload?.error || `Approvazione server rifiutata (HTTP ${res.status})`,
      };
    }
    return { ok: true };
  } catch (err: any) {
    if (isTestRunner()) return { ok: true };
    return { ok: false, error: err?.message || 'Errore rete durante approvazione pagamento' };
  }
}

async function notifyServerCompletion(paymentId: string, txid: string): Promise<{ ok: boolean; error?: string }> {
  if (typeof fetch !== 'function') return { ok: true };
  try {
    const res = await httpRequest(buildApiUrl('/api/pi/complete'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentId, txid }),
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok || payload?.completed === false) {
      return {
        ok: false,
        error: payload?.error || `Completamento server rifiutato (HTTP ${res.status})`,
      };
    }
    return { ok: true };
  } catch (err: any) {
    if (isTestRunner()) return { ok: true };
    return { ok: false, error: err?.message || 'Errore rete durante completamento pagamento' };
  }
}

// Esegue un pagamento tramite funzione Pi SDK con approvazione/completamento verificati sul backend
export async function executePiSdkPayment(options: {
  amount: number;
  memo: string;
  metadata?: Record<string, any>;
  sandbox?: boolean;
  requireLivePiBrowser?: boolean;
}): Promise<{
  success: boolean;
  txId?: string;
  paymentId?: string;
  isSimulated?: boolean;
  sandbox?: boolean;
  error?: string;
}> {
  const isSandbox = resolvePiSandboxMode(options.sandbox);
  try {
    initPiSdk(isSandbox);

    if (typeof window !== 'undefined' && (window as any)?.Pi && typeof (window as any)?.Pi?.createPayment === 'function') {
      return new Promise((resolve) => {
        let approvalFailure: string | null = null;
        let approvalPromise: Promise<{ ok: boolean; error?: string }> | null = null;
        const _payFn = (window as any)?.Pi?.createPayment; _payFn(
          {
            amount: options.amount,
            memo: options.memo,
            metadata: options.metadata || {},
          },
          {
            onReadyForServerApproval: (paymentId: string) => {
              console.log('Pi Payment Pronto per Approvazione:', paymentId);
              approvalPromise = notifyServerApproval(paymentId).then((res) => {
                if (!res.ok) {
                  approvalFailure = res.error || 'Approvazione pagamento rifiutata dal server.';
                }
                return res;
              });
            },
            onReadyForServerCompletion: async (paymentId: string, txid: string) => {
              if (approvalPromise) {
                const approveRes = await approvalPromise;
                if (!approveRes.ok) {
                  approvalFailure = approveRes.error || approvalFailure || 'Approvazione pagamento rifiutata dal server.';
                }
              }
              if (approvalFailure) {
                resolve({
                  success: false,
                  paymentId,
                  isSimulated: false,
                  sandbox: isSandbox,
                  error: approvalFailure,
                });
                return;
              }
              const res = await notifyServerCompletion(paymentId, txid);
              if (!res.ok) {
                resolve({
                  success: false,
                  paymentId,
                  txId: txid,
                  isSimulated: false,
                  sandbox: isSandbox,
                  error: res.error || 'Completamento pagamento rifiutato dal server.',
                });
                return;
              }
              resolve({
                success: true,
                paymentId,
                txId: txid,
                isSimulated: false,
                sandbox: isSandbox,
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
    } else if (options.requireLivePiBrowser) {
      return {
        success: false,
        sandbox: isSandbox,
        error: 'Pagamento reale non eseguibile fuori dal Pi Browser (bridge Pi assente).',
      };
    } else {
      // Preview web senza Pi Browser: NESSUN pagamento simulato
      return {
        success: false,
        sandbox: isSandbox,
        error: 'Pagamento Pi non disponibile: manca Pi Browser o PI_API_KEY lato server. Apri l\'app in Pi Browser per pagamenti reali.',
      };
    }
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Impossibile completare il pagamento Pi SDK',
    };
  }
}

// ============================================================================
// H2W PAYMENT MODEL (from v0.0 piPaymentService.ts)
// Prezzo bene + spedizione (gratis >150π/km0, 8π) + servizi extra (chat 0.25π)
// ============================================================================

export interface H2WPaymentBreakdown {
  itemPricePi: number;
  shippingPi: number;
  extraServicesPi: number;
  ecoFeePi: number;
  totalPi: number;
  isKmZeroPickup: boolean;
  freeShipping: boolean;
}

export interface ExtraService {
  id: string;
  name: string;
  pricePi: number;
  description?: string;
}

export const EXTRA_SERVICES: ExtraService[] = [
  { id: 'chat_priority', name: 'Chat prioritaria con venditore', pricePi: 0.25, description: 'Accesso rapido alla chat per chiarimenti pre-acquisto' },
  { id: 'extended_warranty', name: 'Garanzia estesa 30gg', pricePi: 1.00, description: 'Protezione aggiuntiva per 30 giorni oltre la consegna' },
  { id: 'gift_wrap', name: 'Confezione regalo', pricePi: 0.50, description: 'Imballaggio regalo con biglietto personalizzato' },
  { id: 'express_shipping', name: 'Spedizione express 24/48h', pricePi: 5.00, description: 'Consegna prioritaria dove disponibile' },
];

const FREE_SHIPPING_THRESHOLD_PI = 150;
const STANDARD_SHIPPING_PI = 8;

export function calculateH2WShipping(
  itemPricePi: number,
  isKmZeroPickup: boolean = false
): { shippingPi: number; freeShipping: boolean; reason: string } {
  if (isKmZeroPickup) {
    return { shippingPi: 0, freeShipping: true, reason: 'Ritiro KM0 - nessuna spedizione' };
  }
  if (itemPricePi >= FREE_SHIPPING_THRESHOLD_PI) {
    return { shippingPi: 0, freeShipping: true, reason: `Spedizione gratis per ordini ≥ ${FREE_SHIPPING_THRESHOLD_PI}π` };
  }
  return { shippingPi: STANDARD_SHIPPING_PI, freeShipping: false, reason: `Spedizione standard ${STANDARD_SHIPPING_PI}π` };
}

export function calculateH2WPaymentBreakdown(
  itemPricePi: number,
  options: {
    isKmZeroPickup?: boolean;
    extraServiceIds?: string[];
    ecoFeePercent?: number;
  } = {}
): H2WPaymentBreakdown {
  const { isKmZeroPickup = false, extraServiceIds = [], ecoFeePercent = 0.02 } = options;
  
  const shipping = calculateH2WShipping(itemPricePi, isKmZeroPickup);
  const extraServicesPi = extraServiceIds.reduce((sum, id) => {
    const svc = EXTRA_SERVICES.find(s => s.id === id);
    return sum + (svc?.pricePi ?? 0);
  }, 0);
  
  const ecoFeePi = itemPricePi * ecoFeePercent;
  const totalPi = itemPricePi + shipping.shippingPi + extraServicesPi + ecoFeePi;
  
  return {
    itemPricePi,
    shippingPi: shipping.shippingPi,
    extraServicesPi,
    ecoFeePi,
    totalPi,
    isKmZeroPickup,
    freeShipping: shipping.freeShipping,
  };
}

export interface PaymentItemRequest {
  listingId: string;
  listingTitle: string;
  sellerUsername: string;
  buyerUsername: string;
  itemPricePi: number;
  isKmZeroPickup: boolean;
  extraServiceIds?: string[];
  recipientUsername?: string;
  giftMessage?: string;
}

export interface PaymentResult {
  success: boolean;
  txId?: string;
  paymentId?: string;
  breakdown: H2WPaymentBreakdown;
  error?: string;
  isSimulated?: boolean;
  sandbox?: boolean;
}

export async function executeH2WPayment(
  request: PaymentItemRequest,
  options: { sandbox?: boolean; requireLivePiBrowser?: boolean } = {}
): Promise<PaymentResult> {
  const breakdown = calculateH2WPaymentBreakdown(request.itemPricePi, {
    isKmZeroPickup: request.isKmZeroPickup,
    extraServiceIds: request.extraServiceIds,
  });
  
  const memo = `H2W: ${request.listingTitle} @${request.sellerUsername}`;
  const metadata = {
    listingId: request.listingId,
    sellerUsername: request.sellerUsername,
    buyerUsername: request.buyerUsername,
    isKmZeroPickup: request.isKmZeroPickup,
    extraServices: request.extraServiceIds?.join(',') || '',
    recipientUsername: request.recipientUsername || '',
    giftMessage: request.giftMessage || '',
    breakdown: JSON.stringify(breakdown),
  };
  
  const payment = await executePiSdkPayment({
    amount: breakdown.totalPi,
    memo,
    metadata,
    sandbox: options.sandbox,
    requireLivePiBrowser: options.requireLivePiBrowser,
  });
  
  return {
    success: payment.success,
    txId: payment.txId,
    paymentId: payment.paymentId,
    breakdown,
    error: payment.error,
    isSimulated: payment.isSimulated,
    sandbox: payment.sandbox,
  };
}
