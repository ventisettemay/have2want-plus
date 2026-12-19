import { describe, it, expect, vi, afterEach } from 'vitest';

describe('Firebase — apiKey mancante nella build', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('non lancia al mount e segnala la configurazione mancante', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    vi.stubEnv('VITE_FIREBASE_API_KEY', '');
    vi.resetModules();

    const mod = await import('../src/lib/firebase');

    expect(mod.firebaseConfigError).toContain('VITE_FIREBASE_API_KEY');
    expect(mod.auth).toBeDefined();
    expect(mod.db).toBeDefined();
    expect(errorSpy).toHaveBeenCalled();

    errorSpy.mockRestore();
  });

  it('con la chiave presente non segnala errori di configurazione', async () => {
    vi.stubEnv('VITE_FIREBASE_API_KEY', 'AIzaSyTestKeyPresent0123456789abcdef');
    vi.resetModules();

    const mod = await import('../src/lib/firebase');

    expect(mod.firebaseConfigError).toBeNull();
  });
});
