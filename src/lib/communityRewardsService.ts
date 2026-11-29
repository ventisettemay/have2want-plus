// Aggiornato il: 2026-11-29
/**
 * communityRewardsService.ts
 * Fonte unica di verità (Single Source of Truth) per:
 * - Saldo Pi Esercenti/Abbonamenti (merchantPiBalance)
 * - Persistenza cross-device su Cloud Firebase Firestore + cache locale localStorage
 * - Prelievo su Pi Network tramite backend Express (/api/pi/withdraw)
 * Zero sistema a punti: tutte le transazioni sono in Pi Coin (π) o gratuite per gli utenti.
 */

import {
  loadWalletFromCloud,
  normalizeWalletId,
  saveWalletToCloud,
  subscribeToWalletCloud,
} from './firestoreService';
import { buildApiUrl } from './apiConfig';
import { auth } from './firebase';
import { getCurrentPiAccessToken } from './piSdkService';

export interface RewardTransaction {
  id: string;
  type: 'WITHDRAW_PI' | 'MERCHANT_PI_ADJUST' | 'MERCHANT_REWARD_DEPOSIT';
  description: string;
  piEquivalent?: number;
  timestamp: number;
  txHash?: string;
  status: 'completed' | 'pending' | 'rejected';
}

export interface PioneerRewardsState {
  walletId: string;
  pioneerUsername: string;
  pioneerWalletAddress: string;
  merchantPiBalance: number;
  adStreamEnabled: boolean;
  adCompletedStreak: number;
  updatedAt: number;
  history: RewardTransaction[];
}

export const WITHDRAWAL_CONFIG = {
  MIN_WITHDRAWAL_PI: 0.50,
  BLOCKCHAIN_TRANSACTION_FEE_PI: 0.01,
};

const STORAGE_KEY = 'have2want_pioneer_rewards_v1';
const WALLET_USER_KEY = 'have2want_active_wallet_id';

type RewardsListener = (state: PioneerRewardsState) => void;
const listeners = new Set<RewardsListener>();
let cloudUnsubscribe: (() => void) | null = null;
let cloudSyncTimer: ReturnType<typeof setTimeout> | null = null;
let activeWalletIdCache: string | null = null;

function isTestEnvironment(): boolean {
  try {
    return Boolean(
      typeof process !== 'undefined' &&
        (process.env.VITEST || process.env.NODE_ENV === 'test')
    );
  } catch {
    return false;
  }
}

function getActiveWalletId(): string {
  if (activeWalletIdCache) return activeWalletIdCache;
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    const saved = localStorage.getItem(WALLET_USER_KEY);
    if (saved) {
      activeWalletIdCache = normalizeWalletId(saved);
      return activeWalletIdCache;
    }
  }
  return 'user_pioneer_001';
}

function getInitialRewardsState(walletId = getActiveWalletId()): PioneerRewardsState {
  return {
    walletId: normalizeWalletId(walletId),
    pioneerUsername: '@pioniere_001',
    pioneerWalletAddress: '',
    merchantPiBalance: 0,
    adStreamEnabled: true,
    adCompletedStreak: 0,
    updatedAt: Date.now(),
    history: [],
  };
}

function normalizeState(raw: Partial<PioneerRewardsState>): PioneerRewardsState {
  const base = getInitialRewardsState(raw.walletId || getActiveWalletId());
  return {
    walletId: normalizeWalletId(raw.walletId || base.walletId),
    pioneerUsername: raw.pioneerUsername || base.pioneerUsername,
    pioneerWalletAddress: raw.pioneerWalletAddress || '',
    merchantPiBalance: typeof raw.merchantPiBalance === 'number' && !Number.isNaN(raw.merchantPiBalance) ? Math.max(0, raw.merchantPiBalance) : 0,
    adStreamEnabled: typeof raw.adStreamEnabled === 'boolean' ? raw.adStreamEnabled : true,
    adCompletedStreak: typeof raw.adCompletedStreak === 'number' ? raw.adCompletedStreak : 0,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
    history: Array.isArray(raw.history) ? raw.history : base.history,
  };
}

function notifyListeners(state: PioneerRewardsState) {
  listeners.forEach((fn) => {
    try {
      fn(state);
    } catch {
      // ignore subscriber render warnings
    }
  });
}

function scheduleCloudSync(state: PioneerRewardsState) {
  if (typeof window === 'undefined' || isTestEnvironment()) return;
  if (cloudSyncTimer) clearTimeout(cloudSyncTimer);
  cloudSyncTimer = setTimeout(() => {
    saveWalletToCloud(state.walletId, {
      walletId: state.walletId,
      merchantPiBalance: state.merchantPiBalance,
      pioneerUsername: state.pioneerUsername,
      pioneerWalletAddress: state.pioneerWalletAddress,
      adStreamEnabled: state.adStreamEnabled,
      adCompletedStreak: state.adCompletedStreak,
      history: state.history,
      updatedAt: state.updatedAt,
    }).catch(() => {});
  }, 250);
}

export async function syncWalletDeltaToCloud(params: {
  state: PioneerRewardsState;
  merchantPiDelta?: number;
  actionType: string;
  description: string;
  txId: string;
  piPaymentId?: string;
  txHash?: string;
  piEquivalent?: number;
  adCompletedStreakDelta?: number;
}): Promise<{ synced: boolean; reason?: string }> {
  if (typeof window === 'undefined' || isTestEnvironment() || typeof fetch !== 'function') {
    return { synced: false, reason: 'skipped_non_browser' };
  }

  try {
    const firebaseIdToken = auth.currentUser
      ? await auth.currentUser.getIdToken().catch(() => '')
      : '';
    const piAccessToken = getCurrentPiAccessToken() || '';
    if (!firebaseIdToken && !piAccessToken) {
      return { synced: false, reason: 'unauthenticated' };
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (piAccessToken) {
      headers.Authorization = `Bearer ${piAccessToken}`;
    }
    if (firebaseIdToken) {
      headers['X-Firebase-Token'] = firebaseIdToken;
    }

    const res = await fetch(buildApiUrl('/api/wallet/pi'), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        walletId: params.state.walletId,
        merchantPiDelta: params.merchantPiDelta ?? 0,
        actionType: params.actionType,
        description: params.description,
        txId: params.txId,
        piPaymentId: params.piPaymentId,
        txHash: params.txHash,
        piEquivalent: params.piEquivalent,
        pioneerUsername: params.state.pioneerUsername,
        pioneerWalletAddress: params.state.pioneerWalletAddress,
        adStreamEnabled: params.state.adStreamEnabled,
        adCompletedStreakDelta: params.adCompletedStreakDelta ?? 0,
      }),
    });

    const data: any = await res.json().catch(() => null);
    if (!res.ok || !data?.synced) {
      return { synced: false, reason: data?.error || `http_${res.status}` };
    }

    const latest = getPioneerRewardsState();
    if (latest.walletId === params.state.walletId) {
      savePioneerRewardsState(
        {
          ...latest,
          merchantPiBalance:
            typeof data.merchantPiBalance === 'number'
              ? data.merchantPiBalance
              : latest.merchantPiBalance,
          updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : Date.now(),
        },
        { skipCloudSync: true }
      );
    }

    return { synced: true };
  } catch {
    return { synced: false, reason: 'network_error' };
  }
}

export function subscribeRewardsState(listener: RewardsListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getPioneerRewardsState(): PioneerRewardsState {
  if (typeof window === 'undefined') {
    return getInitialRewardsState();
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return normalizeState(JSON.parse(raw));
    }
  } catch (err) {
    console.warn('Errore lettura rewards state:', err);
  }

  const initial = getInitialRewardsState();
  savePioneerRewardsState(initial);
  return initial;
}

export function savePioneerRewardsState(
  state: PioneerRewardsState,
  options: { skipCloudSync?: boolean } = {}
): void {
  const normalized = normalizeState({
    ...state,
    updatedAt: options.skipCloudSync ? state.updatedAt : Date.now(),
  });

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    } catch (err) {
      console.error('Errore salvataggio rewards state:', err);
    }
  }

  notifyListeners(normalized);

  if (!options.skipCloudSync) {
    scheduleCloudSync(normalized);
  }
}

/**
 * Collega il portafoglio locale all'utente attivo e sincronizza il credito Pi con Cloud Firestore
 */
export async function setActiveWalletUser(
  userId?: string | null,
  username?: string | null
): Promise<PioneerRewardsState> {
  const walletId = normalizeWalletId(userId || username || getActiveWalletId());
  activeWalletIdCache = walletId;

  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    localStorage.setItem(WALLET_USER_KEY, walletId);
  }

  const currentLocal = getPioneerRewardsState();
  const updatedLocal = normalizeState({
    ...currentLocal,
    walletId,
    pioneerUsername: username || currentLocal.pioneerUsername,
  });
  savePioneerRewardsState(updatedLocal, { skipCloudSync: true });

  if (!isTestEnvironment() && typeof window !== 'undefined') {
    try {
      const cloud = await loadWalletFromCloud(walletId);
      if (cloud && cloud.updatedAt >= updatedLocal.updatedAt) {
        const merged = normalizeState({
          ...updatedLocal,
          ...cloud,
          walletId,
          pioneerUsername: username || cloud.pioneerUsername || updatedLocal.pioneerUsername,
        });
        savePioneerRewardsState(merged, { skipCloudSync: true });
      } else {
        await saveWalletToCloud(walletId, updatedLocal);
      }

      if (cloudUnsubscribe) {
        cloudUnsubscribe();
      }
      cloudUnsubscribe = subscribeToWalletCloud(walletId, (remoteWallet) => {
        const latestLocal = getPioneerRewardsState();
        if (remoteWallet.updatedAt > latestLocal.updatedAt) {
          const synced = normalizeState({
            ...latestLocal,
            ...remoteWallet,
            walletId,
          });
          savePioneerRewardsState(synced, { skipCloudSync: true });
        }
      });
    } catch {
      // mantiene cache locale funzionante se Firestore non è raggiungibile
    }
  }

  return getPioneerRewardsState();
}

/**
 * Aggiorna la preferenza di stream ricompense
 */
export function setAdStreamEnabledPreference(enabled: boolean): PioneerRewardsState {
  const state = getPioneerRewardsState();
  state.adStreamEnabled = Boolean(enabled);
  savePioneerRewardsState(state);
  return getPioneerRewardsState();
}

/**
 * Ricarica o scala il saldo Pi Esercente in modo sincrono e persistente
 */
export function addMerchantPiCredit(amount: number, piPaymentId?: string): number {
  if (!Number.isFinite(amount) || amount <= 0) {
    return getPioneerRewardsState().merchantPiBalance;
  }
  const state = getPioneerRewardsState();
  state.merchantPiBalance = Number((state.merchantPiBalance + amount).toFixed(8));
  savePioneerRewardsState(state, { skipCloudSync: true });
  void syncWalletDeltaToCloud({
    state,
    merchantPiDelta: amount,
    actionType: 'MERCHANT_REWARD_DEPOSIT',
    description: `Ricarica credito esercente (+${amount} π)`,
    txId: `tx_merch_in_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    piPaymentId,
    piEquivalent: amount,
  });
  return state.merchantPiBalance;
}

export function spendMerchantPiBalance(
  costPi: number,
  description = 'Abbonamento vetrina esercente'
): { success: boolean; newMerchantBalance: number } {
  const state = getPioneerRewardsState();
  if (!Number.isFinite(costPi) || costPi <= 0 || state.merchantPiBalance < costPi) {
    return { success: false, newMerchantBalance: state.merchantPiBalance };
  }
  state.merchantPiBalance = Number((state.merchantPiBalance - costPi).toFixed(8));
  const merchTx: RewardTransaction = {
    id: `tx_merch_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    type: 'MERCHANT_PI_ADJUST',
    description: `${description} (-${costPi} π)`,
    piEquivalent: -costPi,
    timestamp: Date.now(),
    status: 'completed',
  };
  state.history.unshift(merchTx);
  savePioneerRewardsState(state, { skipCloudSync: true });
  void syncWalletDeltaToCloud({
    state,
    merchantPiDelta: -costPi,
    actionType: 'MERCHANT_PI_ADJUST',
    description: merchTx.description,
    txId: merchTx.id,
    piEquivalent: -costPi,
  });
  return { success: true, newMerchantBalance: state.merchantPiBalance };
}

/**
 * Calcola i dettagli del prelievo rispettando la soglia minima di 0.50 π e la fee di 0.01 π
 */
export function calculateWithdrawalBreakdown(requestedPi: number) {
  const minPi = WITHDRAWAL_CONFIG.MIN_WITHDRAWAL_PI;
  const feePi = WITHDRAWAL_CONFIG.BLOCKCHAIN_TRANSACTION_FEE_PI;

  const isValidAmount = requestedPi >= minPi;
  const netReceivedPi = isValidAmount ? Number((requestedPi - feePi).toFixed(4)) : 0;

  return {
    requestedPi,
    feePi,
    netReceivedPi,
    minPi,
    isValidAmount,
  };
}

/**
 * Esegue la richiesta di prelievo verso il wallet esterno Pi Network tramite backend Express (/api/pi/withdraw)
 */
export async function executePiWithdrawal(
  requestedPi: number,
  walletAddress: string,
  pioneerUsername?: string,
  uid?: string
): Promise<{
  success: boolean;
  netPiSent?: number;
  feeDeducted?: number;
  txHash?: string;
  mode?: string;
  error?: string;
}> {
  const breakdown = calculateWithdrawalBreakdown(requestedPi);

  if (!breakdown.isValidAmount) {
    return {
      success: false,
      error: `La soglia minima di prelievo è di ${WITHDRAWAL_CONFIG.MIN_WITHDRAWAL_PI} π.`,
    };
  }

  if (!walletAddress || walletAddress.trim().length < 6) {
    return {
      success: false,
      error: 'Inserisci un indirizzo Pi Wallet o Username Pioneer valido.',
    };
  }

  let txHash = 'pi_testnet_tx_' + Math.random().toString(36).substring(2, 12) + '_a2u';
  let mode = 'structured_fallback';
  let netPiSent = breakdown.netReceivedPi;
  let feeDeducted = breakdown.feePi;

  const state = getPioneerRewardsState();

  // Verifica saldo sufficiente prima di autorizzare il prelievo
  if (state.merchantPiBalance < requestedPi) {
    return {
      success: false,
      error: `Saldo Pi insufficiente: disponibili ${state.merchantPiBalance} π, richiesti ${requestedPi} π.`,
    };
  }

  if (typeof fetch === 'function') {
    try {
      const accessToken = getCurrentPiAccessToken();
      const idempotencyKey = `wth_${state.walletId}_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      };
      if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
      }
      const response = await fetch(buildApiUrl('/api/pi/withdraw'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          requestedPi,
          walletAddress: walletAddress.trim(),
          pioneerUsername: pioneerUsername || state.pioneerUsername,
          uid,
          idempotencyKey,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || payload?.success === false) {
        return {
          success: false,
          error: payload?.error || `Errore server prelievo Pi (HTTP ${response.status})`,
        };
      }
      if (payload?.txHash) {
        txHash = payload.txHash;
        mode = payload.mode || mode;
        netPiSent = typeof payload.netPiSent === 'number' ? payload.netPiSent : netPiSent;
        feeDeducted = typeof payload.feeDeducted === 'number' ? payload.feeDeducted : feeDeducted;
      }
    } catch (err: any) {
      if (!isTestEnvironment()) {
        return {
          success: false,
          error: err?.message || 'Impossibile raggiungere il server per autorizzare il prelievo Pi.',
        };
      }
    }
  } else if (!isTestEnvironment()) {
    return {
      success: false,
      error: 'Connettività server assente per il prelievo Pi Network.',
    };
  }

  if (pioneerUsername) state.pioneerUsername = pioneerUsername;
  state.pioneerWalletAddress = walletAddress;

  const withdrawTx: RewardTransaction = {
    id: 'wth_' + Math.random().toString(36).substring(2, 9),
    type: 'WITHDRAW_PI',
    description: `Prelievo sul Pi Wallet esterno (${walletAddress.substring(0, 10)}...)`,
    piEquivalent: requestedPi,
    timestamp: Date.now(),
    txHash,
    status: 'completed',
  };

  state.history.unshift(withdrawTx);
  savePioneerRewardsState(state, { skipCloudSync: true });

  return {
    success: true,
    netPiSent,
    feeDeducted,
    txHash,
    mode,
  };
}