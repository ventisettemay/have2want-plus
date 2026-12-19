import { describe, it, expect } from 'vitest';
import { handleWorkerRequest } from '../worker';

const INDEX_HTML = '<!doctype html><html><body><div id="root"></div></body></html>';

function fakeAssets() {
  const calls: string[] = [];
  const ASSETS = {
    fetch: async (request: Request) => {
      calls.push(new URL(request.url).pathname);
      return new Response(INDEX_HTML, {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    },
  };
  return { ASSETS, calls };
}

describe('Worker — asset statici (binding ASSETS)', () => {
  it('serve l\'app HTML sulla root invece del 404 JSON', async () => {
    const { ASSETS, calls } = fakeAssets();

    const res = await handleWorkerRequest(new Request('https://urbano3d.example/'), { ASSETS });

    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('text/html');
    expect(await res.text()).toContain('id="root"');
    expect(calls).toEqual(['/']);
  });

  it('delega le rotte client-side non-/api agli asset (fallback SPA)', async () => {
    const { ASSETS, calls } = fakeAssets();

    const res = await handleWorkerRequest(new Request('https://urbano3d.example/market/km0'), {
      ASSETS,
    });

    expect(res.status).toBe(200);
    expect(await res.text()).toContain('id="root"');
    expect(calls).toEqual(['/market/km0']);
  });

  it('non delega /api/* agli asset e mantiene il 404 JSON', async () => {
    const { ASSETS, calls } = fakeAssets();

    const res = await handleWorkerRequest(
      new Request('https://urbano3d.example/api/rotta-inesistente'),
      { ASSETS }
    );

    expect(res.status).toBe(404);
    expect(res.headers.get('Content-Type')).toContain('application/json');
    expect(await res.json()).toEqual({ error: 'Not found' });
    expect(calls).toEqual([]);
  });

  it('senza binding ASSETS risponde 404 JSON (deploy precedente)', async () => {
    const res = await handleWorkerRequest(new Request('https://urbano3d.example/'));

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Not found' });
  });
});
