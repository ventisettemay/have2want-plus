import { normalizePiFirebaseUid } from './firebaseAuthToken';

export const PI_API_BASE_URL = 'https://api.minepi.com/v2';
export const PAYMENT_OWNERSHIP_TIMEOUT_MS = 8000;

export interface OwnershipResult {
  ok: boolean;
  uid?: string;
  source?: 'pi_api' | 'store';
  status?: number;
  error?: string;
}

export function normalizeOwnerUid(value: unknown): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const withoutPrefix = raw.startsWith('pi_') ? raw.slice(3) : raw;
  return normalizePiFirebaseUid(withoutPrefix);
}

export function extractPaymentUid(payload: any): string {
  const candidates = [payload?.payment?.uid, payload?.uid, payload?.payment?.user?.uid];
  for (const candidate of candidates) {
    const value = String(candidate ?? '').trim();
    if (value) return value;
  }
  return '';
}

export function sameOwner(recordUid: string, authUid: string): boolean {
  const a = normalizeOwnerUid(recordUid);
  const b = normalizeOwnerUid(authUid);
  return Boolean(a) && Boolean(b) && a === b;
}

export async function fetchPiPaymentUid(
  paymentId: string,
  apiKey: string,
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: true; uid: string } | { ok: false; error: string }> {
  try {
    const response = await fetchImpl(
      `${PI_API_BASE_URL}/payments/${encodeURIComponent(paymentId)}`,
      {
        method: 'GET',
        headers: { Authorization: `Key ${apiKey}` },
        redirect: 'error',
        signal: AbortSignal.timeout(PAYMENT_OWNERSHIP_TIMEOUT_MS),
      }
    );
    if (!response.ok) {
      return { ok: false, error: `Pi API HTTP ${response.status}` };
    }
    const payload = await response.json().catch(() => null);
    const uid = extractPaymentUid(payload);
    if (!uid) return { ok: false, error: 'Pi API non ha restituito il proprietario del pagamento.' };
    return { ok: true, uid };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Pi API non raggiungibile.' };
  }
}

/**
 * Verifica che il pagamento appartenga al chiamante autenticato.
 * Usa il record Pi API e, se assente, il record locale; senza prova di proprietà
 * la richiesta fallisce in modo chiuso.
 */
export async function verifyPaymentOwnership(params: {
  paymentId: string;
  apiKey: string;
  authUid: string;
  loadStoreUid?: () => Promise<string | null>;
  fetchImpl?: typeof fetch;
}): Promise<OwnershipResult> {
  const { paymentId, apiKey, authUid, loadStoreUid, fetchImpl } = params;
  if (!String(authUid || '').trim()) {
    return { ok: false, status: 401, error: 'Autenticazione richiesta per operare su un pagamento.' };
  }

  const remote = await fetchPiPaymentUid(paymentId, apiKey, fetchImpl);
  if (remote.ok) {
    if (!sameOwner(remote.uid, authUid)) {
      return { ok: false, status: 403, error: 'Il pagamento non appartiene al chiamante.' };
    }
    return { ok: true, uid: remote.uid, source: 'pi_api' };
  }

  const storeUid = loadStoreUid ? await loadStoreUid().catch(() => null) : null;
  if (storeUid) {
    if (!sameOwner(storeUid, authUid)) {
      return { ok: false, status: 403, error: 'Il pagamento non appartiene al chiamante.' };
    }
    return { ok: true, uid: storeUid, source: 'store' };
  }

  return {
    ok: false,
    status: 503,
    error: 'Impossibile verificare il proprietario del pagamento: operazione rifiutata.',
  };
}
