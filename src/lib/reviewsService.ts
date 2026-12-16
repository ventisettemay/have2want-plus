// Recensioni post-consegna: una sola recensione per ordine, salvata su Firestore.
// La validazione e i controlli di accesso sono funzioni pure, così sono verificabili.

import { collection, doc, getDoc, onSnapshot, orderBy, query, setDoc, where, limit, serverTimestamp } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

function cleanData(obj: any): any {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) return obj.map(cleanData);
  if (typeof obj === 'object' && !(obj instanceof Date)) {
    return Object.fromEntries(
      Object.entries(obj)
        .filter(([, value]) => value !== undefined)
        .map(([key, value]) => [key, cleanData(value)])
    );
  }
  return obj;
}

export const REVIEWS_COLLECTION = 'order_reviews';
const ORDERS_COLLECTION = 'marketplace_orders';
const DELIVERED_STATUSES = ['completato_ritirato', 'delivered', 'completed', 'consegnato'];

export interface OrderReviewInput {
  orderId: string;
  rating: number;
  comment?: string;
  sellerUid?: string;
}

export interface ReviewValidation {
  ok: boolean;
  error?: string;
  rating?: number;
  comment?: string;
}

export interface OrderReview {
  id: string;
  orderId: string;
  buyerUid: string;
  sellerUid: string;
  rating: number;
  comment: string;
  createdAt?: string;
}

export function validateReviewInput(input: Partial<OrderReviewInput>): ReviewValidation {
  const orderId = String(input?.orderId ?? '').trim();
  if (!orderId) return { ok: false, error: 'Ordine mancante.' };
  const rating = Number(input?.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { ok: false, error: 'La valutazione deve essere un numero intero da 1 a 5.' };
  }
  const comment = String(input?.comment ?? '').trim().slice(0, 1000);
  return { ok: true, rating, comment };
}

export function buildReviewDocId(orderId: string): string {
  return String(orderId || '').trim();
}

export function isDeliveredStatus(status: unknown): boolean {
  return DELIVERED_STATUSES.includes(String(status ?? '').toLowerCase());
}

export function canReviewOrder(
  order: Record<string, any> | null | undefined,
  uid: string
): { ok: boolean; error?: string; sellerUid?: string } {
  if (!uid) return { ok: false, error: 'Devi essere autenticato per recensire.' };
  if (!order) return { ok: false, error: 'Ordine non trovato.' };
  const buyerUid = String(order.buyerUid || order.userId || '');
  if (buyerUid !== uid) return { ok: false, error: 'Solo chi ha effettuato l\'ordine può recensirlo.' };
  if (!isDeliveredStatus(order.status)) {
    return { ok: false, error: 'Puoi recensire solo dopo la consegna effettiva.' };
  }
  const sellerUid = String(order.sellerUid || order.ownerUid || order.merchantId || '');
  if (!sellerUid) return { ok: false, error: 'Venditore non identificabile su questo ordine.' };
  return { ok: true, sellerUid };
}

export function summarizeReviews(reviews: OrderReview[]): {
  count: number;
  average: number | null;
  distribution: Record<number, number>;
} {
  const valid = (reviews || []).filter((r) => Number.isInteger(r?.rating) && r.rating >= 1 && r.rating <= 5);
  const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const review of valid) distribution[review.rating] += 1;
  if (!valid.length) return { count: 0, average: null, distribution };
  const total = valid.reduce((sum, r) => sum + r.rating, 0);
  return { count: valid.length, average: Number((total / valid.length).toFixed(2)), distribution };
}

export async function submitOrderReview(
  input: OrderReviewInput
): Promise<{ ok: boolean; error?: string; review?: OrderReview }> {
  const validation = validateReviewInput(input);
  if (!validation.ok) return { ok: false, error: validation.error };

  const uid = auth.currentUser?.uid;
  if (!uid) return { ok: false, error: 'Devi essere autenticato per recensire.' };

  const orderId = buildReviewDocId(input.orderId);
  try {
    const orderSnap = await getDoc(doc(db, ORDERS_COLLECTION, orderId));
    const order = orderSnap.exists() ? (orderSnap.data() as Record<string, any>) : null;
    const allowed = canReviewOrder(order, uid);
    if (!allowed.ok) return { ok: false, error: allowed.error };

    const reviewRef = doc(db, REVIEWS_COLLECTION, orderId);
    const existing = await getDoc(reviewRef);
    if (existing.exists()) {
      return { ok: false, error: 'Questo ordine è già stato recensito.' };
    }

    const review: OrderReview = {
      id: orderId,
      orderId,
      buyerUid: uid,
      sellerUid: input.sellerUid || allowed.sellerUid || '',
      rating: validation.rating as number,
      comment: validation.comment || '',
      createdAt: new Date().toISOString(),
    };
    await setDoc(
      reviewRef,
      cleanData({ ...review, serverTimestamp: serverTimestamp() }),
      { merge: false }
    );
    return { ok: true, review };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${REVIEWS_COLLECTION}/${orderId}`, {
      silentReturn: true,
    });
    return { ok: false, error: 'Salvataggio della recensione non riuscito.' };
  }
}

export function subscribeToSellerReviews(
  sellerUid: string,
  callback: (reviews: OrderReview[]) => void
): () => void {
  if (!sellerUid) {
    callback([]);
    return () => {};
  }
  try {
    return onSnapshot(
      query(
        collection(db, REVIEWS_COLLECTION),
        where('sellerUid', '==', sellerUid),
        orderBy('createdAt', 'desc'),
        limit(100)
      ),
      (snapshot) =>
        callback(
          snapshot.docs.map((d) => ({ ...(d.data() as Record<string, any>), id: d.id })) as OrderReview[]
        ),
      () => callback([])
    );
  } catch {
    callback([]);
    return () => {};
  }
}

export function subscribeToOrderReview(
  orderId: string,
  callback: (review: OrderReview | null) => void
): () => void {
  if (!orderId) {
    callback(null);
    return () => {};
  }
  try {
    return onSnapshot(
      doc(db, REVIEWS_COLLECTION, orderId),
      (snap) => callback(snap.exists() ? ({ ...(snap.data() as Record<string, any>), id: snap.id } as OrderReview) : null),
      () => callback(null)
    );
  } catch {
    callback(null);
    return () => {};
  }
}
