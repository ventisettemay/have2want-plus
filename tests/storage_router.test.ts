import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MEDIA_LIMITS_BYTES,
  MEDIA_LIMITS_KB,
  NO_STORAGE_AVAILABLE,
  isRetentionActive,
  planProviderOrder,
  routeMediaUpload,
} from '../src/lib/mediaStorageRouter';
import {
  STORAGE_LIMITS_BYTES,
  STORAGE_LIMITS_KB,
  planServerOrder,
  purgeMedia,
  shouldKeepInCloud,
  storageAvailability,
  storeAdAssetMetadata,
  storeCatalogRecord,
  storeMedia,
  sweepExpiredAdAssets,
  type StorageEnv,
} from '../server/storageRouter';
import { resolveTursoEndpoint, resetTursoStoreForTests } from '../server/tursoStore';

function createFakeR2() {
  const objects = new Map<string, { bytes: Uint8Array; contentType?: string }>();
  return {
    objects,
    put: async (key: string, value: Uint8Array, options?: { httpMetadata?: { contentType?: string } }) => {
      objects.set(key, { bytes: value, contentType: options?.httpMetadata?.contentType });
      return {};
    },
    delete: async (key: string) => {
      objects.delete(key);
      return {};
    },
  };
}

function createFakeD1() {
  const rows = new Map<string, { kind: string; id: string; payload: string }>();
  return {
    rows,
    prepare: (sql: string) => ({
      bind: (...values: unknown[]) => ({
        run: async () => {
          if (/^\s*CREATE TABLE/i.test(sql)) return { success: true };
          if (/^\s*INSERT INTO/i.test(sql)) {
            rows.set(`${values[0]}:${values[1]}`, {
              kind: String(values[0]),
              id: String(values[1]),
              payload: String(values[2]),
            });
          }
          if (/^\s*DELETE FROM/i.test(sql)) rows.delete(`${values[0]}:${values[1]}`);
          return { success: true };
        },
        first: async () => null,
        all: async () => ({ results: Array.from(rows.values()) }),
      }),
    }),
  };
}

const bytesOf = (size: number) => new Uint8Array(size);

afterEach(() => {
  vi.restoreAllMocks();
  resetTursoStoreForTests();
});

describe('Limiti per spazio dedicato', () => {
  it('espone 350 KB immagini, 5.000 KB video, 300 KB audio su client e Worker', () => {
    expect(MEDIA_LIMITS_KB).toEqual({ image: 350, video: 5_000, audio: 300 });
    expect(STORAGE_LIMITS_KB).toEqual({ image: 350, video: 5_000, audio: 300 });
    expect(MEDIA_LIMITS_BYTES.image).toBe(350 * 1024);
    expect(MEDIA_LIMITS_BYTES.video).toBe(5_000 * 1024);
    expect(MEDIA_LIMITS_BYTES.audio).toBe(300 * 1024);
    expect(STORAGE_LIMITS_BYTES).toEqual(MEDIA_LIMITS_BYTES);
  });
});

describe('Regola di conservazione', () => {
  const now = 1_800_000_000_000;

  it('conserva solo pubblicità attiva o da ripetere entro il periodo pagato', () => {
    expect(isRetentionActive({ keepForRepeat: true, planActive: true, expiresAt: now + 1, now })).toBe(true);
    expect(isRetentionActive({ keepForRepeat: true, planActive: true, now })).toBe(true);
    expect(isRetentionActive({ keepForRepeat: true, planActive: true, expiresAt: now - 1, now })).toBe(false);
    expect(isRetentionActive({ keepForRepeat: false, planActive: true, now })).toBe(false);
    expect(isRetentionActive({ keepForRepeat: true, planActive: false, now })).toBe(false);
    expect(isRetentionActive({ now })).toBe(false);
  });

  it('applica la stessa regola nel Worker', () => {
    for (const input of [
      { keepForRepeat: true, planActive: true },
      { keepForRepeat: false, planActive: true },
      { keepForRepeat: true, planActive: false },
      { keepForRepeat: true, planActive: true, expiresAt: now - 1 },
    ]) {
      expect(shouldKeepInCloud({ ...input, now })).toBe(isRetentionActive({ ...input, now }));
    }
  });
});

describe('Ordine degli spazi con ripiego', () => {
  it('client: senza nessuno spazio attivo resta solo l archivio locale', () => {
    expect(planProviderOrder('image', NO_STORAGE_AVAILABLE)).toEqual(['local']);
    expect(planProviderOrder('video', NO_STORAGE_AVAILABLE)).toEqual(['local']);
    expect(planProviderOrder('audio', NO_STORAGE_AVAILABLE)).toEqual(['local']);
  });

  it('client: prima lo spazio dedicato, poi i ripieghi attivi', () => {
    const tutto = { cloudinary: true, r2: true, supabase: true, d1: true, turso: true };
    expect(planProviderOrder('image', tutto)).toEqual(['cloudinary', 'd1', 'local']);
    expect(planProviderOrder('video', tutto)).toEqual(['r2', 'cloudinary', 'local']);
    expect(planProviderOrder('audio', tutto)).toEqual(['supabase', 'cloudinary', 'd1', 'local']);

    const soloCloudinary = { ...NO_STORAGE_AVAILABLE, cloudinary: true };
    expect(planProviderOrder('video', soloCloudinary)).toEqual(['cloudinary', 'local']);
    expect(planProviderOrder('audio', soloCloudinary)).toEqual(['cloudinary', 'local']);
  });

  it('Worker: stessa priorità senza mai toccare il dispositivo', () => {
    const tutto = { cloudinary: true, r2: true, supabase: true, d1: true, turso: true };
    expect(planServerOrder('image', tutto)).toEqual(['cloudinary', 'd1']);
    expect(planServerOrder('video', tutto)).toEqual(['r2', 'cloudinary', 'd1']);
    expect(planServerOrder('audio', tutto)).toEqual(['supabase', 'cloudinary', 'd1']);
    expect(planServerOrder('audio', NO_STORAGE_AVAILABLE)).toEqual([]);
  });
});

describe('Rilevamento spazi configurati', () => {
  it('dichiara spento tutto quando le chiavi mancano', () => {
    expect(storageAvailability({})).toEqual({
      cloudinary: false,
      r2: false,
      supabase: false,
      d1: false,
      turso: false,
    });
  });

  it('riconosce Cloudinary, R2, Supabase, D1 e Turso quando le chiavi ci sono', () => {
    const env: StorageEnv = {
      CLOUDINARY_CLOUD_NAME: 'h2w',
      CLOUDINARY_UPLOAD_PRESET: 'unsigned',
      R2: createFakeR2() as any,
      R2_PUBLIC_BASE_URL: 'https://media.example.com/',
      SUPABASE_URL: 'https://progetto.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'service-key',
      SUPABASE_STORAGE_BUCKET: 'h2w-audio',
      DB: createFakeD1() as any,
      TURSO_DATABASE_URL: 'libsql://h2w.turso.io',
      TURSO_AUTH_TOKEN: 'token',
    };
    expect(storageAvailability(env)).toEqual({
      cloudinary: true,
      r2: true,
      supabase: true,
      d1: true,
      turso: true,
    });
  });

  it('normalizza l endpoint LibSQL in HTTPS', () => {
    expect(resolveTursoEndpoint('libsql://h2w-org.turso.io')).toBe('https://h2w-org.turso.io');
    expect(resolveTursoEndpoint('https://h2w-org.turso.io/')).toBe('https://h2w-org.turso.io');
    expect(resolveTursoEndpoint('ftp://nope')).toBeNull();
    expect(resolveTursoEndpoint('')).toBeNull();
  });
});

describe('Caricamento nel Worker', () => {
  it('rifiuta un media oltre il limite dello spazio dedicato', async () => {
    const result = await storeMedia({} as StorageEnv, {
      kind: 'video',
      bytes: bytesOf(STORAGE_LIMITS_BYTES.video + 1),
      contentType: 'video/mp4',
      key: 'video/troppo-grande.mp4',
    });
    expect(result.success).toBe(false);
    expect(result.error).toContain('limite 5000 KB');
  });

  it('senza nessuno spazio configurato dichiara il motivo invece di perdere il file', async () => {
    const result = await storeMedia({} as StorageEnv, {
      kind: 'video',
      bytes: bytesOf(1024),
      contentType: 'video/mp4',
      key: 'video/clip.mp4',
    });
    expect(result.success).toBe(false);
    expect(result.reason).toBe('nessuno-spazio-configurato');
  });

  it('carica il video su R2 quando il binding è presente', async () => {
    const bucket = createFakeR2();
    const env: StorageEnv = { R2: bucket as any, R2_PUBLIC_BASE_URL: 'https://media.example.com' };
    const result = await storeMedia(env, {
      kind: 'video',
      bytes: bytesOf(2048),
      contentType: 'video/mp4',
      key: 'video/clip.mp4',
    });
    expect(result).toMatchObject({
      success: true,
      provider: 'r2',
      url: 'https://media.example.com/video/clip.mp4',
      fallback: false,
    });
    expect(bucket.objects.get('video/clip.mp4')?.contentType).toBe('video/mp4');
  });

  it('ripiega su D1 per le immagini quando Cloudinary non è configurato', async () => {
    const db = createFakeD1();
    const result = await storeMedia({ DB: db as any }, {
      kind: 'image',
      bytes: bytesOf(4096),
      contentType: 'image/webp',
      key: 'image/banner.webp',
    });
    expect(result.success).toBe(true);
    expect(result.provider).toBe('d1');
    expect(result.fallback).toBe(true);
    expect(result.url?.startsWith('/api/media/')).toBe(true);
  });

  it('carica l audio su Supabase con la chiave di servizio', async () => {
    const chiamate: Array<{ url: string; init: any }> = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url: any, init: any) => {
      chiamate.push({ url: String(url), init });
      return new Response('{}', { status: 200 });
    });
    const env: StorageEnv = {
      SUPABASE_URL: 'https://progetto.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'service-key',
      SUPABASE_STORAGE_BUCKET: 'h2w-audio',
    };
    const result = await storeMedia(env, {
      kind: 'audio',
      bytes: bytesOf(1500),
      contentType: 'audio/mpeg',
      key: 'audio/spot.mp3',
    });
    expect(result).toMatchObject({
      success: true,
      provider: 'supabase',
      url: 'https://progetto.supabase.co/storage/v1/object/public/h2w-audio/audio/spot.mp3',
      fallback: false,
    });
    expect(chiamate[0].url).toBe('https://progetto.supabase.co/storage/v1/object/h2w-audio/audio/spot.mp3');
    expect(chiamate[0].init.headers.Authorization).toBe('Bearer service-key');
    expect(chiamate[0].init.headers['x-upsert']).toBe('true');
  });
});

describe('Pulizia degli spazi cloud', () => {
  it('cancella su R2 e dichiara i motivi quando gli altri spazi sono spenti', async () => {
    const bucket = createFakeR2();
    const env: StorageEnv = { R2: bucket as any, R2_PUBLIC_BASE_URL: 'https://media.example.com' };
    await storeMedia(env, {
      kind: 'video',
      bytes: bytesOf(64),
      contentType: 'video/mp4',
      key: 'video/scaduto.mp4',
    });

    const risultati = await purgeMedia(env, [
      { provider: 'r2', id: 'video/scaduto.mp4', kind: 'video' },
      { provider: 'supabase', id: 'audio/spot.mp3', kind: 'audio' },
      { provider: 'cloudinary', id: 'h2w/banner', kind: 'image' },
    ]);

    expect(risultati[0]).toEqual({ provider: 'r2', id: 'video/scaduto.mp4', deleted: true, reason: undefined });
    expect(risultati[1].deleted).toBe(false);
    expect(risultati[1].reason).toBe('supabase-non-configurato');
    expect(risultati[2].deleted).toBe(false);
    expect(risultati[2].reason).toBe('cloudinary-non-configurato');
    expect(bucket.objects.size).toBe(0);
  });

  it('non cancella da Cloudinary senza chiave API: lo dichiara', async () => {
    const risultati = await purgeMedia(
      { CLOUDINARY_CLOUD_NAME: 'h2w', CLOUDINARY_UPLOAD_PRESET: 'unsigned' },
      [{ provider: 'cloudinary', id: 'h2w/banner', kind: 'image' }]
    );
    expect(risultati[0]).toEqual({
      provider: 'cloudinary',
      id: 'h2w/banner',
      deleted: false,
      reason: 'cloudinary-api-key-assente',
    });
  });
});

describe('Conservazione a zero spreco nel Worker', () => {
  it('elimina dal cloud gli asset delle campagne scadute e libera il record D1', async () => {
    const bucket = createFakeR2();
    const db = createFakeD1();
    const env: StorageEnv = { DB: db as any, R2: bucket as any, R2_PUBLIC_BASE_URL: 'https://media.example.com' };

    const stored = await storeMedia(env, {
      kind: 'video',
      bytes: bytesOf(128),
      contentType: 'video/mp4',
      key: 'video/campagna-vecchia.mp4',
    });
    expect(stored.provider).toBe('r2');
    expect(bucket.objects.size).toBe(1);

    await storeAdAssetMetadata(env, {
      campaignId: 'cmp_scaduta',
      kind: 'video',
      provider: 'r2',
      url: stored.url || '',
      publicId: stored.publicId,
      bytes: 128,
      expiresAt: 1_000,
      keepForRepeat: true,
    });
    expect(db.rows.size).toBe(1);

    const esito = await sweepExpiredAdAssets(env, 2_000);

    expect(esito.checked).toBe(1);
    expect(esito.kept).toBe(0);
    expect(esito.purged).toEqual([
      { provider: 'r2', id: 'video/campagna-vecchia.mp4', deleted: true, reason: undefined },
    ]);
    expect(bucket.objects.size).toBe(0);
    expect(db.rows.size).toBe(0);
  });

  it('tiene sul cloud gli asset ancora dentro il periodo pagato', async () => {
    const bucket = createFakeR2();
    const db = createFakeD1();
    const env: StorageEnv = { DB: db as any, R2: bucket as any, R2_PUBLIC_BASE_URL: 'https://media.example.com' };

    await storeMedia(env, {
      kind: 'video',
      bytes: bytesOf(128),
      contentType: 'video/mp4',
      key: 'video/campagna-attiva.mp4',
    });
    await storeAdAssetMetadata(env, {
      campaignId: 'cmp_attiva',
      kind: 'video',
      provider: 'r2',
      url: 'https://media.example.com/video/campagna-attiva.mp4',
      publicId: 'video/campagna-attiva.mp4',
      bytes: 128,
      expiresAt: 9_999,
      keepForRepeat: true,
    });

    const esito = await sweepExpiredAdAssets(env, 2_000);

    expect(esito.kept).toBe(1);
    expect(esito.purged).toEqual([]);
    expect(bucket.objects.size).toBe(1);
    expect(db.rows.size).toBe(1);
  });

  it('senza D1 non tenta nessuna pulizia e non genera errori', async () => {
    const esito = await sweepExpiredAdAssets({} as StorageEnv, 2_000);
    expect(esito).toEqual({ checked: 0, purged: [], kept: 0 });
  });
});

describe('Cataloghi e negozi PIN', () => {
  it('senza Turso ripiega su Firestore senza errore bloccante', async () => {
    const result = await storeCatalogRecord({}, 'shops', 'shop_1', { name: 'Bottega' });
    expect(result).toEqual({
      success: false,
      provider: 'firestore',
      fallback: true,
      error: 'turso-non-configurato',
    });
  });

  it('scrive su Turso con pipeline HTTP quando è configurato', async () => {
    const chiamate: Array<{ url: string; body: any }> = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url: any, init: any) => {
      chiamate.push({ url: String(url), body: JSON.parse(String(init?.body || '{}')) });
      return new Response(JSON.stringify({ results: [{ type: 'ok', response: { type: 'execute', result: { cols: [], rows: [] } } }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });
    const env: StorageEnv = {
      TURSO_DATABASE_URL: 'libsql://h2w.turso.io',
      TURSO_AUTH_TOKEN: 'token',
    };
    const result = await storeCatalogRecord(env, 'shops', 'shop_1', { name: 'Bottega' });
    expect(result).toEqual({ success: true, provider: 'turso', fallback: false });
    expect(chiamate[0].url).toBe('https://h2w.turso.io/v2/pipeline');
    expect(chiamate[0].body.requests[0].stmt.sql).toContain('CREATE TABLE IF NOT EXISTS h2w_catalog_kv');
    expect(chiamate[1].body.requests[0].stmt.args.map((arg: any) => arg.value)).toEqual([
      'shops',
      'shop_1',
      JSON.stringify({ name: 'Bottega' }),
      expect.any(String),
    ]);
  });
});

describe('Router client', () => {
  it('con contenuto personale non contatta il cloud e resta sul dispositivo', async () => {
    const risultato = await routeMediaUpload(new Blob([new Uint8Array(1200)], { type: 'image/png' }), 'image', {
      keepForRepeat: false,
    });
    expect(risultato.provider).toBe('local');
    expect(risultato.fallback).toBe(true);
  });

  it('rifiuta un video oltre 5 MB indicando il limite in KB', async () => {
    await expect(
      routeMediaUpload(new Blob([new Uint8Array(STORAGE_LIMITS_BYTES.video + 10)], { type: 'video/mp4' }), 'video', {
        keepForRepeat: true,
        planActive: true,
      })
    ).rejects.toThrow('limite per lo spazio video è 5000 KB');
  });
});
