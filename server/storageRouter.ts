/**
 * Router di stoccaggio lato Worker.
 *
 * Ogni tipo di media ha uno spazio dedicato; se lo spazio dedicato non ha le
 * chiavi configurate si scende lungo la catena dei ripieghi già attivi, senza
 * errori per l'utente. Contenuti personali e campagne scadute non vengono
 * caricati affatto: restano sul dispositivo e i file remoti vengono eliminati.
 */

import { putMedia, deleteMedia, MAX_MEDIA_BYTES } from './mediaStore';
import { saveAdsRow, loadAdsSnapshot, deleteAdsRow } from './adsStore';
import { isR2Configured, putR2Media, deleteR2Media } from './r2Store';
import { isSupabaseConfigured, putSupabaseMedia, deleteSupabaseMedia } from './supabaseStorage';
import { isTursoConfigured, upsertTursoRecord, listTursoRecords } from './tursoStore';
import type { R2Env, R2BucketLike } from './r2Store';
import type { SupabaseEnv } from './supabaseStorage';
import type { TursoEnv } from './tursoStore';
import type { D1DatabaseLike } from './idempotencyStore';

export type StorageKind = 'image' | 'video' | 'audio';
export type StorageProvider = 'cloudinary' | 'r2' | 'supabase' | 'd1' | 'turso' | 'local';

export const STORAGE_LIMITS_KB: Record<StorageKind, number> = {
  image: 350,
  video: 5_000,
  audio: 300,
};

export const STORAGE_LIMITS_BYTES: Record<StorageKind, number> = {
  image: STORAGE_LIMITS_KB.image * 1024,
  video: STORAGE_LIMITS_KB.video * 1024,
  audio: STORAGE_LIMITS_KB.audio * 1024,
};

export interface StorageEnv extends R2Env, SupabaseEnv, TursoEnv {
  DB?: D1DatabaseLike;
  CLOUDINARY_CLOUD_NAME?: string;
  CLOUDINARY_UPLOAD_PRESET?: string;
  CLOUDINARY_API_KEY?: string;
  CLOUDINARY_API_SECRET?: string;
  R2?: R2BucketLike;
}

export interface StorageAvailability {
  cloudinary: boolean;
  r2: boolean;
  supabase: boolean;
  d1: boolean;
  turso: boolean;
}

export function storageAvailability(env?: StorageEnv): StorageAvailability {
  const cloudName = String(env?.CLOUDINARY_CLOUD_NAME || '').trim();
  const preset = String(env?.CLOUDINARY_UPLOAD_PRESET || '').trim();
  return {
    cloudinary: Boolean(cloudName && preset),
    r2: isR2Configured(env),
    supabase: isSupabaseConfigured(env),
    d1: Boolean(env?.DB),
    turso: isTursoConfigured(env),
  };
}

/** Prima lo spazio dedicato, poi i ripieghi già attivi. */
export function planServerOrder(kind: StorageKind, availability: StorageAvailability): Array<'cloudinary' | 'r2' | 'supabase' | 'd1'> {
  const chain: Array<'cloudinary' | 'r2' | 'supabase' | 'd1'> = [];
  if (kind === 'image') {
    if (availability.cloudinary) chain.push('cloudinary');
    if (availability.d1) chain.push('d1');
  } else if (kind === 'video') {
    if (availability.r2) chain.push('r2');
    if (availability.cloudinary) chain.push('cloudinary');
    if (availability.d1) chain.push('d1');
  } else {
    if (availability.supabase) chain.push('supabase');
    if (availability.cloudinary) chain.push('cloudinary');
    if (availability.d1) chain.push('d1');
  }
  return chain;
}

/** Conservazione: si carica sul cloud solo ciò che va ripetuto entro il periodo pagato. */
export function shouldKeepInCloud(input: {
  keepForRepeat?: boolean;
  planActive?: boolean;
  expiresAt?: number | null;
  now?: number;
}): boolean {
  const now = typeof input.now === 'number' ? input.now : Date.now();
  if (!input.keepForRepeat || !input.planActive) return false;
  if (typeof input.expiresAt === 'number' && input.expiresAt > 0) return input.expiresAt > now;
  return true;
}

function cloudinaryResourceType(kind: StorageKind): 'image' | 'video' {
  return kind === 'image' ? 'image' : 'video';
}

async function uploadToCloudinary(
  env: StorageEnv | undefined,
  bytes: Uint8Array,
  contentType: string,
  kind: StorageKind
): Promise<{ url: string; publicId: string } | null> {
  const cloudName = String(env?.CLOUDINARY_CLOUD_NAME || '').trim();
  const preset = String(env?.CLOUDINARY_UPLOAD_PRESET || '').trim();
  if (!cloudName || !preset) return null;
  try {
    const form = new FormData();
    form.append('file', new Blob([bytes], { type: contentType || 'application/octet-stream' }));
    form.append('upload_preset', preset);
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${cloudinaryResourceType(kind)}/upload`,
      { method: 'POST', body: form }
    );
    if (!res.ok) return null;
    const data: any = await res.json().catch(() => null);
    const url = typeof data?.secure_url === 'string' ? data.secure_url : '';
    if (!url) return null;
    return { url, publicId: String(data?.public_id || '') };
  } catch {
    return null;
  }
}

async function sha1Hex(input: string): Promise<string> {
  const buffer = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

/** Cloudinary cancella solo con firma: servono `CLOUDINARY_API_KEY` e `CLOUDINARY_API_SECRET`. */
export async function destroyCloudinaryAsset(
  env: StorageEnv | undefined,
  publicId: string,
  kind: StorageKind = 'image'
): Promise<{ deleted: boolean; reason?: string }> {
  const cloudName = String(env?.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = String(env?.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = String(env?.CLOUDINARY_API_SECRET || '').trim();
  if (!cloudName) return { deleted: false, reason: 'cloudinary-non-configurato' };
  if (!apiKey || !apiSecret) return { deleted: false, reason: 'cloudinary-api-key-assente' };
  if (!publicId) return { deleted: false, reason: 'public-id-mancante' };
  try {
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = await sha1Hex(`public_id=${publicId}&timestamp=${timestamp}${apiSecret}`);
    const form = new FormData();
    form.append('public_id', publicId);
    form.append('timestamp', String(timestamp));
    form.append('api_key', apiKey);
    form.append('signature', signature);
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${cloudinaryResourceType(kind)}/destroy`,
      { method: 'POST', body: form }
    );
    if (!res.ok) return { deleted: false, reason: `cloudinary-http-${res.status}` };
    const data: any = await res.json().catch(() => null);
    return { deleted: data?.result === 'ok', reason: data?.result ? undefined : String(data?.result || 'esito-sconosciuto') };
  } catch {
    return { deleted: false, reason: 'cloudinary-errore-rete' };
  }
}

export interface StoreMediaInput {
  kind: StorageKind;
  bytes: Uint8Array;
  contentType: string;
  key: string;
  keepForRepeat?: boolean;
  campaignId?: string;
  expiresAt?: number | null;
}

export interface StoreMediaResult {
  success: boolean;
  provider?: StorageProvider;
  url?: string;
  publicId?: string;
  bytes?: number;
  fallback?: boolean;
  error?: string;
  reason?: string;
}

function decodeKey(key: string): string {
  return key.replace(/^\/+/, '');
}

export async function storeMedia(
  env: StorageEnv | undefined,
  input: StoreMediaInput
): Promise<StoreMediaResult> {
  const limit = STORAGE_LIMITS_BYTES[input.kind];
  if (input.bytes.byteLength > limit) {
    return {
      success: false,
      error: `File troppo grande per lo spazio ${input.kind}: ${Math.round(input.bytes.byteLength / 1024)} KB, limite ${STORAGE_LIMITS_KB[input.kind]} KB.`,
    };
  }

  const availability = storageAvailability(env);
  const order = planServerOrder(input.kind, availability);
  const key = decodeKey(input.key);

  for (const provider of order) {
    if (provider === 'r2') {
      const url = await putR2Media(env, key, input.bytes, input.contentType);
      if (url) {
        return {
          success: true,
          provider: 'r2',
          url,
          publicId: key,
          bytes: input.bytes.byteLength,
          fallback: input.kind !== 'video',
        };
      }
      continue;
    }
    if (provider === 'supabase') {
      const url = await putSupabaseMedia(env, key, input.bytes, input.contentType);
      if (url) {
        return {
          success: true,
          provider: 'supabase',
          url,
          publicId: key,
          bytes: input.bytes.byteLength,
          fallback: input.kind !== 'audio',
        };
      }
      continue;
    }
    if (provider === 'cloudinary') {
      const uploaded = await uploadToCloudinary(env, input.bytes, input.contentType, input.kind);
      if (uploaded) {
        return {
          success: true,
          provider: 'cloudinary',
          url: uploaded.url,
          publicId: uploaded.publicId,
          bytes: input.bytes.byteLength,
          fallback: input.kind !== 'image',
        };
      }
      continue;
    }
    if (provider === 'd1') {
      if (input.bytes.byteLength > MAX_MEDIA_BYTES) continue;
      const mediaId = key.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 96) || `m_${Date.now()}`;
      const put = await putMedia(env, { id: mediaId, contentType: input.contentType, bytes: input.bytes });
      if (put.ok) {
        return {
          success: true,
          provider: 'd1',
          url: `/api/media/${mediaId}`,
          publicId: mediaId,
          bytes: input.bytes.byteLength,
          fallback: true,
        };
      }
    }
  }

  return { success: false, error: 'Nessuno spazio di archiviazione configurato.', reason: 'nessuno-spazio-configurato' };
}

/** Registra i metadati dell'annuncio in D1 (`h2w_ads_kv`, kind `media`): ~1-2 KB per record. */
export async function storeAdAssetMetadata(
  env: StorageEnv | undefined,
  record: {
    campaignId: string;
    kind: StorageKind;
    provider: StorageProvider;
    url: string;
    publicId?: string;
    bytes: number;
    expiresAt?: number | null;
    keepForRepeat?: boolean;
  }
): Promise<boolean> {
  if (!env?.DB || !record.campaignId) return false;
  return saveAdsRow(env, 'media', `${record.campaignId}_${record.kind}_${Date.now()}`, {
    ...record,
    createdAt: new Date().toISOString(),
  });
}

export interface PurgeTarget {
  provider: StorageProvider;
  id: string;
  kind?: StorageKind;
}

export interface PurgeResult {
  provider: string;
  id: string;
  deleted: boolean;
  reason?: string;
}

export async function purgeMedia(
  env: StorageEnv | undefined,
  targets: PurgeTarget[]
): Promise<PurgeResult[]> {
  const results: PurgeResult[] = [];
  for (const target of targets || []) {
    const kind = target.kind || 'image';
    if (target.provider === 'r2') {
      const deleted = await deleteR2Media(env, decodeKey(target.id));
      results.push({ provider: 'r2', id: target.id, deleted, reason: deleted ? undefined : 'r2-non-configurato' });
      continue;
    }
    if (target.provider === 'supabase') {
      const deleted = await deleteSupabaseMedia(env, decodeKey(target.id));
      results.push({ provider: 'supabase', id: target.id, deleted, reason: deleted ? undefined : 'supabase-non-configurato' });
      continue;
    }
    if (target.provider === 'cloudinary') {
      const outcome = await destroyCloudinaryAsset(env, target.id, kind);
      results.push({ provider: 'cloudinary', id: target.id, ...outcome });
      continue;
    }
    if (target.provider === 'd1') {
      const deleted = await deleteMedia(env, target.id);
      results.push({ provider: 'd1', id: target.id, deleted, reason: deleted ? undefined : 'd1-non-configurato' });
      continue;
    }
    results.push({ provider: target.provider, id: target.id, deleted: false, reason: 'spazio-senza-cancellazione' });
  }
  return results;
}

export interface CatalogRecordResult {
  success: boolean;
  provider: 'turso' | 'firestore';
  fallback: boolean;
  error?: string;
}

/** Cataloghi e negozi PIN: Turso se configurato, altrimenti Firestore (già attivo). */
export async function storeCatalogRecord(
  env: StorageEnv | undefined,
  kind: string,
  id: string,
  payload: unknown
): Promise<CatalogRecordResult> {
  if (!isTursoConfigured(env)) {
    return { success: false, provider: 'firestore', fallback: true, error: 'turso-non-configurato' };
  }
  const saved = await upsertTursoRecord(env, kind, id, payload);
  if (!saved) {
    return { success: false, provider: 'firestore', fallback: true, error: 'turso-scrittura-fallita' };
  }
  return { success: true, provider: 'turso', fallback: false };
}

export async function listCatalogRecords(
  env: StorageEnv | undefined,
  kind: string,
  limit = 200
): Promise<{ provider: 'turso' | 'firestore'; fallback: boolean; records: Array<Record<string, unknown>> }> {
  if (!isTursoConfigured(env)) {
    return { provider: 'firestore', fallback: true, records: [] };
  }
  const records = await listTursoRecords(env, kind, limit);
  if (records === null) {
    return { provider: 'firestore', fallback: true, records: [] };
  }
  return { provider: 'turso', fallback: false, records };
}

export interface StorageSweepResult {
  checked: number;
  purged: PurgeResult[];
  kept: number;
}

/**
 * Libera subito lo spazio degli inserzionisti: elimina dal cloud gli asset delle
 * campagne scadute e non rinnovate, poi rimuove il relativo record da D1.
 */
export async function sweepExpiredAdAssets(
  env: StorageEnv | undefined,
  now: number = Date.now()
): Promise<StorageSweepResult> {
  if (!env?.DB) return { checked: 0, purged: [], kept: 0 };
  const snapshot = await loadAdsSnapshot({ DB: env.DB });
  if (!snapshot) return { checked: 0, purged: [], kept: 0 };

  // Senza la chiave dello spazio non si cancella nulla: il record resta per il prossimo giro.
  const scaduti = snapshot.media.filter(([, payload]) => {
    const scadenza = Number(payload?.expiresAt ?? 0);
    return scadenza > 0 && scadenza <= now && String(payload?.publicId || '').trim().length > 0;
  });

  const purged: PurgeResult[] = [];
  for (const [rowId, payload] of scaduti) {
    const esiti = await purgeMedia(env, [
      {
        provider: String(payload?.provider || '') as StorageProvider,
        id: String(payload?.publicId || ''),
        kind: (String(payload?.kind || 'image') as StorageKind) || 'image',
      },
    ]);
    purged.push(...esiti);
    if (esiti.every((esito) => esito.deleted || esito.reason === 'spazio-senza-cancellazione')) {
      await deleteAdsRow(env, 'media', rowId);
    }
  }

  return { checked: snapshot.media.length, purged, kept: snapshot.media.length - scaduti.length };
}
