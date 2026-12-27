// Identità del chiamante per le rotte server riservate: il token Pi (Bearer) viene
// verificato contro /v2/me e convertito nello stesso uid Firebase usato dal client
// (normalizePiFirebaseUid), così i documenti scritti dal server corrispondono a
// quelli letti da user_entitlements/{uid} e marketplace_orders.

import { normalizePiFirebaseUid } from './firebaseAuthToken';
import { PAYMENT_OWNERSHIP_TIMEOUT_MS, PI_API_BASE_URL } from './piPaymentOwnership';

export interface PiCaller {
  /** uid grezzo restituito da Pi (es. "abc123..."). */
  piUid: string;
  /** uid Firebase normalizzato: chiave dei documenti utente. */
  uid: string;
  username: string;
}

export type PiCallerResult =
  | { ok: true; caller: PiCaller }
  | { ok: false; status: number; error: string };

export async function resolvePiCaller(
  accessToken: string,
  fetchImpl: typeof fetch = fetch
): Promise<PiCallerResult> {
  const token = String(accessToken || '').trim();
  if (!token) {
    return { ok: false, status: 401, error: 'Token Pi Pioneer obbligatorio.' };
  }

  try {
    const res = await fetchImpl(`${PI_API_BASE_URL}/me`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
      redirect: 'error',
      signal: AbortSignal.timeout(PAYMENT_OWNERSHIP_TIMEOUT_MS),
    });
    if (!res.ok) {
      return { ok: false, status: 401, error: 'Token Pi non valido o scaduto.' };
    }
    const me: any = await res.json().catch(() => ({}));
    const piUid = String(me?.uid ?? '').trim();
    const uid = normalizePiFirebaseUid(piUid);
    if (!piUid || !uid) {
      return { ok: false, status: 401, error: 'Pi API non ha restituito un uid valido.' };
    }
    return {
      ok: true,
      caller: { piUid, uid, username: String(me?.username ?? '').trim() },
    };
  } catch (err: any) {
    return { ok: false, status: 502, error: err?.message || 'Pi API non raggiungibile.' };
  }
}
