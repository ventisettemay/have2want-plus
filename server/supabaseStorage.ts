/**
 * Spazio audio: Supabase Storage.
 *
 * Upload via REST con la chiave di servizio, che resta lato Worker.
 * Senza `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` e `SUPABASE_STORAGE_BUCKET`
 * l'adattatore si dichiara non configurato e il router usa il ripiego.
 */

export interface SupabaseEnv {
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  SUPABASE_STORAGE_BUCKET?: string;
}

export interface SupabaseConfig {
  url: string;
  serviceKey: string;
  bucket: string;
}

export function resolveSupabaseConfig(env?: SupabaseEnv): SupabaseConfig | null {
  const url = String(env?.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const serviceKey = String(env?.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const bucket = String(env?.SUPABASE_STORAGE_BUCKET || '').trim();
  if (!url.startsWith('https://') || !serviceKey || !bucket) return null;
  return { url, serviceKey, bucket };
}

export function isSupabaseConfigured(env?: SupabaseEnv): boolean {
  return resolveSupabaseConfig(env) !== null;
}

function objectPath(bucket: string, path: string): string {
  return `${bucket}/${path.replace(/^\/+/, '')}`;
}

export function supabasePublicUrl(env: SupabaseEnv | undefined, path: string): string | null {
  const cfg = resolveSupabaseConfig(env);
  if (!cfg) return null;
  return `${cfg.url}/storage/v1/object/public/${objectPath(cfg.bucket, path)}`;
}

export async function putSupabaseMedia(
  env: SupabaseEnv | undefined,
  path: string,
  bytes: Uint8Array,
  contentType: string
): Promise<string | null> {
  const cfg = resolveSupabaseConfig(env);
  if (!cfg) return null;
  try {
    const res = await fetch(`${cfg.url}/storage/v1/object/${objectPath(cfg.bucket, path)}`, {
      method: 'POST',
      headers: {
        apikey: cfg.serviceKey,
        Authorization: `Bearer ${cfg.serviceKey}`,
        'Content-Type': contentType || 'application/octet-stream',
        'x-upsert': 'true',
        'cache-control': 'max-age=31536000',
      },
      body: bytes as unknown as BodyInit,
    });
    if (!res.ok) return null;
    return supabasePublicUrl(env, path);
  } catch {
    return null;
  }
}

export async function deleteSupabaseMedia(env: SupabaseEnv | undefined, path: string): Promise<boolean> {
  const cfg = resolveSupabaseConfig(env);
  if (!cfg) return false;
  try {
    const res = await fetch(`${cfg.url}/storage/v1/object/${objectPath(cfg.bucket, path)}`, {
      method: 'DELETE',
      headers: {
        apikey: cfg.serviceKey,
        Authorization: `Bearer ${cfg.serviceKey}`,
      },
    });
    return res.ok;
  } catch {
    return false;
  }
}
