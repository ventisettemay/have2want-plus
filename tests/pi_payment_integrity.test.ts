/**
 * SEC_12 — Integrità dei pagamenti Pi.
 * Verifica il registro ordini server-side e il confronto con il pagamento Pi.
 * Nessuna chiamata di rete: il payload Pi è un dato di test esplicito.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  createPiOrder,
  getPiOrder,
  findPiOrderByPaymentId,
  attachPaymentToOrder,
  transitionOrder,
  verifyPaymentAgainstOrder,
  extractPiPaymentMetadata,
  resetPiOrdersForTests,
  normalizePiAmount,
  type PiPaymentSnapshot,
} from '../server/piOrders';

function order(overrides: Partial<{ userId: string; amountPi: number; idempotencyKey: string }> = {}) {
  return createPiOrder({
    userId: overrides.userId ?? 'user_001',
    amountPi: overrides.amountPi ?? 10,
    metadata: { type: 'marketplace_order', listingId: 'lst_1' },
    idempotencyKey: overrides.idempotencyKey ?? `order_key_${Math.random().toString(36).slice(2)}`,
  }).order;
}

function payment(o: { orderId: string; userUid?: string; amount?: number; currency?: string; metadata?: any }): PiPaymentSnapshot {
  return {
    identifier: 'pay_123',
    user_uid: o.userUid ?? 'user_001',
    amount: o.amount ?? 10,
    currency: o.currency ?? 'PI',
    metadata: o.metadata ?? { orderId: o.orderId },
    transaction: null,
  };
}

describe('SEC_12 — registro ordini server-side', () => {
  beforeEach(() => resetPiOrdersForTests());
  afterEach(() => resetPiOrdersForTests());

  it('crea un ordine con importo congelato e identità normalizzata', () => {
    const o = order({ userId: 'User_001', amountPi: 12.3456789 });
    expect(o.orderId).toMatch(/^ord_/);
    expect(o.userId).toBe('user_001');
    expect(o.amountPi).toBe(12.345679);
    expect(o.currency).toBe('PI');
    expect(o.status).toBe('created');
    expect(o.paymentId).toBeUndefined();
    expect(getPiOrder(o.orderId)?.orderId).toBe(o.orderId);
  });

  it('è idempotente sulla chiave: nessun secondo ordine', () => {
    const first = createPiOrder({ userId: 'user_001', amountPi: 5, idempotencyKey: 'idem_key_0001' });
    const second = createPiOrder({ userId: 'user_001', amountPi: 5, idempotencyKey: 'idem_key_0001' });
    expect(second.duplicate).toBe(true);
    expect(second.order.orderId).toBe(first.order.orderId);
  });

  it('rifiuta importi non validi e chiavi troppo corte', () => {
    expect(() => createPiOrder({ userId: 'u1', amountPi: 0, idempotencyKey: 'idem_key_0002' })).toThrow('importo');
    expect(() => createPiOrder({ userId: 'u1', amountPi: -3, idempotencyKey: 'idem_key_0003' })).toThrow('importo');
    expect(() => createPiOrder({ userId: 'u1', amountPi: 5, idempotencyKey: 'short' })).toThrow('idempotenza');
    expect(normalizePiAmount('abc')).toBeNull();
    expect(normalizePiAmount('1.5')).toBe(1.5);
  });

  it('un pagamento può essere associato a un solo ordine', () => {
    const a = order();
    const b = order();
    attachPaymentToOrder(a.orderId, 'pay_001');
    expect(findPiOrderByPaymentId('pay_001')?.orderId).toBe(a.orderId);
    expect(() => attachPaymentToOrder(b.orderId, 'pay_001')).toThrow('altro ordine');
  });
});

describe('SEC_12 — confronto pagamento/ordine', () => {
  beforeEach(() => resetPiOrdersForTests());
  afterEach(() => resetPiOrdersForTests());

  it('accetta un pagamento coerente', () => {
    const o = order({ amountPi: 10 });
    expect(verifyPaymentAgainstOrder(o, payment({ orderId: o.orderId }))).toEqual({ ok: true });
  });

  it('rifiuta importo diverso', () => {
    const o = order({ amountPi: 10 });
    const result = verifyPaymentAgainstOrder(o, payment({ orderId: o.orderId, amount: 0.01 }));
    expect(result.ok).toBe(false);
    expect(result.error).toContain('importo non coerente');
  });

  it('rifiuta un pagamento di un altro utente', () => {
    const o = order({ amountPi: 10, userId: 'user_001' });
    const result = verifyPaymentAgainstOrder(o, payment({ orderId: o.orderId, userUid: 'user_999' }));
    expect(result.ok).toBe(false);
    expect(result.error).toContain('altro utente');
  });

  it('rifiuta pagamento senza orderId nei metadata', () => {
    const o = order();
    const result = verifyPaymentAgainstOrder(o, payment({ orderId: o.orderId, metadata: {} }));
    expect(result.ok).toBe(false);
    expect(result.error).toContain('privo di orderId');
  });

  it('rifiuta orderId non corrispondente', () => {
    const o = order();
    const result = verifyPaymentAgainstOrder(o, payment({ orderId: 'ord_altro' }));
    expect(result.ok).toBe(false);
    expect(result.error).toContain('non corrispondente');
  });

  it('rifiuta valuta diversa da PI', () => {
    const o = order();
    const result = verifyPaymentAgainstOrder(o, payment({ orderId: o.orderId, currency: 'USD' }));
    expect(result.ok).toBe(false);
    expect(result.error).toContain('valuta non supportata');
  });

  it('rifiuta un ordine già approvato o completato', () => {
    const o = order();
    attachPaymentToOrder(o.orderId, 'pay_x');
    transitionOrder(o.orderId, 'approved');
    const result = verifyPaymentAgainstOrder(getPiOrder(o.orderId)!, payment({ orderId: o.orderId }));
    expect(result.ok).toBe(false);
    expect(result.error).toContain('non in stato valido');
  });

  it('legge i metadata anche se serializzati come stringa JSON', () => {
    const o = order();
    const p = payment({ orderId: o.orderId });
    p.metadata = JSON.stringify({ orderId: o.orderId, extra: 'x' });
    expect(extractPiPaymentMetadata(p.metadata).orderId).toBe(o.orderId);
    expect(verifyPaymentAgainstOrder(o, p).ok).toBe(true);
  });
});

describe('SEC_12 — macchina a stati e doppia elaborazione', () => {
  beforeEach(() => resetPiOrdersForTests());
  afterEach(() => resetPiOrdersForTests());

  it('created → approved → completed con txid', () => {
    const o = order();
    attachPaymentToOrder(o.orderId, 'pay_flow');
    const approved = transitionOrder(o.orderId, 'approved');
    expect(approved.order.status).toBe('approved');

    const completed = transitionOrder(o.orderId, 'completed', { txid: 'tx_001' });
    expect(completed.order.status).toBe('completed');
    expect(completed.order.txid).toBe('tx_001');
  });

  it('rifiuta transizioni non ammesse', () => {
    const o = order();
    expect(() => transitionOrder(o.orderId, 'completed', { txid: 'tx_x' })).toThrow('non ammessa');
  });

  it('completamento senza txid rifiutato', () => {
    const o = order();
    transitionOrder(o.orderId, 'approved');
    expect(() => transitionOrder(o.orderId, 'completed')).toThrow('txid obbligatorio');
  });

  it('callback duplicata: nessun secondo completamento', () => {
    const o = order();
    attachPaymentToOrder(o.orderId, 'pay_dup');
    transitionOrder(o.orderId, 'approved');
    transitionOrder(o.orderId, 'completed', { txid: 'tx_dup' });

    const again = transitionOrder(o.orderId, 'completed', { txid: 'tx_dup' });
    expect(again.duplicate).toBe(true);
    expect(again.order.txid).toBe('tx_dup');
  });

  it('accredito solo dopo verifica: nessuna doppia elaborazione', () => {
    const o = order({ amountPi: 7 });
    const p = payment({ orderId: o.orderId, amount: 7 });

    expect(verifyPaymentAgainstOrder(o, p).ok).toBe(true);
    attachPaymentToOrder(o.orderId, 'pay_single');
    transitionOrder(o.orderId, 'approved');
    transitionOrder(o.orderId, 'completed', { txid: 'tx_single' });

    // Seconda callback: il pagamento non supera più la verifica
    const reloaded = getPiOrder(o.orderId)!;
    expect(verifyPaymentAgainstOrder(reloaded, p).ok).toBe(false);
  });
});
