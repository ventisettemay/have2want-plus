/**
 * Risolve l'URL base dell'API per le chiamate cross-blocco (Blocco 1 Express e Blocco 2 Worker).
 * In sviluppo punta allo stesso origin; in produzione può essere sovrascritto via env.
 */
export const API_BASE_URL = (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_API_URL)
  ? (import.meta as any).env.VITE_API_URL
  : '';

export function resolveApiUrl(path: string, baseUrl?: string): string {
  const base = baseUrl || API_BASE_URL;
  if (!base) return path;
  return `${base.replace(/\/$/, '')}${path.startsWith('/') ? '' : '/'}${path}`;
}

export function getApiBaseUrl(url?: string): string {
  if (url !== undefined && url !== null) return url.replace(/\/$/, '');
  return API_BASE_URL;
}

export function buildApiUrl(path: string, baseUrl?: string): string {
  return resolveApiUrl(path, baseUrl);
}

// ==================== PONTE MULTI-NODO ESTERNO (ZERO DEPS) ====================
// Connettori HTTP standard (fetch) con fallback automatico.
// Le credenziali restano lato server (worker.ts); il browser usa solo cache locale.

export interface MultiNodeConnectorConfig {
  tursoUrl: string;
  tursoToken: string;
  upstashUrl: string;
  upstashToken: string;
  cloudinaryCloudName: string;
  cloudinaryUploadPreset: string;
}

export function getMultiNodeConnectorConfig(): MultiNodeConnectorConfig {
  const env = (typeof import.meta !== 'undefined' ? (import.meta as any).env : {}) || {};
  const g = (typeof globalThis !== 'undefined' ? (globalThis as any) : {}) || {};
  return {
    tursoUrl: String(env?.VITE_TURSO_DATABASE_URL || env?.TURSO_DATABASE_URL || g?.TURSO_DATABASE_URL || ''),
    tursoToken: String(env?.VITE_TURSO_AUTH_TOKEN || env?.TURSO_AUTH_TOKEN || g?.TURSO_AUTH_TOKEN || ''),
    upstashUrl: String(env?.VITE_UPSTASH_REDIS_REST_URL || env?.UPSTASH_REDIS_REST_URL || g?.UPSTASH_REDIS_REST_URL || ''),
    upstashToken: String(env?.VITE_UPSTASH_REDIS_REST_TOKEN || env?.UPSTASH_REDIS_REST_TOKEN || g?.UPSTASH_REDIS_REST_TOKEN || ''),
    cloudinaryCloudName: String(env?.VITE_CLOUDINARY_CLOUD_NAME || env?.CLOUDINARY_CLOUD_NAME || g?.CLOUDINARY_CLOUD_NAME || ''),
    cloudinaryUploadPreset: String(env?.VITE_CLOUDINARY_UPLOAD_PRESET || env?.CLOUDINARY_UPLOAD_PRESET || g?.CLOUDINARY_UPLOAD_PRESET || ''),
  };
}

export function isMultiNodeConfigured(): { turso: boolean; upstash: boolean; cloudinary: boolean } {
  const cfg = getMultiNodeConnectorConfig();
  return {
    turso: Boolean(cfg.tursoUrl),
    upstash: Boolean(cfg.upstashUrl),
    cloudinary: Boolean(cfg.cloudinaryCloudName),
  };
}

// Cache locale leggera su browser (localStorage + IndexedDB con TTL)
const H2W_CACHE_PREFIX = 'h2w_cache_';

export function setCachedValue(key: string, value: unknown, ttlMs: number = 5 * 60 * 1000): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(H2W_CACHE_PREFIX + key, JSON.stringify({ value, expires: Date.now() + ttlMs }));
  } catch {
    // fallback silenzioso
  }
}

export function getCachedValue<T = any>(key: string): T | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(H2W_CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.expires !== 'number' || Date.now() > parsed.expires) {
      localStorage.removeItem(H2W_CACHE_PREFIX + key);
      return null;
    }
    return parsed.value as T;
  } catch {
    return null;
  }
}

export function clearCachedValue(key: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(H2W_CACHE_PREFIX + key);
  } catch {
    // noop
  }
}

// IndexedDB (best-effort, nessuna elaborazione pesante sulla CPU)
export async function setCachedValueIDB(key: string, value: unknown, ttlMs: number = 5 * 60 * 1000): Promise<void> {
  if (typeof indexedDB === 'undefined') return setCachedValue(key, value, ttlMs);
  try {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('h2w_cache', 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv', { keyPath: 'key' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const tx = db.transaction('kv', 'readwrite');
    tx.objectStore('kv').put({ key: H2W_CACHE_PREFIX + key, value, expires: Date.now() + ttlMs });
    await new Promise<void>((resolve) => { tx.oncomplete = () => resolve(); tx.onerror = () => resolve(); });
    db.close();
  } catch {
    setCachedValue(key, value, ttlMs);
  }
}

export async function getCachedValueIDB<T = any>(key: string): Promise<T | null> {
  if (typeof indexedDB === 'undefined') return getCachedValue<T>(key);
  try {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('h2w_cache', 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv', { keyPath: 'key' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const tx = db.transaction('kv', 'readonly');
    const rec = await new Promise<any>((resolve) => {
      const r = tx.objectStore('kv').get(H2W_CACHE_PREFIX + key);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => resolve(null);
    });
    db.close();
    if (!rec || Date.now() > rec.expires) return null;
    return rec.value as T;
  } catch {
    return getCachedValue<T>(key);
  }
}

// Fetch standard con fallback automatico
export async function fetchWithFallback(primaryUrl: string, fallbackUrl?: string, init?: RequestInit): Promise<Response | null> {
  try {
    const res = await fetch(primaryUrl, init);
    if (res && res.ok) return res;
  } catch {
    // fallback
  }
  if (fallbackUrl) {
    try {
      return await fetch(fallbackUrl, init);
    } catch {
      return null;
    }
  }
  return null;
}

// Durata predefinita annunci (giorni) - centralizzata
export const DEFAULT_LISTING_EXPIRY_DAYS = 30;
