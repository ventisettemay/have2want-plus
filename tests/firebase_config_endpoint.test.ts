import { describe, it, expect } from 'vitest';
import { handleWorkerRequest } from '../worker';

describe('Worker — GET /api/firebase-config', () => {
  it('restituisce la apiKey da FIREBASE_WEB_API_KEY', async () => {
    const res = await handleWorkerRequest(
      new Request('https://urbano3d.example/api/firebase-config'),
      { FIREBASE_WEB_API_KEY: 'AIzaSyWorkerSecret0000000000000000' }
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({ apiKey: 'AIzaSyWorkerSecret0000000000000000' });
  });

  it('ripiega su VITE_FIREBASE_API_KEY', async () => {
    const res = await handleWorkerRequest(
      new Request('https://urbano3d.example/api/firebase-config'),
      { VITE_FIREBASE_API_KEY: 'AIzaSyWorkerVar000000000000000000' }
    );

    expect(await res.json()).toEqual({ apiKey: 'AIzaSyWorkerVar000000000000000000' });
  });

  it('restituisce apiKey vuota se nessuna variabile è configurata', async () => {
    const res = await handleWorkerRequest(
      new Request('https://urbano3d.example/api/firebase-config')
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ apiKey: '' });
  });
});
