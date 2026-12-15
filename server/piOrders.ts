// SEC_12 — Registro ordini Pi lato server.
// L'ordine è creato solo dal server, legato all'identità Pi verificata e usato
// per confrontare il pagamento recuperato da Pi prima di approvarlo o completarlo.

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { normalizePiFirebaseUid } from './firebaseAuthToken';

const STORE_PATH = path.resolve(process.cwd(), '.runtime-pi-orders.json');

export type PiOrderStatus = 'created' | 'approved' | 'completed' | 'cancelled' | 'failed';

export interface PiOrder {
  orderId: string;
  userId: string;
  amountPi: number;
  currency: 'PI';
  metadata: Record<string, unknown>;
  status: PiOrderStatus;
  paymentId?: string;
  txid?: string;
  idempotencyKey: string;
  createdAt: number;
  updatedAt: number;
}

export interface PiPaymentSnapshot {
  identifier?: string;
  user_uid?: string;
  amount?: number | string;
  currency?: string;
  metadata?: Record<string, unknown> | string | null;
  status?: Record<string, boolean> | string;
  transaction?: { txid?: string; verified?: boolean } | null;
}

const AMOUNT_TOLERANCE = 1e-9;

let orders = new Map<string, PiOrder>();
let loaded = false;

function loadOrders(): void {
  if (loaded) return;
  loaded = true;
  try {
    if (!fs.existsSync(STORE_PATH)) return;
    const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
    if (Array.isArray(parsed)) {
      for (const order of parsed as PiOrder[]) {
        if (order?.orderId) orders.set(order.orderId, order);
      }
    }
  } catch {
    orders = new Map();
  }
}

function persistOrders(): void {
  try {
    fs.writeFileSync(STORE_PATH, JSON.stringify([...orders.values()], null, 2), 'utf8');
  } catch {
    // La persistenza locale non è disponibile (runtime edge): resta la memoria.
  }
}

export function resetPiOrdersForTests(): void {
  orders = new Map();
  loaded = true;
  try {
    if (fs.existsSync(STORE_PATH)) fs.unlinkSync(STORE_PATH);
  } catch {
    // ignorato: nessun file da rimuovere
  }
}

function nowMs(): number {
  return Date.now();
}

function roundPiAmount(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

export function normalizePiAmount(value: unknown): number | null {
  const amount = typeof value === 'string' ? Number(value) : typeof value === 'number' ? value : NaN;
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return roundPiAmount(amount);
}

export function createPiOrder(input: {
  userId: string;
  amountPi: number | string;
  metadata?: Record<string, unknown>;
  idempotencyKey: string;
}): { order: PiOrder; duplicate: boolean } {
  loadOrders();

  const userId = normalizePiFirebaseUid(input.userId);
  if (!userId) {
    throw new Error('identità utente non valida');
  }
  const amountPi = normalizePiAmount(input.amountPi);
  if (amountPi === null) {
    throw new Error('importo non valido');
  }
  const idempotencyKey = String(input.idempotencyKey || '').trim();
  if (idempotencyKey.length < 8) {
    throw new Error('chiave di idempotenza non valida');
  }

  const existing = [...orders.values()].find(
    (o) => o.userId === userId && o.idempotencyKey === idempotencyKey
  );
  if (existing) {
    return { order: existing, duplicate: true };
  }

  const timestamp = nowMs();
  const order: PiOrder = {
    orderId: `ord_${crypto.randomBytes(12).toString('hex')}`,
    userId,
    amountPi,
    currency: 'PI',
    metadata: input.metadata && typeof input.metadata === 'object' ? { ...input.metadata } : {},
    status: 'created',
    idempotencyKey,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  orders.set(order.orderId, order);
  persistOrders();
  return { order, duplicate: false };
}

export function getPiOrder(orderId: string): PiOrder | null {
  loadOrders();
  return orders.get(orderId) || null;
}

export function findPiOrderByPaymentId(paymentId: string): PiOrder | null {
  loadOrders();
  if (!paymentId) return null;
  for (const order of orders.values()) {
    if (order.paymentId === paymentId) return order;
  }
  return null;
}

export function listPiOrdersByUser(userId: string): PiOrder[] {
  loadOrders();
  const normalized = normalizePiFirebaseUid(userId);
  return [...orders.values()]
    .filter((o) => o.userId === normalized)
    .sort((a, b) => b.createdAt - a.createdAt);
}

function updateOrder(orderId: string, patch: Partial<PiOrder>): PiOrder {
  const current = orders.get(orderId);
  if (!current) throw new Error('ordine non trovato');
  const updated: PiOrder = { ...current, ...patch, updatedAt: nowMs() };
  orders.set(orderId, updated);
  persistOrders();
  return updated;
}

/** Associa il paymentId all'ordine. Un pagamento può appartenere a un solo ordine. */
export function attachPaymentToOrder(orderId: string, paymentId: string): PiOrder {
  loadOrders();
  const order = orders.get(orderId);
  if (!order) throw new Error('ordine non trovato');
  if (order.paymentId && order.paymentId !== paymentId) {
    throw new Error('ordine già associato a un altro pagamento');
  }
  const bound = findPiOrderByPaymentId(paymentId);
  if (bound && bound.orderId !== orderId) {
    throw new Error('pagamento già associato a un altro ordine');
  }
  return updateOrder(orderId, { paymentId });
}

const ALLOWED_TRANSITIONS: Record<PiOrderStatus, PiOrderStatus[]> = {
  created: ['approved', 'cancelled', 'failed'],
  approved: ['completed', 'failed'],
  completed: [],
  cancelled: [],
  failed: [],
};

export function transitionOrder(
  orderId: string,
  next: PiOrderStatus,
  patch: Partial<Pick<PiOrder, 'txid'>> = {}
): { order: PiOrder; duplicate: boolean } {
  loadOrders();
  const order = orders.get(orderId);
  if (!order) throw new Error('ordine non trovato');

  if (order.status === next) {
    return { order, duplicate: true };
  }
  if (!ALLOWED_TRANSITIONS[order.status].includes(next)) {
    throw new Error(`transizione non ammessa: ${order.status} -> ${next}`);
  }
  if (next === 'completed' && !patch.txid) {
    throw new Error('txid obbligatorio per completare un ordine');
  }
  return { order: updateOrder(orderId, { status: next, ...patch }), duplicate: false };
}

function readMetadata(metadata: PiPaymentSnapshot['metadata']): Record<string, unknown> {
  if (!metadata) return {};
  if (typeof metadata === 'string') {
    try {
      const parsed = JSON.parse(metadata);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  return typeof metadata === 'object' ? metadata : {};
}

export function extractPiPaymentMetadata(
  metadata: PiPaymentSnapshot['metadata']
): Record<string, unknown> {
  return readMetadata(metadata);
}

/**
 * Confronta il pagamento recuperato da Pi con l'ordine registrato lato server.
 * Nessun dato inviato dal client è usato come prova.
 */
export function verifyPaymentAgainstOrder(
  order: PiOrder,
  payment: PiPaymentSnapshot
): { ok: boolean; error?: string } {
  if (!payment || typeof payment !== 'object') {
    return { ok: false, error: 'pagamento Pi non disponibile' };
  }
  if (order.status !== 'created') {
    return { ok: false, error: `ordine non in stato valido (${order.status})` };
  }

  const payerUid = normalizePiFirebaseUid(String(payment.user_uid || ''));
  if (!payerUid) {
    return { ok: false, error: 'pagamento Pi privo di user_uid' };
  }
  if (payerUid !== order.userId) {
    return { ok: false, error: 'pagamento appartenente a un altro utente' };
  }

  const paidAmount = normalizePiAmount(payment.amount);
  if (paidAmount === null) {
    return { ok: false, error: 'importo del pagamento non valido' };
  }
  if (Math.abs(paidAmount - order.amountPi) > AMOUNT_TOLERANCE) {
    return { ok: false, error: `importo non coerente: ordine ${order.amountPi} PI, pagamento ${paidAmount} PI` };
  }

  const currency = String(payment.currency || 'PI').toUpperCase();
  if (currency !== order.currency) {
    return { ok: false, error: `valuta non supportata: ${currency}` };
  }

  const metadata = readMetadata(payment.metadata);
  const paymentOrderId = String(metadata.orderId || '');
  if (!paymentOrderId) {
    return { ok: false, error: 'pagamento privo di orderId nei metadata' };
  }
  if (paymentOrderId !== order.orderId) {
    return { ok: false, error: 'orderId del pagamento non corrispondente' };
  }

  return { ok: true };
}
