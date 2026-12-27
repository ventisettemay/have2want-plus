// POST /api/orders/confirm — validazione server-side del ritiro (QR/PIN) di un ordine.
//
// firestore.rules non permette più al client di scrivere qrPickupValidated: la conferma
// passa da qui. Il codice di ritiro viene confrontato a tempo costante sul documento
// dell'ordine, l'attore deve essere compratore o venditore dell'ordine, e lo stato
// avanza solo da stati "in corso". Server = service account: la scrittura è autoritativa.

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
import { sameOwner } from './piPaymentOwnership';
import { resolvePiCaller } from './piCaller';
import { isValidPiIdentifier, type RouteResult } from './plansActivation';

const ORDERS_COLLECTION = 'marketplace_orders';

/** Stati da cui il ritiro può essere confermato. */
const CONFIRMABLE_STATUSES = new Set([
  'pagato_in_preparazione',
  'spedito',
  'in_consegna',
  'paid',
]);

const COMPLETED_STATUS = 'completato_ritirato';

export interface OrderConfirmationEnv extends FirebaseTokenEnv {
  FIREBASE_FIRESTORE_DATABASE_ID?: string;
}

export interface OrderConfirmationInput {
  orderId: string;
  code: string;
  accessToken: string;
  txid?: string;
}

export function isValidOrderId(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value.trim());
}

function normalizeCode(value: unknown): string {
  return String(value ?? '').trim().toUpperCase();
}

/** Confronto a tempo costante su stringhe: confronta i digest, non i caratteri. */
export async function timingSafeStringEqual(a: string, b: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const [digestA, digestB] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(a)),
    crypto.subtle.digest('SHA-256', encoder.encode(b)),
  ]);
  const bytesA = new Uint8Array(digestA);
  const bytesB = new Uint8Array(digestB);
  let diff = 0;
  for (let i = 0; i < bytesA.length; i++) diff |= bytesA[i] ^ bytesB[i];
  return diff === 0;
}

function fail(status: number, error: string, extra: Record<string, unknown> = {}): RouteResult {
  return { status, body: { success: false, ...extra, error } };
}

export async function confirmOrderPickup(
  input: OrderConfirmationInput,
  env: OrderConfirmationEnv,
  deps: { fetchImpl?: typeof fetch } = {}
): Promise<RouteResult> {
  const fetchImpl = deps.fetchImpl || fetch;

  const orderId = String(input?.orderId || '').trim();
  if (!isValidOrderId(orderId)) {
    return fail(400, 'orderId non valido.');
  }
  const submittedCode = normalizeCode(input?.code);
  if (submittedCode.length < 3 || submittedCode.length > 120) {
    return fail(400, 'Codice di ritiro mancante o non valido.');
  }
  const txid = String(input?.txid || '').trim();
  if (txid && !isValidPiIdentifier(txid)) {
    return fail(400, 'txid non valido.');
  }

  const serviceAccount = resolveFirebaseServiceAccount(env);
  if (!serviceAccount) {
    return fail(
      503,
      'FIREBASE_SERVICE_ACCOUNT non configurato: conferma ritiro non registrabile.',
      { mode: 'unconfigured' }
    );
  }

  const callerResult = await resolvePiCaller(input?.accessToken, fetchImpl);
  if (callerResult.ok === false) {
    return fail(callerResult.status, callerResult.error);
  }
  const caller = callerResult.caller;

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

  const orderRead = await getDocument(ctx, ORDERS_COLLECTION, orderId);
  if (orderRead.ok === false) {
    return fail(orderRead.status, orderRead.error);
  }
  if (orderRead.found === false) {
    return fail(404, 'Ordine non trovato.');
  }

  const order = orderRead.data;
  const isSeller = Boolean(order.sellerUid) && sameOwner(String(order.sellerUid), caller.piUid);
  const isBuyer = Boolean(order.buyerUid) && sameOwner(String(order.buyerUid), caller.piUid);
  if (!isSeller && !isBuyer) {
    return fail(403, 'Solo compratore o venditore dell’ordine possono confermare il ritiro.');
  }

  const currentStatus = String(order.status || '');
  if (order.qrPickupValidated === true || currentStatus === COMPLETED_STATUS) {
    return {
      status: 200,
      body: {
        success: true,
        alreadyConfirmed: true,
        orderId,
        status: COMPLETED_STATUS,
        qrPickupValidated: true,
        confirmedBy: String(order.pickupConfirmedBy || ''),
        confirmedAt: String(order.pickupConfirmedAt || order.updatedAt || ''),
      },
    };
  }

  const storedCode = normalizeCode(order.qrPickupCode);
  if (!storedCode) {
    return fail(409, 'Ordine senza codice di ritiro: conferma non possibile.');
  }
  if (!(await timingSafeStringEqual(submittedCode, storedCode))) {
    return fail(403, 'Codice di ritiro non valido.');
  }
  if (!CONFIRMABLE_STATUSES.has(currentStatus)) {
    return fail(
      409,
      `Stato ordine non confermabile (${currentStatus || 'sconosciuto'}): atteso pagato_in_preparazione, spedito o in_consegna.`,
      { currentStatus }
    );
  }

  const now = new Date().toISOString();
  const confirmedBy = isSeller ? 'seller' : 'buyer';

  const write = await patchDocument(ctx, ORDERS_COLLECTION, orderId, {
    status: COMPLETED_STATUS,
    qrPickupValidated: true,
    pickupConfirmedAt: now,
    pickupConfirmedBy: confirmedBy,
    updatedAt: now,
    ...(txid ? { txId: txid } : {}),
  });
  if (write.ok === false) {
    return fail(write.status, write.error || 'Aggiornamento ordine fallito.');
  }

  return {
    status: 200,
    body: {
      success: true,
      alreadyConfirmed: false,
      orderId,
      status: COMPLETED_STATUS,
      qrPickupValidated: true,
      confirmedBy,
      confirmedAt: now,
      txId: txid || null,
      cloudPersisted: true,
    },
  };
}
