// Primitive minime per la Firestore REST API usate dalle rotte server che scrivono
// documenti riservati (piani, ordini) con le credenziali del service account.
// Solo fetch + oggetti JSON: girano identiche nel Worker Cloudflare e in Node.

export const DEFAULT_FIRESTORE_DATABASE_ID =
  'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa';

export const FIRESTORE_TIMEOUT_MS = 10_000;

export interface FirestoreRestContext {
  accessToken: string;
  baseUrl: string;
  fetchImpl: typeof fetch;
}

export function documentsBaseUrl(projectId: string, databaseId?: string): string {
  const dbId = String(databaseId || '').trim() || DEFAULT_FIRESTORE_DATABASE_ID;
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(dbId)}/documents`;
}

export function toFirestoreValue(value: unknown): Record<string, unknown> {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') {
    return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  }
  if (typeof value === 'string') return { stringValue: value };
  if (Array.isArray(value)) {
    return { arrayValue: { values: value.filter((v) => v !== undefined).map(toFirestoreValue) } };
  }
  if (typeof value === 'object') {
    const fields: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      if (nested !== undefined) fields[key] = toFirestoreValue(nested);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(value) };
}

export function fromFirestoreValue(value: any): any {
  if (!value || typeof value !== 'object') return undefined;
  if ('stringValue' in value) return value.stringValue;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return Number(value.doubleValue);
  if ('booleanValue' in value) return Boolean(value.booleanValue);
  if ('nullValue' in value) return null;
  if ('timestampValue' in value) return value.timestampValue;
  if ('arrayValue' in value) {
    return Array.isArray(value.arrayValue?.values)
      ? value.arrayValue.values.map(fromFirestoreValue)
      : [];
  }
  if ('mapValue' in value) {
    const out: Record<string, any> = {};
    for (const [key, nested] of Object.entries(value.mapValue?.fields || {})) {
      out[key] = fromFirestoreValue(nested);
    }
    return out;
  }
  return undefined;
}

export function decodeDocumentFields(fields: any): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [key, nested] of Object.entries(fields || {})) {
    out[key] = fromFirestoreValue(nested);
  }
  return out;
}

export type ReadDocumentResult =
  | { ok: true; found: true; data: Record<string, any> }
  | { ok: true; found: false; data: null }
  | { ok: false; status: number; error: string };

export async function getDocument(
  ctx: FirestoreRestContext,
  collection: string,
  docId: string
): Promise<ReadDocumentResult> {
  try {
    const res = await ctx.fetchImpl(
      `${ctx.baseUrl}/${encodeURIComponent(collection)}/${encodeURIComponent(docId)}`,
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${ctx.accessToken}` },
        redirect: 'error',
        signal: AbortSignal.timeout(FIRESTORE_TIMEOUT_MS),
      }
    );
    if (res.status === 404) return { ok: true, found: false, data: null };
    if (!res.ok) {
      return { ok: false, status: 503, error: `Firestore GET HTTP ${res.status}` };
    }
    const doc: any = await res.json().catch(() => null);
    return { ok: true, found: true, data: decodeDocumentFields(doc?.fields) };
  } catch (err: any) {
    return { ok: false, status: 503, error: err?.message || 'Firestore non raggiungibile.' };
  }
}

export interface WriteDocumentResult {
  ok: boolean;
  status: number;
  error?: string;
}

/**
 * Scrive un documento aggiornando solo i campi indicati (`updateMask`), come
 * `setDoc(ref, data, { merge: true })`. Con `create: true` (documento assente)
 * la maschera viene omessa e il PATCH inserisce il documento completo.
 */
export async function patchDocument(
  ctx: FirestoreRestContext,
  collection: string,
  docId: string,
  data: Record<string, unknown>,
  options: { create?: boolean } = {}
): Promise<WriteDocumentResult> {
  const keys = Object.keys(data).filter((key) => data[key] !== undefined);
  if (keys.length === 0) {
    return { ok: false, status: 400, error: 'Nessun campo da scrivere.' };
  }

  const fields: Record<string, unknown> = {};
  for (const key of keys) fields[key] = toFirestoreValue(data[key]);

  const mask = new URLSearchParams();
  if (options.create !== true) {
    for (const key of keys) mask.append('updateMask.fieldPaths', key);
  }
  const query = mask.toString();

  try {
    const res = await ctx.fetchImpl(
      `${ctx.baseUrl}/${encodeURIComponent(collection)}/${encodeURIComponent(docId)}${query ? `?${query}` : ''}`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${ctx.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ fields }),
        redirect: 'error',
        signal: AbortSignal.timeout(FIRESTORE_TIMEOUT_MS),
      }
    );
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      return { ok: false, status: 502, error: `Firestore PATCH HTTP ${res.status}: ${detail.slice(0, 200)}` };
    }
    return { ok: true, status: 200 };
  } catch (err: any) {
    return { ok: false, status: 503, error: err?.message || 'Firestore non raggiungibile.' };
  }
}
