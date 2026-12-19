import { describe, it, expect, beforeEach } from 'vitest';
import { handleWorkerRequest } from '../worker';
import { resetHandshakesForTests } from '../server/handshakeService';

function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  return handleWorkerRequest(
    new Request(`https://app.example${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    }),
    {}
  );
}

describe("Punto d'Incontro: proposta e conferma", () => {
  beforeEach(() => resetHandshakesForTests());

  it('rifiuta la proposta senza identità autenticata', async () => {
    const res = await post('/api/punto-incontro/propose', {
      listingId: 'l1',
      toUserId: 'u2',
    });
    expect(res.status).toBe(401);
  });

  it('crea la proposta con l identità presa dagli header', async () => {
    const res = await post(
      '/api/punto-incontro/propose',
      { listingId: 'l1', toUserId: 'u2', message: 'ci vediamo alle 18' },
      { 'x-user-id': 'u1' }
    );
    const body = (await res.json()) as any;
    expect(res.status).toBe(201);
    expect(body.handshake.fromUserId).toBe('u1');
    expect(body.handshake.toUserId).toBe('u2');
    expect(body.handshake.status).toBe('pending');
  });

  it('non duplica la stessa proposta pendente', async () => {
    await post('/api/punto-incontro/propose', { listingId: 'l1', toUserId: 'u2' }, { 'x-user-id': 'u1' });
    const second = await post(
      '/api/punto-incontro/propose',
      { listingId: 'l1', toUserId: 'u2' },
      { 'x-user-id': 'u1' }
    );
    const body = (await second.json()) as any;
    expect(body.duplicate).toBe(true);
  });

  it('impedisce la conferma da parte di chi non è il destinatario', async () => {
    const created = await post(
      '/api/punto-incontro/propose',
      { listingId: 'l1', toUserId: 'u2' },
      { 'x-user-id': 'u1' }
    );
    const id = ((await created.json()) as any).handshake.id;
    const res = await post(
      '/api/punto-incontro/confirm',
      { handshakeId: id, userId: 'u2' },
      { 'x-user-id': 'u1' }
    );
    expect(res.status).toBe(403);
  });

  it('conferma solo con l identità del destinatario negli header', async () => {
    const created = await post(
      '/api/punto-incontro/propose',
      { listingId: 'l1', toUserId: 'u2' },
      { 'x-user-id': 'u1' }
    );
    const id = ((await created.json()) as any).handshake.id;
    const res = await post(
      '/api/punto-incontro/confirm',
      { handshakeId: id },
      { 'x-user-id': 'u2' }
    );
    const body = (await res.json()) as any;
    expect(res.status).toBe(200);
    expect(body.handshake.status).toBe('confirmed');
  });

  it('rifiuta la conferma senza autenticazione', async () => {
    const created = await post(
      '/api/punto-incontro/propose',
      { listingId: 'l1', toUserId: 'u2' },
      { 'x-user-id': 'u1' }
    );
    const id = ((await created.json()) as any).handshake.id;
    const res = await post('/api/punto-incontro/confirm', { handshakeId: id, userId: 'u2' });
    expect(res.status).toBe(401);
  });

  it('verifica il PIN solo lato server: senza PIN la conferma è rifiutata', async () => {
    const created = await post(
      '/api/punto-incontro/propose',
      { listingId: 'l_pin', toUserId: 'u2', pinCode: '1234' },
      { 'x-user-id': 'u1' }
    );
    const createdBody = (await created.json()) as any;
    expect(created.status).toBe(201);
    expect(createdBody.handshake.pinHash).toBeUndefined();

    const noPin = await post(
      '/api/punto-incontro/confirm',
      { handshakeId: createdBody.handshake.id },
      { 'x-user-id': 'u2' }
    );
    expect(noPin.status).toBe(400);
  });

  it('rifiuta un PIN errato e accetta quello corretto', async () => {
    const created = await post(
      '/api/punto-incontro/propose',
      { listingId: 'l_pin2', toUserId: 'u2', pinCode: '9876' },
      { 'x-user-id': 'u1' }
    );
    const id = ((await created.json()) as any).handshake.id;

    const wrong = await post(
      '/api/punto-incontro/confirm',
      { handshakeId: id, pinCode: '0000' },
      { 'x-user-id': 'u2' }
    );
    expect(wrong.status).toBe(403);

    const right = await post(
      '/api/punto-incontro/confirm',
      { handshakeId: id, pinCode: '9876' },
      { 'x-user-id': 'u2' }
    );
    const body = (await right.json()) as any;
    expect(right.status).toBe(200);
    expect(body.handshake.status).toBe('confirmed');
    expect(body.handshake.pinHash).toBeUndefined();
  });

  it('rifiuta un PIN che non rispetta il formato numerico', async () => {
    const res = await post(
      '/api/punto-incontro/propose',
      { listingId: 'l_pin3', toUserId: 'u2', pinCode: 'abcd' },
      { 'x-user-id': 'u1' }
    );
    expect(res.status).toBe(400);
  });

  it('mantiene l alias storico /api/handshakes/propose', async () => {
    const res = await post(
      '/api/handshakes/propose',
      { listingId: 'l1', toUserId: 'u2' },
      { 'x-user-id': 'u1' }
    );
    expect(res.status).toBe(201);
  });
});
