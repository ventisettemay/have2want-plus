import { describe, it, expect, vi, afterEach } from 'vitest';

const FROM_BUILD = 'AIzaSyFromBuild000000000000000000000';
const FROM_WORKER = 'AIzaSyFromWorker00000000000000000000';

describe('Firebase — bootstrap della apiKey', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    vi.restoreAllMocks();
  });

  it('usa la apiKey della build senza interrogare il Worker', async () => {
    vi.stubEnv('VITE_FIREBASE_API_KEY', FROM_BUILD);
    vi.resetModules();
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    const mod = await import('../src/lib/firebase');
    const apiKey = await mod.resolveFirebaseApiKey();

    expect(apiKey).toBe(FROM_BUILD);
    expect(fetchSpy).not.toHaveBeenCalled();

    mod.initFirebase(apiKey);
    expect(mod.firebaseConfigError).toBeNull();
    expect(mod.auth).toBeDefined();
    expect(mod.db).toBeDefined();
  });

  it('recupera la apiKey da /api/firebase-config quando la build non ce l\'ha', async () => {
    vi.stubEnv('VITE_FIREBASE_API_KEY', '');
    vi.resetModules();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ apiKey: FROM_WORKER }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const mod = await import('../src/lib/firebase');
    const apiKey = await mod.resolveFirebaseApiKey();

    expect(fetchSpy).toHaveBeenCalledWith('/api/firebase-config', expect.anything());
    expect(apiKey).toBe(FROM_WORKER);

    mod.initFirebase(apiKey);
    expect(mod.firebaseConfigError).toBeNull();
    expect(mod.auth).toBeDefined();
    expect(mod.db).toBeDefined();
  });

  it('senza apiKey da nessuna fonte non lancia e segnala la configurazione', async () => {
    vi.stubEnv('VITE_FIREBASE_API_KEY', '');
    vi.resetModules();
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const mod = await import('../src/lib/firebase');
    expect(await mod.resolveFirebaseApiKey()).toBe('');

    expect(() => mod.initFirebase('')).not.toThrow();
    expect(mod.firebaseConfigError).toContain('apiKey');
    expect(mod.auth).toBeDefined();
    expect(errorSpy).toHaveBeenCalled();
  });
});
