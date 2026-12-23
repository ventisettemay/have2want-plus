import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { resolveBuildInfo } from '../scripts/versionInfo.mjs';
import { evaluateVersion } from '../scripts/check-live.mjs';
import { BUILD_INFO, logBuildInfo } from '../src/lib/buildInfo';
import { handleWorkerRequest, resetWorkerDeduplicationStateForTests } from '../worker';

describe('Marchio di versione: identità della build', () => {
  it('legge commit e ramo dalle variabili di ambiente CI', () => {
    const info = resolveBuildInfo(
      {
        WORKERS_CI_COMMIT_SHA: 'abcdef1234567890',
        WORKERS_CI_BRANCH: 'main',
        H2W_BUILD_DIRTY: 'false',
      },
      new Date('2026-12-23T10:00:00Z')
    );
    expect(info.commit).toBe('abcdef1234567890');
    expect(info.shortCommit).toBe('abcdef1');
    expect(info.branch).toBe('main');
    expect(info.builtAt).toBe('2026-12-23T10:00:00.000Z');
    expect(info.dirty).toBe(false);
  });

  it('ripiega su git quando l\'ambiente non dichiara nulla', () => {
    const info = resolveBuildInfo({}, new Date('2026-12-23T10:00:00Z'));
    expect(info.commit).toMatch(/^[0-9a-f]{7,40}$/);
    expect(info.branch.length).toBeGreaterThan(0);
  });

  it('dichiara albero sporco quando richiesto', () => {
    const info = resolveBuildInfo({ H2W_BUILD_DIRTY: 'true' }, new Date());
    expect(info.dirty).toBe(true);
  });

  it('le costanti nel bundle sono stringhe leggibili', () => {
    expect(typeof BUILD_INFO.commit).toBe('string');
    expect(typeof BUILD_INFO.branch).toBe('string');
    expect(typeof BUILD_INFO.builtAt).toBe('string');
    expect(BUILD_INFO.commit.length).toBeGreaterThan(0);
  });

  it('logBuildInfo non lancia fuori dal browser', () => {
    const spy = vi.spyOn(console, 'info').mockImplementation(() => {});
    expect(() => logBuildInfo()).not.toThrow();
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe('check-live: confronto online/atteso', () => {
  it('accetta una build identica e pulita', () => {
    const result = evaluateVersion(
      { commit: 'abc1234def', branch: 'main', dirty: false },
      { commit: 'abc1234def', branch: 'main' }
    );
    expect(result.ok).toBe(true);
  });

  it('rifiuta commit diverso', () => {
    const result = evaluateVersion(
      { commit: 'aaaa111', branch: 'main', dirty: false },
      { commit: 'bbbb222', branch: 'main' }
    );
    expect(result.ok).toBe(false);
    expect(result.reasons.join(' ')).toContain('diverso');
  });

  it('rifiuta build da albero sporco', () => {
    const result = evaluateVersion(
      { commit: 'abc1234', branch: 'main', dirty: true },
      { commit: 'abc1234', branch: 'main' }
    );
    expect(result.ok).toBe(false);
    expect(result.reasons.join(' ')).toContain('sporco');
  });

  it('rifiuta ramo diverso e build che non si dichiara', () => {
    expect(
      evaluateVersion({ commit: 'abc1234', branch: 'feat/x', dirty: false }, { commit: 'abc1234', branch: 'main' }).ok
    ).toBe(false);
    expect(evaluateVersion(null, { commit: 'abc1234' }).ok).toBe(false);
    expect(evaluateVersion({ branch: 'main' }, { commit: 'abc1234' }).ok).toBe(false);
  });
});

describe('GET /api/version', () => {
  beforeEach(() => {
    resetWorkerDeduplicationStateForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const versionRequest = () => new Request('https://app.example/api/version');
  const versionJson = JSON.stringify({
    commit: 'abcdef1234567890',
    shortCommit: 'abcdef1',
    branch: 'main',
    builtAt: '2026-12-23T10:00:00.000Z',
    dirty: false,
  });

  it('restituisce commit e ramo letti da version.json', async () => {
    const env = {
      ASSETS: { fetch: async () => new Response(versionJson, { status: 200 }) },
    };
    const res = await handleWorkerRequest(versionRequest(), env, {});
    expect(res.status).toBe(200);
    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(body.commit).toBe('abcdef1234567890');
    expect(body.branch).toBe('main');
  });

  it('dichiara 503 quando version.json non esiste (build precedente al marchio)', async () => {
    const env = { ASSETS: { fetch: async () => new Response('not found', { status: 404 }) } };
    const res = await handleWorkerRequest(versionRequest(), env, {});
    expect(res.status).toBe(503);
    const body: any = await res.json();
    expect(body.success).toBe(false);
    expect(String(body.error)).toContain('version.json');
  });

  it('dichiara 503 senza binding degli asset', async () => {
    const res = await handleWorkerRequest(versionRequest(), {}, {});
    expect(res.status).toBe(503);
    expect((await res.json() as any).success).toBe(false);
  });

  it('dichiara 503 se version.json non è JSON valido', async () => {
    const env = { ASSETS: { fetch: async () => new Response('<html>', { status: 200 }) } };
    const res = await handleWorkerRequest(versionRequest(), env, {});
    expect(res.status).toBe(503);
  });
});
