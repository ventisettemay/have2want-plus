import { describe, it, expect, vi } from 'vitest';
import {
  extractPaymentUid,
  normalizeOwnerUid,
  sameOwner,
  verifyPaymentOwnership,
} from '../server/piPaymentOwnership';

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('piPaymentOwnership', () => {
  it('normalizza uid con prefisso pi_ e case', () => {
    expect(normalizeOwnerUid('pi_Pioneer_01')).toBe(normalizeOwnerUid('@pioneer_01'));
    expect(sameOwner('pi_Pioneer_01', 'Pioneer_01')).toBe(true);
    expect(sameOwner('pioneer_01', 'pioneer_02')).toBe(false);
    expect(sameOwner('', 'pioneer_01')).toBe(false);
  });

  it('estrae lo uid dal payload Pi', () => {
    expect(extractPaymentUid({ payment: { uid: 'u1' } })).toBe('u1');
    expect(extractPaymentUid({ uid: 'u2' })).toBe('u2');
    expect(extractPaymentUid({})).toBe('');
  });

  it('accetta il pagamento del chiamante', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ payment: { uid: 'pioneer_01' } })) as any;
    const result = await verifyPaymentOwnership({
      paymentId: 'pay_1',
      apiKey: 'key',
      authUid: 'pioneer_01',
      fetchImpl,
    });
    expect(result.ok).toBe(true);
    expect(result.source).toBe('pi_api');
  });

  it('rifiuta con 403 il pagamento di un altro utente', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ payment: { uid: 'intruso' } })) as any;
    const result = await verifyPaymentOwnership({
      paymentId: 'pay_1',
      apiKey: 'key',
      authUid: 'pioneer_01',
      fetchImpl,
    });
    expect(result.ok).toBe(false);
    expect(result.status).toBe(403);
  });

  it('usa il record locale quando la Pi API non risponde', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error('network down')) as any;
    const result = await verifyPaymentOwnership({
      paymentId: 'pay_1',
      apiKey: 'key',
      authUid: 'pioneer_01',
      loadStoreUid: async () => 'pioneer_01',
      fetchImpl,
    });
    expect(result.ok).toBe(true);
    expect(result.source).toBe('store');
  });

  it('rifiuta il record locale di un altro utente', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error('network down')) as any;
    const result = await verifyPaymentOwnership({
      paymentId: 'pay_1',
      apiKey: 'key',
      authUid: 'pioneer_01',
      loadStoreUid: async () => 'intruso',
      fetchImpl,
    });
    expect(result.status).toBe(403);
  });

  it('fallisce in modo chiuso se il proprietario è ignoto', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({}, 500)) as any;
    const result = await verifyPaymentOwnership({
      paymentId: 'pay_1',
      apiKey: 'key',
      authUid: 'pioneer_01',
      loadStoreUid: async () => null,
      fetchImpl,
    });
    expect(result.ok).toBe(false);
    expect(result.status).toBe(503);
  });

  it('rifiuta la richiesta senza utente autenticato', async () => {
    const fetchImpl = vi.fn() as any;
    const result = await verifyPaymentOwnership({
      paymentId: 'pay_1',
      apiKey: 'key',
      authUid: '',
      fetchImpl,
    });
    expect(result.status).toBe(401);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
