import { describe, it, expect } from 'vitest';
import {
  validateReviewInput,
  canReviewOrder,
  buildReviewDocId,
  summarizeReviews,
  isDeliveredStatus,
} from '../src/lib/reviewsService';

describe('Recensioni post-consegna', () => {
  it('accetta solo valutazioni intere da 1 a 5', () => {
    expect(validateReviewInput({ orderId: 'o1', rating: 5 }).ok).toBe(true);
    expect(validateReviewInput({ orderId: 'o1', rating: 0 }).ok).toBe(false);
    expect(validateReviewInput({ orderId: 'o1', rating: 6 }).ok).toBe(false);
    expect(validateReviewInput({ orderId: 'o1', rating: 3.5 }).ok).toBe(false);
    expect(validateReviewInput({ orderId: '', rating: 4 }).ok).toBe(false);
  });

  it('limita il commento a 1000 caratteri', () => {
    const long = 'a'.repeat(1500);
    const result = validateReviewInput({ orderId: 'o1', rating: 4, comment: long });
    expect(result.comment?.length).toBe(1000);
  });

  it('riconosce solo gli stati di consegna effettiva', () => {
    expect(isDeliveredStatus('completato_ritirato')).toBe(true);
    expect(isDeliveredStatus('paid')).toBe(false);
    expect(isDeliveredStatus('pending_payment')).toBe(false);
  });

  it('impedisce di recensire ordini non propri o non consegnati', () => {
    const order = { buyerUid: 'u1', sellerUid: 's1', status: 'completato_ritirato' };
    expect(canReviewOrder(order, 'u2').ok).toBe(false);
    expect(canReviewOrder({ ...order, status: 'paid' }, 'u1').ok).toBe(false);
    expect(canReviewOrder(null, 'u1').ok).toBe(false);
    expect(canReviewOrder(order, '').ok).toBe(false);
    const ok = canReviewOrder(order, 'u1');
    expect(ok.ok).toBe(true);
    expect(ok.sellerUid).toBe('s1');
  });

  it('usa l ordine come identificativo della recensione, impedendo i duplicati', () => {
    expect(buildReviewDocId(' ord-42 ')).toBe('ord-42');
  });

  it('calcola media e distribuzione solo su recensioni valide', () => {
    const summary = summarizeReviews([
      { id: 'a', orderId: 'a', buyerUid: 'u', sellerUid: 's', rating: 5, comment: '' },
      { id: 'b', orderId: 'b', buyerUid: 'u', sellerUid: 's', rating: 3, comment: '' },
      { id: 'c', orderId: 'c', buyerUid: 'u', sellerUid: 's', rating: 9 as any, comment: '' },
    ]);
    expect(summary.count).toBe(2);
    expect(summary.average).toBe(4);
    expect(summary.distribution[5]).toBe(1);
    expect(summary.distribution[3]).toBe(1);
  });

  it('restituisce media nulla senza recensioni', () => {
    expect(summarizeReviews([])).toEqual({ count: 0, average: null, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } });
  });
});

import {
  deriveVerification,
  countVerifiedLevels,
  validateDispute,
  summarizeReviews as summarize,
} from '../src/lib/reviewsService';

describe('Livelli di verifica indipendenti', () => {
  const ordineConsegnato = {
    buyerUid: 'u1', sellerUid: 's1', status: 'completato_ritirato', paymentTxId: 'TX-123',
  };

  it('verifica acquisto, pagamento, consegna ed esperienza da prove distinte', () => {
    const verification = deriveVerification(ordineConsegnato, { identityVerified: true });
    expect(verification.identity.verified).toBe(true);
    expect(verification.purchase.verified).toBe(true);
    expect(verification.payment.verified).toBe(true);
    expect(verification.delivery.verified).toBe(true);
    expect(verification.experience.verified).toBe(true);
    expect(countVerifiedLevels(verification)).toBe(5);
  });

  it('non deduce l identità dalla consegna', () => {
    const verification = deriveVerification(ordineConsegnato, { identityVerified: false });
    expect(verification.identity.verified).toBe(false);
    expect(verification.delivery.verified).toBe(true);
    expect(verification.identity.evidence).toContain('non verificata');
  });

  it('non deduce il pagamento dalla consegna', () => {
    const verification = deriveVerification({ buyerUid: 'u1', status: 'completato_ritirato' });
    expect(verification.delivery.verified).toBe(true);
    expect(verification.payment.verified).toBe(false);
    expect(verification.payment.evidence).toContain('Nessun pagamento verificato');
  });

  it('non verifica la consegna su un ordine solo pagato', () => {
    const verification = deriveVerification({ buyerUid: 'u1', status: 'paid', paymentTxId: 'TX-9' });
    expect(verification.payment.verified).toBe(true);
    expect(verification.delivery.verified).toBe(false);
    expect(verification.experience.verified).toBe(false);
  });

  it('conta zero livelli senza dati', () => {
    expect(countVerifiedLevels(deriveVerification(null))).toBe(0);
    expect(countVerifiedLevels(null)).toBe(0);
  });
});

describe('Contestazioni', () => {
  it('richiede recensione, segnalante e motivazione adeguata', () => {
    expect(validateDispute({ reviewId: 'r1', reporterUid: 'u1', reason: 'breve' }).ok).toBe(false);
    expect(validateDispute({ reviewId: '', reporterUid: 'u1', reason: 'motivo lungo e circostanziato' }).ok).toBe(false);
    expect(validateDispute({ reviewId: 'r1', reporterUid: '', reason: 'motivo lungo e circostanziato' }).ok).toBe(false);
    expect(validateDispute({ reviewId: 'r1', reporterUid: 'u1', reason: 'motivo lungo e circostanziato' }).ok).toBe(true);
  });

  it('esclude le recensioni sospese dalla media', () => {
    const summary = summarize([
      { id: 'a', orderId: 'a', buyerUid: 'u', sellerUid: 's', rating: 5, comment: '' },
      { id: 'b', orderId: 'b', buyerUid: 'u', sellerUid: 's', rating: 1, comment: '', status: 'suspended' },
    ]);
    expect(summary.count).toBe(1);
    expect(summary.average).toBe(5);
  });
});
