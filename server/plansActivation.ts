// POST /api/plans/activate — attivazione server-side dei piani commerciali a pagamento.
//
// Il client non può più scrivere piani né ricevute (firestore.rules): questa rotta
// verifica il pagamento Pi con le credenziali del server e registra con il service
// account sia user_entitlements/{uid} sia plan_purchases/{plan_paymentId}.
// Fail-closed: senza PI_API_KEY o senza service account non si attiva nulla, e la
// proprietà del pagamento viene ricontrollata qui anche se il client ha già chiamato
// /api/pi/plans/verify.

import {
  getGoogleDatastoreAccessToken,
  resolveFirebaseServiceAccount,
  type FirebaseTokenEnv,
} from './firebaseAuthToken';
import {
  documentsBaseUrl,
  getDocument,
  patchDocument,
  type FirestoreRestContext,
} from './firestoreRest';
import {
  PAYMENT_OWNERSHIP_TIMEOUT_MS,
  PI_API_BASE_URL,
  extractPaymentUid,
  sameOwner,
} from './piPaymentOwnership';
import { resolvePiCaller } from './piCaller';

export type PaidCommercialPlan = 'BASE' | 'VIP' | 'PREMIUM';
export type CommercialPlanTier = 'FREE' | PaidCommercialPlan;

export const COMMERCIAL_PLAN_PRICES_PI: Record<PaidCommercialPlan, number> = {
  BASE: 5,
  VIP: 25,
  PREMIUM: 50,
};

const PLAN_RANK: Record<CommercialPlanTier, number> = {
  FREE: 0,
  BASE: 1,
  VIP: 2,
  PREMIUM: 3,
};

const PLAN_PURCHASES_COLLECTION = 'plan_purchases';
const USER_ENTITLEMENTS_COLLECTION = 'user_entitlements';

export interface PlanActivationEnv extends FirebaseTokenEnv {
  PI_API_KEY?: string;
  FIREBASE_FIRESTORE_DATABASE_ID?: string;
}

export interface PlanActivationInput {
  planId: string;
  paymentId: string;
  txid: string;
  accessToken: string;
}

export interface RouteResult {
  status: number;
  body: Record<string, unknown>;
}

export function isPaidCommercialPlan(value: unknown): value is PaidCommercialPlan {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(COMMERCIAL_PLAN_PRICES_PI, value);
}

export function isValidPiIdentifier(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return trimmed.length >= 3 && trimmed.length <= 128 && /^[A-Za-z0-9_.:-]+$/.test(trimmed);
}

/** Stesso id usato dal client (`plan_<paymentId>`), per non duplicare le ricevute. */
export function buildPlanPurchaseId(paymentId: string): string {
  const sanitized = String(paymentId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  return `plan_${sanitized}`;
}

function resolvePaymentOwner(payment: any): string {
  const direct = String(payment?.user_uid ?? '').trim();
  return direct || extractPaymentUid(payment);
}

function fail(status: number, error: string, extra: Record<string, unknown> = {}): RouteResult {
  return { status, body: { success: false, ...extra, error } };
}

export async function activateCommercialPlan(
  input: PlanActivationInput,
  env: PlanActivationEnv,
  deps: { fetchImpl?: typeof fetch } = {}
): Promise<RouteResult> {
  const fetchImpl = deps.fetchImpl || fetch;

  const planId = String(input?.planId || '').toUpperCase().trim();
  if (!isPaidCommercialPlan(planId)) {
    return fail(400, 'Piano commerciale non valido (ammessi: BASE, VIP, PREMIUM).');
  }
  const pricePi = COMMERCIAL_PLAN_PRICES_PI[planId];

  const paymentId = String(input?.paymentId || '').trim();
  const txid = String(input?.txid || '').trim();
  if (!isValidPiIdentifier(paymentId) || !isValidPiIdentifier(txid)) {
    return fail(400, 'paymentId e txid validi obbligatori per attivare il piano.');
  }

  const apiKey = String(env?.PI_API_KEY || '').trim();
  if (!apiKey) {
    return fail(
      503,
      'PI_API_KEY non configurata sul server: attivazione non verificabile.',
      { mode: 'unconfigured' }
    );
  }

  const serviceAccount = resolveFirebaseServiceAccount(env);
  if (!serviceAccount) {
    return fail(
      503,
      'FIREBASE_SERVICE_ACCOUNT non configurato: attivazione non registrabile.',
      { mode: 'unconfigured' }
    );
  }

  const callerResult = await resolvePiCaller(input?.accessToken, fetchImpl);
  if (callerResult.ok === false) {
    return fail(callerResult.status, callerResult.error);
  }
  const caller = callerResult.caller;

  let payment: any = null;
  try {
    const upstream = await fetchImpl(
      `${PI_API_BASE_URL}/payments/${encodeURIComponent(paymentId)}`,
      {
        method: 'GET',
        headers: { Authorization: `Key ${apiKey}` },
        redirect: 'error',
        signal: AbortSignal.timeout(PAYMENT_OWNERSHIP_TIMEOUT_MS),
      }
    );
    payment = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return fail(
        upstream.status === 404 ? 404 : 502,
        payment?.message || `Pi API HTTP ${upstream.status}`
      );
    }
  } catch (err: any) {
    return fail(502, err?.message || 'Pi API non raggiungibile: pagamento non verificato.');
  }

  const settledAmount = Number(payment?.amount ?? 0);
  const serverTxId = String(payment?.transaction?.txid ?? '').trim();
  const completed = Boolean(payment?.status?.developer_completed) || Boolean(serverTxId);
  if (!completed) {
    return fail(409, 'Pagamento non completato su Pi: piano non attivato.');
  }
  if (!Number.isFinite(settledAmount) || settledAmount < pricePi) {
    return fail(
      409,
      `Importo pagato insufficiente per il piano ${planId} (${settledAmount} π < ${pricePi} π).`
    );
  }

  const paymentOwner = resolvePaymentOwner(payment);
  if (!paymentOwner) {
    return fail(409, 'Pi API non ha restituito il proprietario del pagamento: attivazione rifiutata.');
  }
  if (!sameOwner(paymentOwner, caller.piUid)) {
    return fail(403, 'Il pagamento non appartiene al chiamante.');
  }

  const effectiveTxId = serverTxId || txid;
  if (serverTxId && txid !== serverTxId) {
    return fail(409, 'txid incoerente con la transazione verificata su Pi.');
  }

  let accessToken: string;
  try {
    accessToken = await getGoogleDatastoreAccessToken(serviceAccount);
  } catch (err: any) {
    return fail(503, err?.message || 'Token admin Firestore non disponibile.');
  }

  const ctx: FirestoreRestContext = {
    accessToken,
    baseUrl: documentsBaseUrl(
      serviceAccount.project_id,
      env?.FIREBASE_FIRESTORE_DATABASE_ID || serviceAccount.database_id
    ),
    fetchImpl,
  };

  const purchaseId = buildPlanPurchaseId(paymentId);
  const receiptRead = await getDocument(ctx, PLAN_PURCHASES_COLLECTION, purchaseId);
  if (receiptRead.ok === false) {
    return fail(receiptRead.status, receiptRead.error);
  }

  const entitlementRead = await getDocument(ctx, USER_ENTITLEMENTS_COLLECTION, caller.uid);
  if (entitlementRead.ok === false) {
    return fail(entitlementRead.status, entitlementRead.error);
  }

  // Idempotenza: la ricevuta completata è la prova che l'attivazione è già avvenuta.
  if (receiptRead.found === true && receiptRead.data.status === 'completato') {
    const currentPlan = entitlementRead.found
      ? (String(entitlementRead.data.activePlan || 'FREE') as CommercialPlanTier)
      : 'FREE';
    return {
      status: 200,
      body: {
        success: true,
        alreadyActivated: true,
        planId: receiptRead.data.planId || planId,
        activePlan: PLAN_RANK[currentPlan] === undefined ? planId : currentPlan,
        purchaseId,
        status: 'completato',
        cloudPersisted: true,
      },
    };
  }

  const existing = entitlementRead.found === true ? entitlementRead.data : {};
  const existingPlan = String(existing.activePlan || 'FREE') as CommercialPlanTier;
  const existingRank = PLAN_RANK[existingPlan] ?? 0;
  const nextRank = Math.max(existingRank, PLAN_RANK[planId]);
  const nextPlan =
    (Object.keys(PLAN_RANK) as CommercialPlanTier[]).find((tier) => PLAN_RANK[tier] === nextRank) ||
    planId;
  const previousPurchases = Array.isArray(existing.purchasedPlans)
    ? (existing.purchasedPlans as unknown[]).filter(isPaidCommercialPlan)
    : [];
  const purchasedPlans = Array.from(new Set<PaidCommercialPlan>([...previousPurchases, planId])).slice(0, 5);

  const now = new Date().toISOString();
  const username = caller.username || String(existing.username || '');

  const entitlementWrite = await patchDocument(
    ctx,
    USER_ENTITLEMENTS_COLLECTION,
    caller.uid,
    {
      userUid: caller.uid,
      username,
      activePlan: nextPlan,
      purchasedPlans,
      lastPaymentId: paymentId,
      lastTxId: effectiveTxId,
      updatedAt: now,
    },
    { create: entitlementRead.found === false }
  );
  if (entitlementWrite.ok === false) {
    return fail(entitlementWrite.status, entitlementWrite.error || 'Scrittura del piano fallita.');
  }

  const receiptWrite = await patchDocument(
    ctx,
    PLAN_PURCHASES_COLLECTION,
    purchaseId,
    {
      id: purchaseId,
      userUid: caller.uid,
      username,
      planId,
      amountPi: pricePi,
      paymentId,
      txid: effectiveTxId,
      status: 'completato',
      verificationMode: 'live_pi_api',
      createdAt: receiptRead.found === true ? String(receiptRead.data.createdAt || now) : now,
      updatedAt: now,
    },
    { create: receiptRead.found === false }
  );
  if (receiptWrite.ok === false) {
    return {
      status: 502,
      body: {
        success: false,
        entitlementPersisted: true,
        planId,
        activePlan: nextPlan,
        error: receiptWrite.error || 'Ricevuta non registrata: riprova per completarla.',
      },
    };
  }

  return {
    status: 200,
    body: {
      success: true,
      alreadyActivated: false,
      planId,
      activePlan: nextPlan,
      purchasedPlans,
      purchaseId,
      status: 'completato',
      amountPi: pricePi,
      paymentId,
      txid: effectiveTxId,
      cloudPersisted: true,
      verifiedAt: now,
    },
  };
}
