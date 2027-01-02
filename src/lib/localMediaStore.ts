/**
 * Archivio locale dei contenuti personali e delle campagne scadute.
 *
 * Regola di conservazione: quello che non è pubblicità attiva non sale sul cloud.
 * Questi byte restano sul dispositivo (IndexedDB, disponibile su Pi Browser) e
 * vengono rimossi dal cloud con `purgeRemoteMedia` in `mediaStorageRouter.ts`.
 */

export type LocalMediaKind = 'image' | 'video' | 'audio';

export interface LocalMediaRecord {
  id: string;
  kind: LocalMediaKind;
  mimeType: string;
  bytes: number;
  blob: Blob;
  campaignId?: string;
  createdAt: number;
  expiresAt?: number | null;
  keepForRepeat: boolean;
}

const DB_NAME = 'h2w_local_media';
const DB_VERSION = 1;
const STORE = 'assets';

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, { keyPath: 'id' });
          store.createIndex('campaignId', 'campaignId', { unique: false });
          store.createIndex('expiresAt', 'expiresAt', { unique: false });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

export async function saveLocalMedia(record: LocalMediaRecord): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(record);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function getLocalMedia(id: string): Promise<LocalMediaRecord | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const request = db.transaction(STORE, 'readonly').objectStore(STORE).get(id);
      request.onsuccess = () => resolve((request.result as LocalMediaRecord) || null);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function listLocalMedia(): Promise<LocalMediaRecord[]> {
  const db = await openDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const request = db.transaction(STORE, 'readonly').objectStore(STORE).getAll();
      request.onsuccess = () => resolve(((request.result as LocalMediaRecord[]) || []).slice());
      request.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function deleteLocalMedia(id: string): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

/** Rimuove i contenuti personali oltre la data di scadenza. Ritorna gl'identificativi rimossi. */
export async function purgExpiredLocalMedia(now: number = Date.now()): Promise<string[]> {
  const all = await listLocalMedia();
  const scaduti = all.filter((item) => typeof item.expiresAt === 'number' && item.expiresAt > 0 && item.expiresAt <= now);
  const rimossi: string[] = [];
  for (const item of scaduti) {
    if (await deleteLocalMedia(item.id)) rimossi.push(item.id);
  }
  return rimossi;
}

const urlCache = new Map<string, string>();

/** URL utilisabile in `<img>`, `<video>`, `<audio>` per un asset locale. */
export async function localMediaObjectUrl(id: string): Promise<string | null> {
  const cached = urlCache.get(id);
  if (cached) return cached;
  const record = await getLocalMedia(id);
  if (!record) return null;
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return null;
  const url = URL.createObjectURL(record.blob);
  urlCache.set(id, url);
  return url;
}

export function relaseLocalMediaUrl(id: string): void {
  const url = urlCache.get(id);
  if (!url) return;
  try {
    URL.revokeObjectURL(url);
  } catch {
    /* già rimossa */
  }
  urlCache.delete(id);
}

export function resetLocalMediaStoreForTests(): void {
  dbPromise = null;
  urlCache.clear();
}
