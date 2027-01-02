/**
 * Router di stoccaggio multi-spazio.
 *
 * Ogni tipo di media ha un solo spazio dedicato:
 *   immagini  -> Cloudinary (WebP compresso lato client, max 350 KB)
 *   video     -> Cloudflare R2 (max 5 MB)
 *   audio     -> Supabase Storage (max 300 KB)
 *   metadati  -> Cloudflare D1 (`h2w_ads_kv`)
 *   cataloghi -> Turso (LibSQL)
 *   utenti    -> Firebase Firestore
 *
 * Contenuti personali e campagne scadute non salgono sul cloud: restano in
 * IndexedDB sul dispositivo (`localMediaStore.ts`) e i file remoti vengono eliminati.
 */

import { resolveApiUrl } from './apiConfig';
import { uploadMediaToCloudinary } from './cloudinaryUpload';
import { saveLocalMedia, purgExpiredLocalMedia, type LocalMediaKind } from './localMediaStore';

export type MediaKind = LocalMediaKind;

export type StorageProvider = 'cloudinary' | 'r2' | 'supabase' | 'd1' | 'turso' | 'firestore' | 'local';

/** Limiti in KB per spazio dedicato. */
export const MEDIA_LIMITS_KB: Record<MediaKind, number> = {
  image: 350,
  video: 5_000,
  audio: 300,
};

export const MEDIA_LIMITS_BYTES: Record<MediaKind, number> = {
  image: MEDIA_LIMITS_KB.image * 1024,
  video: MEDIA_LIMITS_KB.video * 1024,
  audio: MEDIA_LIMITS_KB.audio * 1024,
};

export interface RetentionInput {
  keepForRepeat?: boolean;
  planActive?: boolean;
  expiresAt?: number | null;
  now?: number;
}

/**
 * Conservazione a zero spreco: si tiene sul cloud solo ciò che è pubblicità attiva
 * o salvata per essere ripetuta, e solo fino alla fine del periodo pagato.
 */
export function isRetentionActive(input: RetentionInput = {}): boolean {
  const now = typeof input.now === 'number' ? input.now : Date.now();
  if (!input.keepForRepeat || !input.planActive) return false;
  if (typeof input.expiresAt === 'number' && input.expiresAt > 0) {
    return input.expiresAt > now;
  }
  return true;
}

export interface StorageAvailability {
  cloudinary: boolean;
  r2: boolean;
  supabase: boolean;
  d1: boolean;
  turso: boolean;
}

export const NO_STORAGE_AVAILABLE: StorageAvailability = {
  cloudinary: false,
  r2: false,
  supabase: false,
  d1: false,
  turso: false,
};

/**
 * Ordine dei tentativi per tipo di media: prima lo spazio dedicato, poi gli spazi
 * già attivi come ripiego, infine l'archivio locale sul dispositivo.
 */
export function planProviderOrder(kind: MediaKind, availability: StorageAvailability): StorageProvider[] {
  const chain: StorageProvider[] = [];
  if (kind === 'image') {
    if (availability.cloudinary) chain.push('cloudinary');
    if (availability.d1) chain.push('d1');
  } else if (kind === 'video') {
    if (availability.r2) chain.push('r2');
    if (availability.cloudinary) chain.push('cloudinary');
  } else {
    if (availability.supabase) chain.push('supabase');
    if (availability.cloudinary) chain.push('cloudinary');
    if (availability.d1) chain.push('d1');
  }
  chain.push('local');
  return chain;
}

export interface PreparedMedia {
  blob: Blob;
  bytes: number;
  mimeType: string;
  compressed: boolean;
  note?: string;
}

function blobOf(file: Blob, mimeType?: string): Blob {
  if (!mimeType || file.type === mimeType) return file;
  return new Blob([file], { type: mimeType });
}

function canUseCanvas(): boolean {
  return typeof document !== 'undefined' && typeof document.createElement === 'function';
}

async function loadBitmap(blob: Blob): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void; relase: () => void } | null> {
  const bitmapFactory = (globalThis as any).createImageBitmap;
  if (typeof bitmapFactory === 'function') {
    try {
      const bitmap = await bitmapFactory(blob);
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        relase: () => bitmap.close?.(),
      };
    } catch {
      return null;
    }
  }
  if (typeof Image === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return null;
  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(blob);
    img.onload = () =>
      resolve({
        width: img.naturalWidth,
        height: img.naturalHeight,
        draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
        relase: () => URL.revokeObjectURL(objectUrl),
      });
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    img.src = objectUrl;
  });
}

async function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((result) => resolve(result), mimeType, quality);
    } catch {
      resolve(null);
    }
  });
}

/** Converte un'immagine in WebP finché non scende sotto il limite dello spazio immagini. */
export async function compressImageToLimit(file: Blob, maxBytes: number = MEDIA_LIMITS_BYTES.image): Promise<PreparedMedia> {
  if (file.size <= maxBytes) {
    return { blob: file, bytes: file.size, mimeType: file.type || 'image/jpeg', compressed: false };
  }
  if (!canUseCanvas()) {
    return { blob: file, bytes: file.size, mimeType: file.type, compressed: false, note: 'compressione-non-disponibile' };
  }

  const source = await loadBitmap(file);
  if (!source) {
    return { blob: file, bytes: file.size, mimeType: file.type, compressed: false, note: 'immagine-non-leggibile' };
  }

  const qualita = [0.82, 0.72, 0.62, 0.52, 0.44, 0.36];
  const scale = [1, 0.85, 0.72, 0.6, 0.5];
  let migliore: { blob: Blob; bytes: number } | null = null;

  try {
    for (const s of scale) {
      const width = Math.max(1, Math.round(source.width * s));
      const height = Math.max(1, Math.round(source.height * s));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) break;
      source.draw(ctx, width, height);
      for (const q of qualita) {
        const blob = await canvasToBlob(canvas, 'image/webp', q);
        if (!blob) continue;
        if (!migliore || blob.size < migliore.bytes) migliore = { blob, bytes: blob.size };
        if (blob.size <= maxBytes) {
          return { blob, bytes: blob.size, mimeType: 'image/webp', compressed: true };
        }
      }
    }
  } finally {
    source.relase();
  }

  if (migliore) {
    return {
      blob: migliore.blob,
      bytes: migliore.bytes,
      mimeType: 'image/webp',
      compressed: true,
      note: 'limite-non-raggiungibile',
    };
  }
  return { blob: file, bytes: file.size, mimeType: file.type, compressed: false, note: 'compressione-fallita' };
}

function encodeWavMono(samples: Float32Array, sampleRate: number): Blob {
  const dataLength = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);
  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataLength, true);
  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

async function downmixAndResample(blob: Blob, sampleRate: number): Promise<Blob | null> {
  const AudioCtx = (globalThis as any).AudioContext || (globalThis as any).webkitAudioContext;
  const OfflineCtx = (globalThis as any).OfflineAudioContext || (globalThis as any).webkitOfflineAudioContext;
  if (typeof OfflineCtx !== 'function') return null;
  let decoded: AudioBuffer | null = null;
  try {
    if (typeof AudioCtx === 'function') {
      const ctx = new AudioCtx();
      decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
      ctx.close?.();
    }
  } catch {
    return null;
  }
  if (!decoded) return null;

  const canali = decoded.numberOfChannels;
  const lunghezza = decoded.length;
  const mono = new Float32Array(lunghezza);
  for (let c = 0; c < canali; c += 1) {
    const dati = decoded.getChannelData(c);
    for (let i = 0; i < lunghezza; i += 1) mono[i] += dati[i] / canali;
  }

  const target = Math.max(1, Math.round((lunghezza * sampleRate) / decoded.sampleRate));
  const offline = new OfflineCtx(1, target, sampleRate);
  const buffer = offline.createBuffer(1, lunghezza, decoded.sampleRate);
  buffer.copyToChannel(mono, 0);
  const node = offline.createBufferSource();
  node.buffer = buffer;
  node.connect(offline.destination);
  node.start();
  const renderizzato = await offline.startRendering();
  return encodeWavMono(renderizzato.getChannelData(0), sampleRate);
}

/**
 * Porta uno spot vocale sotto il limite dello spazio audio.
 * Gli MP3/OGG già entro il limite passano intatti; oltre, si riduce a mono
 * con frequenza decrescente e si codifica in WAV (nessuna libreria esterna).
 */
export async function compressAudioToLimit(file: Blob, maxBytes: number = MEDIA_LIMITS_BYTES.audio): Promise<PreparedMedia> {
  if (file.size <= maxBytes) {
    return { blob: file, bytes: file.size, mimeType: file.type || 'audio/mpeg', compressed: false };
  }
  for (const rate of [24_000, 16_000, 12_000, 8_000]) {
    const ridotto = await downmixAndResample(file, rate);
    if (ridotto && ridotto.size <= maxBytes) {
      return { blob: ridotto, bytes: ridotto.size, mimeType: 'audio/wav', compressed: true };
    }
  }
  return {
    blob: file,
    bytes: file.size,
    mimeType: file.type,
    compressed: false,
    note: 'audio-oltre-il-limite',
  };
}

export async function prepareMedia(file: Blob, kind: MediaKind): Promise<PreparedMedia> {
  if (kind === 'image') return compressImageToLimit(file);
  if (kind === 'audio') return compressAudioToLimit(file);
  if (file.size > MEDIA_LIMITS_BYTES.video) {
    throw new Error(
      `Video troppo grande: ${Math.round(file.size / 1024)} KB. Il limite per lo spazio video è ${MEDIA_LIMITS_KB.video} KB (5 MB).`
    );
  }
  return { blob: file, bytes: file.size, mimeType: file.type || 'video/mp4', compressed: false };
}

async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < buffer.length; i += chunk) {
    binary += String.fromCharCode.apply(null, Array.from(buffer.subarray(i, i + chunk)) as unknown as number[]);
  }
  return btoa(binary);
}

function kindFromBlob(blob: Blob, kind: MediaKind): MediaKind {
  if (kind) return kind;
  if (blob.type.startsWith('image/')) return 'image';
  if (blob.type.startsWith('video/')) return 'video';
  return 'audio';
}

export interface RouteOptions extends RetentionInput {
  campaignId?: string;
  fileName?: string;
}

export interface RoutedMedia {
  url: string;
  provider: StorageProvider;
  bytes: number;
  mimeType: string;
  fallback: boolean;
  compressed: boolean;
  localId?: string;
  note?: string;
}

export async function fetchStorageStatus(): Promise<StorageAvailability> {
  try {
    const res = await fetch(resolveApiUrl('/api/storage/status'));
    if (!res.ok) return NO_STORAGE_AVAILABLE;
    const data = await res.json().catch(() => null);
    const providers = data?.providers || {};
    return {
      cloudinary: Boolean(providers.cloudinary),
      r2: Boolean(providers.r2),
      supabase: Boolean(providers.supabase),
      d1: Boolean(providers.d1),
      turso: Boolean(providers.turso),
    };
  } catch {
    return NO_STORAGE_AVAILABLE;
  }
}

async function uploadThroughWorker(
  prepared: PreparedMedia,
  kind: MediaKind,
  options: RouteOptions
): Promise<{ url: string; provider: StorageProvider } | null> {
  try {
    const res = await fetch(resolveApiUrl('/api/storage/upload'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind,
        data: await blobToBase64(prepared.blob),
        contentType: prepared.mimeType,
        keepForRepeat: Boolean(options.keepForRepeat),
        campaignId: options.campaignId || '',
        fileName: options.fileName || '',
      }),
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    if (!data?.success || !data?.url) return null;
    return { url: String(data.url), provider: (data.provider as StorageProvider) || 'd1' };
  } catch {
    return null;
  }
}

async function saveLocally(
  prepared: PreparedMedia,
  kind: MediaKind,
  options: RouteOptions
): Promise<RoutedMedia> {
  const id = `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const saved = await saveLocalMedia({
    id,
    kind,
    mimeType: prepared.mimeType,
    bytes: prepared.bytes,
    blob: prepared.blob,
    campaignId: options.campaignId,
    createdAt: Date.now(),
    expiresAt: options.expiresAt ?? null,
    keepForRepeat: Boolean(options.keepForRepeat),
  });
  let url = '';
  if (saved && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    url = URL.createObjectURL(prepared.blob);
  }
  return {
    url,
    provider: 'local',
    bytes: prepared.bytes,
    mimeType: prepared.mimeType,
    fallback: true,
    compressed: prepared.compressed,
    localId: saved ? id : undefined,
    note: saved ? prepared.note : 'archivio-locale-non-disponibile',
  };
}

/**
 * Instrada un media verso lo spazio corretto applicando la regola di conservazione.
 * Contenuto personale o campagna scaduta -> solo archivio locale, nessun cloud.
 */
export async function routeMediaUpload(
  file: Blob,
  kind: MediaKind,
  options: RouteOptions = {}
): Promise<RoutedMedia> {
  const tipo = kindFromBlob(file, kind);
  const prepared = await prepareMedia(file, tipo);

  if (!isRetentionActive(options)) {
    return saveLocally(prepared, tipo, options);
  }

  const throughWorker = await uploadThroughWorker(prepared, tipo, options);
  if (throughWorker) {
    return {
      url: throughWorker.url,
      provider: throughWorker.provider,
      bytes: prepared.bytes,
      mimeType: prepared.mimeType,
      fallback: throughWorker.provider === 'd1' && tipo !== 'image',
      compressed: prepared.compressed,
      note: prepared.note,
    };
  }

  if (tipo === 'image' || tipo === 'video') {
    try {
      const fileForCloudinary =
        typeof File === 'function'
          ? new File([prepared.blob], options.fileName || `h2w-${Date.now()}`, { type: prepared.mimeType })
          : null;
      if (fileForCloudinary) {
        const uploaded = await uploadMediaToCloudinary(fileForCloudinary);
        if (uploaded?.url) {
          return {
            url: uploaded.url,
            provider: 'cloudinary',
            bytes: prepared.bytes,
            mimeType: prepared.mimeType,
            fallback: tipo === 'video',
            compressed: prepared.compressed,
            note: prepared.note,
          };
        }
      }
    } catch {
      /* si prosegue verso l'archivio locale */
    }
  }

  return saveLocally(prepared, tipo, options);
}

export interface RemoteAsset {
  provider: StorageProvider;
  id: string;
}

export async function purgeRemoteMedia(
  assets: RemoteAsset[]
): Promise<Array<{ provider: string; id: string; deleted: boolean; reason?: string }>> {
  if (!Array.isArray(assets) || assets.length === 0) return [];
  try {
    const res = await fetch(resolveApiUrl('/api/storage/purge'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assets }),
    });
    if (!res.ok) {
      return assets.map((asset) => ({ provider: asset.provider, id: asset.id, deleted: false, reason: `http-${res.status}` }));
    }
    const data = await res.json().catch(() => null);
    return Array.isArray(data?.results) ? data.results : [];
  } catch {
    return assets.map((asset) => ({ provider: asset.provider, id: asset.id, deleted: false, reason: 'rete-non-disponibile' }));
  }
}

/**
 * Pulizia periodica: libera l'archivio locale scaduto e chiede al Worker di
 * eliminare dal cloud gli asset delle campagne scadute e non rinnovate.
 */
export async function runStorageRetentionSweep(
  now: number = Date.now()
): Promise<{ localRemoved: string[]; cloudPurged: number }> {
  const localRemoved = await purgExpiredLocalMedia(now);
  let cloudPurged = 0;
  try {
    const res = await fetch(resolveApiUrl('/api/storage/sweep'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ now }),
    });
    if (res.ok) {
      const data = await res.json().catch(() => null);
      const purged = Array.isArray(data?.purged) ? data.purged : [];
      cloudPurged = purged.filter((item: any) => item?.deleted).length;
    }
  } catch {
    /* la pulizia locale è già avvenuta: il cloud si riprova al prossimo avvio */
  }
  return { localRemoved, cloudPurged };
}
