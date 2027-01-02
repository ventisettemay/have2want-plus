/**
 * Spazio video: Cloudflare R2.
 *
 * Usa il binding nativo del Worker (`R2` oppure `MEDIA_R2`), quindi non serve
 * nessuna firma S3 né chiave nel repository. Senza binding il router ripiega
 * sugli spazi già attivi: il video non viene mai perso, cambia solo destinazione.
 */

export interface R2BucketLike {
  put: (
    key: string,
    value: ArrayBuffer | Uint8Array,
    options?: { httpMetadata?: { contentType?: string } }
  ) => Promise<unknown>;
  get?: (key: string) => Promise<unknown>;
  delete: (key: string) => Promise<unknown>;
}

export interface R2Env {
  R2?: R2BucketLike;
  MEDIA_R2?: R2BucketLike;
  R2_PUBLIC_BASE_URL?: string;
}

export function resolveR2Bucket(env?: R2Env): R2BucketLike | null {
  const bucket = env?.R2 || env?.MEDIA_R2;
  if (!bucket || typeof bucket.put !== 'function' || typeof bucket.delete !== 'function') return null;
  return bucket;
}

export function resolveR2PublicBase(env?: R2Env): string {
  const raw = String(env?.R2_PUBLIC_BASE_URL || '').trim();
  return raw.replace(/\/+$/, '');
}

export function isR2Configured(env?: R2Env): boolean {
  return Boolean(resolveR2Bucket(env) && resolveR2PublicBase(env));
}

export async function putR2Media(
  env: R2Env | undefined,
  key: string,
  bytes: Uint8Array,
  contentType: string
): Promise<string | null> {
  const bucket = resolveR2Bucket(env);
  const base = resolveR2PublicBase(env);
  if (!bucket || !base) return null;
  try {
    await bucket.put(key, bytes, { httpMetadata: { contentType } });
    return `${base}/${key.replace(/^\/+/, '')}`;
  } catch {
    return null;
  }
}

export async function deleteR2Media(env: R2Env | undefined, key: string): Promise<boolean> {
  const bucket = resolveR2Bucket(env);
  if (!bucket) return false;
  try {
    await bucket.delete(key);
    return true;
  } catch {
    return false;
  }
}
