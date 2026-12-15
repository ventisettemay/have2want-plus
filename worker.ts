// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// Cloudflare Worker autonomo per Urbano3D / HAVE2WANT PLUS
// Gestisce le API /api/* senza esporre secret al frontend e mantenendo i contratti identici a server.ts

import {
  hasFirebaseServiceAccount,
  mintFirebaseCustomToken,
  normalizePiFirebaseUid,
  resolveFirebaseServiceAccount,
  type FirebaseTokenEnv,
} from './server/firebaseAuthToken';
import {
  acquireIdempotencyLock,
  hasIdempotencyLock,
  releaseIdempotencyLock,
  resetMemoryIdempotencyForTests,
  resolveIdempotencyScope,
  type D1DatabaseLike,
  type IdempotencyEnv,
} from './server/idempotencyStore';
import {
  executeServerA2uPayout,
  getA2uSigningReadiness,
  type HorizonSignerFn,
  type PiA2uEnv,
} from './server/piA2uService';
import {
  executeServerWalletPointsSync,
  refundWithdrawalPoints,
  reserveAndDebitWithdrawalPoints,
  recordPiPayment,
  type WalletSyncEnv,
} from './server/firestoreWalletSync';
import { getGoogleDatastoreAccessToken } from './server/firebaseAuthToken';
import { fetchWindyWebcams } from './server/windyWebcams';
import { fetchOmmSatellites } from './server/satellitesOmm';
import { proxyOverpassQuery } from './server/overpassProxy';
import {
  createHandshake,
  confirmHandshake,
  resolveUserIdFromHeaders,
} from './server/handshakeService';
import { runGeminiAssist } from './server/aiAssist';
import { isValidPiWalletAddress } from './src/lib/piWalletAddress';
import {
  persistA2uOutcome,
  shouldRefundPoints,
  resolveA2uStatusFromPayout,
  reconcileA2uWithdrawal,
  reconcilePendingA2uForUid,
} from './server/a2uReconciliation';
import { saveA2uRecord } from './server/a2uStore';
async function safeFetch(input: any, init?: any) {
  try {
    return await globalThis.fetch(input, init);
  } catch (err) {
    console.error("fetch error:", err);
    throw err;
  }
}

export interface WorkerEnv extends FirebaseTokenEnv, IdempotencyEnv, PiA2uEnv, WalletSyncEnv {
  PI_API_KEY?: string;
  VITE_PI_SANDBOX?: string;
  PI_NETWORK?: string;
  PI_REQUIRE_VERIFIED_WALLET?: string;
  ALLOWED_ORIGINS?: string;
  PI_VALIDATION_KEY?: string;
  WINDY_WEBCAMS_API_KEY?: string;
  DB?: D1DatabaseLike;
  ASSETS?: { fetch: (req: Request) => Promise<Response> };
  // Multi-nodo esterno (fallback automatico)
  TURSO_DATABASE_URL?: string;
  TURSO_AUTH_TOKEN?: string;
  UPSTASH_REDIS_REST_URL?: string;
  UPSTASH_REDIS_REST_TOKEN?: string;
  CLOUDINARY_CLOUD_NAME?: string;
  CLOUDINARY_UPLOAD_PRESET?: string;
  GEMINI_API_KEY?: string;
  GROQ_API_KEY?: string;
  GROQ_MODEL?: string;
  GEMINI_MODEL?: string;
}

// Rate limiting per Cloudflare Worker (usando Durable Objects o cache edge)
const RATE_LIMIT_WINDOW_MS = 60_000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 30; // 30 requests per minute per IP

async function checkWorkerRateLimit(request: Request, env: WorkerEnv): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const cache = getDefaultCache();
  const cacheKey = `ratelimit:${ip}`;
  
  if (cache) {
    try {
      const cached = await cache.match(new Request(`https://ratelimit.internal/${cacheKey}`));
      if (cached) {
        const data = await cached.json();
        const now = Date.now();
        if (now - data.windowStart < RATE_LIMIT_WINDOW_MS) {
          if (data.count >= RATE_LIMIT_MAX_REQUESTS) {
            return { allowed: false, remaining: 0, resetAt: data.windowStart + RATE_LIMIT_WINDOW_MS };
          }
          data.count++;
          const response = new Response(JSON.stringify(data), {
            headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60' }
          });
          await cache.put(new Request(`https://ratelimit.internal/${cacheKey}`), response);
          return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS - data.count, resetAt: data.windowStart + RATE_LIMIT_WINDOW_MS };
        }
      }
    } catch {
      // Ignora errori cache
    }
  }
  
  // Fallback in-memory (per isolate corrente)
  const now = Date.now();
  const data = { count: 1, windowStart: now };
  if (cache) {
    try {
      await cache.put(
        new Request(`https://ratelimit.internal/${cacheKey}`),
        new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60' } })
      );
    } catch {}
  }
  return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS - 1, resetAt: now + RATE_LIMIT_WINDOW_MS };
}

// ==================== CONNETTORI MULTI-NODO ESTERNO (ZERO DEPS) ====================
function getTursoConfig(env: WorkerEnv): { url: string; token: string } | null {
  const rawUrl = typeof env?.TURSO_DATABASE_URL === 'string' ? env.TURSO_DATABASE_URL.trim() : '';
  const token = typeof env?.TURSO_AUTH_TOKEN === 'string' ? env.TURSO_AUTH_TOKEN.trim() : '';
  if (!rawUrl) return null;
  const url = rawUrl.replace(/^libsql:\/\//, 'https://').replace(/\/$/, '');
  return { url, token };
}

async function tursoExecute(env: WorkerEnv, sql: string, args: any[] = []): Promise<any | null> {
  const cfg = getTursoConfig(env);
  if (!cfg) return null; // fallback automatico
  try {
    const res = await globalThis.fetch(cfg.url + '/v2/pipeline', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(cfg.token ? { Authorization: 'Bearer ' + cfg.token } : {}),
      },
      body: JSON.stringify({ requests: [{ type: 'execute', stmt: { sql, args } }, { type: 'close' }] }),
    });
    if (!res.ok) return null;
    return await res.json().catch(() => null);
  } catch {
    return null; // fallback automatico
  }
}

function getUpstashConfig(env: WorkerEnv): { url: string; token: string } | null {
  const url = typeof env?.UPSTASH_REDIS_REST_URL === 'string' ? env.UPSTASH_REDIS_REST_URL.trim().replace(/\/$/, '') : '';
  const token = typeof env?.UPSTASH_REDIS_REST_TOKEN === 'string' ? env.UPSTASH_REDIS_REST_TOKEN.trim() : '';
  if (!url) return null;
  return { url, token };
}

async function upstashCommand(env: WorkerEnv, ...command: any[]): Promise<any | null> {
  const cfg = getUpstashConfig(env);
  if (!cfg) return null; // fallback automatico
  try {
    const res = await globalThis.fetch(cfg.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(cfg.token ? { Authorization: 'Bearer ' + cfg.token } : {}),
      },
      body: JSON.stringify(command),
    });
    if (!res.ok) return null;
    return await res.json().catch(() => null);
  } catch {
    return null; // fallback automatico
  }
}

function getCloudinaryConfig(env: WorkerEnv): { cloudName: string; uploadPreset: string } | null {
  const cloudName = typeof env?.CLOUDINARY_CLOUD_NAME === 'string' ? env.CLOUDINARY_CLOUD_NAME.trim() : '';
  const uploadPreset = typeof env?.CLOUDINARY_UPLOAD_PRESET === 'string' ? env.CLOUDINARY_UPLOAD_PRESET.trim() : '';
  if (!cloudName) return null;
  return { cloudName, uploadPreset };
}

function cloudinaryUploadUrl(env: WorkerEnv): string | null {
  const cfg = getCloudinaryConfig(env);
  if (!cfg) return null; // fallback automatico
  return 'https://api.cloudinary.com/v1_1/' + cfg.cloudName + '/image/upload';
}

export interface WorkerExecutionContext {
  waitUntil?: (promise: Promise<unknown>) => void;
}

export interface WorkerRequestHooks {
  horizonSigner?: HorizonSignerFn;
}

const PI_API_BASE = 'https://api.minepi.com/v2';
const RAINVIEWER_MAPS_URL = 'https://api.rainviewer.com/public/weather-maps.json';

export function resetWorkerDeduplicationStateForTests() {
  resetMemoryIdempotencyForTests();
}

const PUBLIC_CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Idempotency-Key, X-Firebase-Token',
};

const NO_CACHE_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
  Pragma: 'no-cache',
};

function getConfiguredPiApiKey(env: WorkerEnv): string {
  const key = typeof env?.PI_API_KEY === 'string' ? env.PI_API_KEY.trim() : '';
  if (!key || key === 'MY_PI_API_KEY' || key === 'PLACEHOLDER') return '';
  return key;
}

// Rete Pi esplicita: nessun default. Senza PI_NETWORK/VITE_PI_SANDBOX la rete è "unconfigured".
function resolvePiNetwork(env: WorkerEnv): 'testnet' | 'mainnet' | null {
  const network = String(env?.PI_NETWORK || '').toLowerCase();
  if (network === 'testnet' || network === 'mainnet') return network;
  const sandbox = String(env?.VITE_PI_SANDBOX || '').toLowerCase();
  if (sandbox === 'true') return 'testnet';
  if (sandbox === 'false') return 'mainnet';
  return null;
}

function isSandboxMode(env: WorkerEnv): boolean {
  return resolvePiNetwork(env) === 'testnet';
}

function resolvePiHorizonUrl(env: WorkerEnv): string | null {
  const network = resolvePiNetwork(env);
  if (network === 'testnet') return 'https://api.testnet.minepi.com';
  if (network === 'mainnet') return 'https://api.mainnet.minepi.com';
  return null;
}

function resolvePiCorsHeaders(
  request: Request,
  env: WorkerEnv
): { headers: Record<string, string>; blocked: boolean } {
  const rawList = typeof env?.ALLOWED_ORIGINS === 'string' ? env.ALLOWED_ORIGINS.trim() : '';
  if (!rawList) {
    return { headers: PUBLIC_CORS_HEADERS, blocked: false };
  }
  const allowed = rawList.split(',').map((s) => s.trim()).filter(Boolean);
  if (allowed.length === 0) {
    return { headers: PUBLIC_CORS_HEADERS, blocked: false };
  }
  const reqOrigin = request.headers.get('Origin');
  if (reqOrigin && allowed.includes(reqOrigin)) {
    return {
      headers: {
        'Access-Control-Allow-Origin': reqOrigin,
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers':
          'Content-Type, Authorization, Idempotency-Key, X-Firebase-Token',
        Vary: 'Origin',
      },
      blocked: false,
    };
  }
  return {
    headers: {
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers':
        'Content-Type, Authorization, Idempotency-Key, X-Firebase-Token',
    },
    blocked: Boolean(reqOrigin),
  };
}

function jsonResponse(
  payload: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
  corsHeaders: Record<string, string> = PUBLIC_CORS_HEADERS
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders,
      ...extraHeaders,
    },
  });
}

function isValidPiIdentifier(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return trimmed.length >= 3 && trimmed.length <= 128 && /^[A-Za-z0-9_.:-]+$/.test(trimmed);
}

// ---- Ordini Pi firmati (HMAC-SHA256): integrità senza storage sul runtime edge ----
interface PiOrderPayload {
  v: 1;
  uid: string;
  amountPi: number;
  metadata: Record<string, unknown>;
  iat: number;
  exp: number;
  nonce: string;
}

const PI_ORDER_TTL_MS = 30 * 60 * 1000;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(value: string): Uint8Array | null {
  try {
    const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

async function hmacSha256(secret: string, message: string): Promise<Uint8Array> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return new Uint8Array(signature);
}

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function createPiOrderToken(
  secret: string,
  uid: string,
  amountPi: number,
  metadata: Record<string, unknown> = {}
): Promise<{ orderId: string; payload: PiOrderPayload }> {
  const now = Date.now();
  const payload: PiOrderPayload = {
    v: 1,
    uid,
    amountPi,
    metadata,
    iat: now,
    exp: now + PI_ORDER_TTL_MS,
    nonce: bytesToBase64Url(crypto.getRandomValues(new Uint8Array(9))),
  };
  const encoded = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const signature = bytesToBase64Url(await hmacSha256(secret, encoded));
  return { orderId: `ord_${encoded}.${signature}`, payload };
}

export async function verifyPiOrderToken(
  secret: string,
  token: unknown
): Promise<{ ok: boolean; payload?: PiOrderPayload; error?: string }> {
  if (typeof token !== 'string' || !token.startsWith('ord_')) {
    return { ok: false, error: 'Ordine di pagamento assente o non valido.' };
  }
  const [encoded, signature] = token.slice(4).split('.');
  if (!encoded || !signature) return { ok: false, error: 'Ordine di pagamento malformato.' };

  const expected = bytesToBase64Url(await hmacSha256(secret, encoded));
  if (!constantTimeEquals(expected, signature)) {
    return { ok: false, error: 'Firma dell\'ordine non valida.' };
  }

  const raw = base64UrlToBytes(encoded);
  if (!raw) return { ok: false, error: 'Ordine di pagamento illeggibile.' };

  let payload: PiOrderPayload;
  try {
    payload = JSON.parse(new TextDecoder().decode(raw)) as PiOrderPayload;
  } catch {
    return { ok: false, error: 'Ordine di pagamento illeggibile.' };
  }

  if (payload?.v !== 1 || typeof payload.uid !== 'string' || !Number.isFinite(payload.amountPi)) {
    return { ok: false, error: 'Contenuto dell\'ordine non valido.' };
  }
  if (typeof payload.exp !== 'number' || payload.exp < Date.now()) {
    return { ok: false, error: 'Ordine di pagamento scaduto.' };
  }
  return { ok: true, payload };
}

async function fetchPiPayment(
  paymentId: string,
  apiKey: string
): Promise<{ ok: boolean; payment?: any; status?: number; error?: string }> {
  try {
    const res = await safeFetch(`${PI_API_BASE}/payments/${encodeURIComponent(paymentId)}`, {
      method: 'GET',
      headers: { Authorization: `Key ${apiKey}` },
      redirect: 'error',
    });
    if (!res.ok) {
      return { ok: false, status: res.status, error: `Pi API HTTP ${res.status}` };
    }
    const body: any = await res.json().catch(() => ({}));
    const payment = body?.payment ?? body;
    if (!payment || typeof payment !== 'object') {
      return { ok: false, status: 502, error: 'Risposta Pi priva del pagamento.' };
    }
    return { ok: true, payment };
  } catch (err: any) {
    return { ok: false, status: 502, error: err?.message || 'Errore connessione Pi Network' };
  }
}

async function verifyPiCaller(
  request: Request,
  body: Record<string, any>
): Promise<{ ok: boolean; uid?: string; status?: number; error?: string }> {
  const accessToken = extractBearerToken(request, body);
  if (!accessToken) {
    return { ok: false, status: 401, error: 'accessToken Pi Pioneer obbligatorio.' };
  }
  try {
    const meRes = await safeFetch(`${PI_API_BASE}/me`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
      redirect: 'error',
    });
    if (!meRes.ok) {
      return { ok: false, status: 401, error: 'Sessione Pi Pioneer non valida o scaduta (/v2/me).' };
    }
    const meData: any = await meRes.json().catch(() => ({}));
    const uid = String(meData?.uid || '');
    if (!uid) return { ok: false, status: 401, error: 'Identità Pi priva di uid.' };
    return { ok: true, uid };
  } catch (err: any) {
    return { ok: false, status: 502, error: err?.message || 'Errore verifica identità Pi' };
  }
}

/** Confronta il pagamento Pi con l'ordine firmato: nessun dato del client è considerato prova. */
async function verifyPaymentIntegrity(
  payment: any,
  apiKey: string,
  uid: string,
  expectedTxid?: string
): Promise<{ ok: boolean; status?: number; code?: string; error?: string; order?: PiOrderPayload }> {
  if (payment?.status?.cancelled || payment?.status?.user_cancelled) {
    return { ok: false, status: 409, code: 'PAYMENT_CANCELLED', error: 'Pagamento annullato su Pi Network.' };
  }
  const paymentUid = String(payment?.user_uid ?? payment?.uid ?? '');
  if (paymentUid && paymentUid !== uid) {
    return { ok: false, status: 403, code: 'PAYMENT_UID_MISMATCH', error: 'Pagamento appartenente a un altro utente.' };
  }
  const orderCheck = await verifyPiOrderToken(apiKey, payment?.metadata?.orderId);
  if (!orderCheck.ok || !orderCheck.payload) {
    return { ok: false, status: 409, code: 'ORDER_INVALID', error: orderCheck.error || 'Ordine non valido.' };
  }
  const order = orderCheck.payload;
  if (order.uid !== uid) {
    return { ok: false, status: 403, code: 'ORDER_UID_MISMATCH', error: 'Ordine non intestato a questo utente.' };
  }
  const paymentAmount = Number(payment?.amount);
  if (!Number.isFinite(paymentAmount) || Math.abs(paymentAmount - order.amountPi) > 1e-9) {
    return {
      ok: false,
      status: 409,
      code: 'AMOUNT_MISMATCH',
      error: `Importo del pagamento (${paymentAmount}) diverso dall'ordine (${order.amountPi}).`,
    };
  }
  if (expectedTxid) {
    const onChainTxid = String(payment?.transaction?.txid ?? payment?.transaction?.tx_id ?? '');
    if (onChainTxid && onChainTxid !== expectedTxid) {
      return { ok: false, status: 409, code: 'TXID_MISMATCH', error: 'txid diverso da quello registrato su Pi.' };
    }
    if (payment?.status?.developer_approved !== true) {
      return { ok: false, status: 409, code: 'PAYMENT_NOT_APPROVED', error: 'Pagamento non ancora approvato dal server.' };
    }
  }
  return { ok: true, order };
}

function isAllowedRainViewerUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    return (
      parsed.hostname === 'tilecache.rainviewer.com' ||
      parsed.hostname === 'api.rainviewer.com'
    );
  } catch {
    return false;
  }
}

async function parseJsonBody(request: Request): Promise<Record<string, any> | null> {
  try {
    const text = await request.text();
    if (!text) return {};
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return null;
  }
}

function getDefaultCache(): Cache | null {
  try {
    if (typeof caches !== 'undefined' && (caches as any)?.default) {
      return (caches as any).default as Cache;
    }
  } catch {
    // non disponibile fuori dal runtime Cloudflare Worker
  }
  return null;
}

function extractBearerToken(request: Request, body: Record<string, any>): string {
  const auth = request.headers.get('Authorization') || '';
  if (auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return typeof body?.accessToken === 'string' ? body.accessToken.trim() : '';
}

export async function handleWorkerRequest(
  request: Request,
  env: WorkerEnv = {},
  ctx?: WorkerExecutionContext,
  hooks?: WorkerRequestHooks
): Promise<Response> {
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method.toUpperCase();
  const isProtectedRoute =
    pathname.startsWith('/api/pi/') ||
    pathname.startsWith('/api/auth/') ||
    pathname.startsWith('/api/wallet/');
  const piCors = isProtectedRoute
    ? resolvePiCorsHeaders(request, env)
    : { headers: PUBLIC_CORS_HEADERS, blocked: false };

  // CORS Preflight
  if (method === 'OPTIONS') {
    if (isProtectedRoute && piCors.blocked) {
      return jsonResponse({ error: 'Origine non autorizzata' }, 403, {}, piCors.headers);
    }
    return new Response(null, {
      status: 204,
      headers: piCors.headers,
    });
  }

  if (isProtectedRoute && piCors.blocked) {
    return jsonResponse(
      { error: 'Origine non autorizzata per API protette' },
      403,
      {},
      piCors.headers
    );
  }

  // Rate limiting per endpoint /api/pi/*
  if (pathname.startsWith('/api/pi/')) {
    const { allowed, remaining, resetAt } = await checkWorkerRateLimit(request, env);
    const rateLimitHeaders = {
      'X-RateLimit-Limit': RATE_LIMIT_MAX_REQUESTS.toString(),
      'X-RateLimit-Remaining': remaining.toString(),
      'X-RateLimit-Reset': Math.ceil(resetAt / 1000).toString(),
    };
    
    if (!allowed) {
      console.warn(`[RATE_LIMIT] Worker /api/pi/* blocked for IP ${request.headers.get('CF-Connecting-IP') || 'unknown'}`);
      return jsonResponse(
        { error: 'Rate limit superato: troppe richieste. Riprovare tra 60 secondi.', retryAfter: Math.ceil((resetAt - Date.now()) / 1000) },
        429,
        rateLimitHeaders,
        piCors.headers
      );
    }
    // Aggiungi header rate limit a tutte le risposte
    Object.entries(rateLimitHeaders).forEach(([k, v]) => {
      piCors.headers[k] = v;
    });
  }

  // Validazione richieste Pi endpoints (solo mutanti)
  if (pathname.startsWith('/api/pi/') && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const contentType = request.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return jsonResponse({ error: 'Content-Type application/json obbligatorio' }, 400, {}, piCors.headers);
    }
  }

  // Verifica dominio Pi Network (/.well-known/validation-key.txt & /validation-key.txt)
  if (
    method === 'GET' &&
    (pathname === '/validation-key.txt' || pathname === '/.well-known/validation-key.txt')
  ) {
    return new Response(env.PI_VALIDATION_KEY || '', {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        ...PUBLIC_CORS_HEADERS,
        ...NO_CACHE_HEADERS,
      },
    });
  }

  // 1. GET /api/health
  if (method === 'GET' && pathname === '/api/health') {
    const apiKey = getConfiguredPiApiKey(env);
    const a2uReadiness = getA2uSigningReadiness(env);
    return jsonResponse(
      {
        status: 'ok',
        runtime: 'cloudflare-worker',
        validationKeyAvailable: true,
        piApiConfigured: Boolean(apiKey),
        piMode: apiKey ? 'live_pi_api' : 'structured_fallback',
        sandbox: isSandboxMode(env),
        firebaseCustomAuthConfigured: hasFirebaseServiceAccount(env),
        idempotencyScope: resolveIdempotencyScope(env),
        a2uHorizonSigningConfigured: a2uReadiness.ready,
        tursoConfigured: Boolean(getTursoConfig(env)),
        upstashConfigured: Boolean(getUpstashConfig(env)),
        cloudinaryConfigured: Boolean(getCloudinaryConfig(env)),
      },
      200,
      NO_CACHE_HEADERS
    );
  }

  // GET /api/webcams/nearby — proxy server-side per Windy Webcams API v3
  if (method === 'GET' && pathname === '/api/webcams/nearby') {
    const latParam = url.searchParams.get('lat');
    const lngParam = url.searchParams.get('lng');
    const radiusParam = url.searchParams.get('radius');
    const lat = latParam === null ? Number.NaN : Number(latParam);
    const lng = lngParam === null ? Number.NaN : Number(lngParam);
    const radiusRaw = radiusParam === null ? Number.NaN : Number(radiusParam);
    const radius = Number.isFinite(radiusRaw) ? Math.min(250, Math.max(1, radiusRaw)) : 50;

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return jsonResponse(
        {
          configured: false,
          source: 'windy',
          webcams: [],
          message: 'Coordinate non valide per la ricerca webcam.',
        },
        400,
        NO_CACHE_HEADERS
      );
    }

    const apiKey =
      typeof env.WINDY_WEBCAMS_API_KEY === 'string'
        ? env.WINDY_WEBCAMS_API_KEY.trim()
        : '';

    if (!apiKey) {
      return jsonResponse(
        {
          configured: false,
          source: 'windy',
          webcams: [],
          message:
            'WINDY_WEBCAMS_API_KEY non configurata. Imposta il secret sul Worker per abilitare le webcam live.',
        },
        200,
        NO_CACHE_HEADERS
      );
    }

    const upstreamUrl = new URL('https://api.windy.com/webcams/api/v3/webcams');
    upstreamUrl.searchParams.set('nearby', `${lat},${lng},${radius}`);
    upstreamUrl.searchParams.set('limit', '50');
    upstreamUrl.searchParams.set('include', 'images,location,player,urls');
    upstreamUrl.searchParams.set('lang', 'it');

    try {
      const upstream = await safeFetch(upstreamUrl.toString(), {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'x-windy-api-key': apiKey,
        },
        redirect: 'error',
      });

      if (!upstream.ok) {
        const status = upstream.status;
        const authFailure = status === 401 || status === 403;
        return jsonResponse(
          {
            configured: !authFailure,
            source: 'windy',
            webcams: [],
            message: authFailure
              ? `Chiave Windy non valida o non autorizzata (HTTP ${status}).`
              : `Servizio webcam Windy temporaneamente non disponibile (HTTP ${status}).`,
          },
          200,
          NO_CACHE_HEADERS
        );
      }

      const payload: any = await upstream.json();
      const rawWebcams = Array.isArray(payload?.webcams) ? payload.webcams : [];
      const webcams = rawWebcams
        .filter((w: any) => w && w.status === 'active')
        .map((w: any) => {
          const location = w.location || {};
          const currentImage = w.images?.current || {};
          const webcamLat = Number(location.latitude);
          const webcamLng = Number(location.longitude);
          return {
            id: String(w.webcamId ?? ''),
            title: String(w.title ?? 'Webcam'),
            status: String(w.status ?? 'active'),
            lat: webcamLat,
            lng: webcamLng,
            city: String(location.city ?? ''),
            region: String(location.region ?? ''),
            country: String(location.country ?? ''),
            previewImageUrl: String(
              currentImage.preview || currentImage.thumbnail || ''
            ),
            playerUrl: w.player?.live ? String(w.player.live) : null,
            windyPageUrl: w.urls?.detail
              ? String(w.urls.detail)
              : `https://www.windy.com/webcams/${w.webcamId}`,
            lastUpdatedIso: w.lastUpdatedOn ? String(w.lastUpdatedOn) : null,
          };
        })
        .filter(
          (w: any) =>
            w.id &&
            w.previewImageUrl &&
            Number.isFinite(w.lat) &&
            Number.isFinite(w.lng) &&
            w.lat >= -90 &&
            w.lat <= 90 &&
            w.lng >= -180 &&
            w.lng <= 180
        );

      return jsonResponse(
        {
          configured: true,
          source: 'windy',
          webcams,
          message:
            webcams.length > 0
              ? `${webcams.length} webcam live trovate entro ${radius} km.`
              : `Nessuna webcam live attiva entro ${radius} km.`,
        },
        200,
        { 'Cache-Control': 'public, max-age=300' }
      );
    } catch (err: any) {
      return jsonResponse(
        {
          configured: true,
          source: 'windy',
          webcams: [],
          message:
            err?.message ||
            'Errore di rete nel recupero delle webcam Windy.',
        },
        200,
        NO_CACHE_HEADERS
      );
    }
  }

  // Bridge Pi Network -> Firebase Auth Custom Token (POST /api/auth/firebase-token)
  if (method === 'POST' && pathname === '/api/auth/firebase-token') {
    const body = await parseJsonBody(request);
    if (!body) {
      return jsonResponse({ success: false, error: 'Body JSON non valido' }, 400, {}, piCors.headers);
    }
    const accessToken = extractBearerToken(request, body);
    if (!accessToken) {
      return jsonResponse(
        { success: false, error: 'accessToken Pi Pioneer obbligatorio.' },
        401,
        {},
        piCors.headers
      );
    }

    const serviceAccount = resolveFirebaseServiceAccount(env);
    if (!serviceAccount) {
      return jsonResponse(
        {
          success: false,
          configured: false,
          error:
            'FIREBASE_SERVICE_ACCOUNT non configurata sul server: impossibile emettere Firebase Custom Token.',
        },
        503,
        {},
        piCors.headers
      );
    }

    try {
      const meRes = await safeFetch(`${PI_API_BASE}/me`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${accessToken}` },
        redirect: 'error',
      });
      if (!meRes.ok) {
        return jsonResponse(
          { success: false, error: 'Token Pi Pioneer non valido o scaduto (/v2/me).' },
          401,
          {},
          piCors.headers
        );
      }
      const meData: any = await meRes.json().catch(() => ({}));
      if (!meData?.uid) {
        return jsonResponse(
          { success: false, error: 'Risposta /v2/me priva di uid valido.' },
          401,
          {},
          piCors.headers
        );
      }

      const firebaseUid = normalizePiFirebaseUid(meData.uid);
      const customToken = await mintFirebaseCustomToken(serviceAccount, firebaseUid, {
        piUid: String(meData.uid),
        piUsername: String(meData.username || '@pioneer'),
        provider: 'pi_network',
      });

      return jsonResponse(
        {
          success: true,
          customToken,
          firebaseUid,
          piUid: meData.uid,
          username: meData.username || '@pioneer',
        },
        200,
        NO_CACHE_HEADERS,
        piCors.headers
      );
    } catch (err: any) {
      return jsonResponse(
        { success: false, error: err?.message || 'Errore verifica sessione Pi/Firebase' },
        502,
        {},
        piCors.headers
      );
    }
  }

  // 2. GET /api/weather/rainviewer
  if (method === 'GET' && pathname === '/api/weather/rainviewer') {
    const cache = getDefaultCache();
    const cacheKey = new Request(RAINVIEWER_MAPS_URL, { method: 'GET' });

    if (cache) {
      const cached = await cache.match(cacheKey);
      if (cached) {
        const clonedHeaders = new Headers(cached.headers);
        Object.entries(PUBLIC_CORS_HEADERS).forEach(([k, v]) => clonedHeaders.set(k, v));
        return new Response(cached.body, {
          status: cached.status,
          headers: clonedHeaders,
        });
      }
    }

    try {
      const upstream = await safeFetch(RAINVIEWER_MAPS_URL, { redirect: 'error' });
      if (!upstream.ok) {
        return jsonResponse({ error: `RainViewer HTTP ${upstream.status}` }, upstream.status);
      }
      const data = await upstream.json();
      const response = jsonResponse(data, 200, {
        'Cache-Control': 'public, max-age=120',
      });
      if (cache) {
        const putPromise = cache.put(cacheKey, response.clone());
        if (ctx?.waitUntil) {
          ctx.waitUntil(putPromise);
        } else {
          await putPromise;
        }
      }
      return response;
    } catch (err: any) {
      return jsonResponse({ error: err?.message || 'Errore proxy RainViewer' }, 502);
    }
  }

  // 3. GET /api/weather/rainviewer/tile
  if (method === 'GET' && pathname === '/api/weather/rainviewer/tile') {
    const rawUrl = url.searchParams.get('url') || '';
    const rawPath = url.searchParams.get('path') || '';
    let targetUrl = rawUrl;
    if (!targetUrl && rawPath) {
      const cleanPath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
      targetUrl = `https://tilecache.rainviewer.com${cleanPath}`;
    }

    if (!targetUrl || !isAllowedRainViewerUrl(targetUrl)) {
      return jsonResponse({ error: 'URL tile RainViewer non valido' }, 400);
    }

    try {
      const upstream = await safeFetch(targetUrl, { redirect: 'error' });
      if (!upstream.ok) {
        return new Response(null, { status: upstream.status, headers: PUBLIC_CORS_HEADERS });
      }
      const contentType = upstream.headers.get('content-type') || 'image/png';
      const buffer = await upstream.arrayBuffer();
      return new Response(buffer, {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Cache-Control': 'public, max-age=300',
          ...PUBLIC_CORS_HEADERS,
        },
      });
    } catch {
      return new Response(null, { status: 502, headers: PUBLIC_CORS_HEADERS });
    }
  }

  // Webcam live Windy (proxy server-side)
  if (method === 'GET' && (pathname === '/api/webcams' || pathname === '/api/webcams/nearby')) {
    const lat = Number(url.searchParams.get('lat'));
    const lng = Number(url.searchParams.get('lng'));
    const radiusKm = url.searchParams.get('radius') !== null
      ? Number(url.searchParams.get('radius'))
      : 50;
    const result = await fetchWindyWebcams(
      { WINDY_WEBCAMS_API_KEY: env.WINDY_WEBCAMS_API_KEY },
      {
        lat,
        lng,
        radiusKm,
        lang: url.searchParams.get('lang') || 'en',
      },
      safeFetch
    );
    const headers: Record<string, string> = result.cacheSeconds > 0
      ? { 'Cache-Control': `public, max-age=${result.cacheSeconds}` }
      : NO_CACHE_HEADERS;
    return jsonResponse(result.body, result.status, headers);
  }

  // Satelliti OMM (CelesTrak GP JSON)
  if (method === 'GET' && pathname === '/api/satellites/omm') {
    const result = await fetchOmmSatellites(
      url.searchParams.get('group') || 'stations',
      url.searchParams.get('limit') !== null ? Number(url.searchParams.get('limit')) : 100,
      safeFetch,
      url.searchParams.get('norad') || undefined
    );
    const headers: Record<string, string> = result.cacheSeconds > 0
      ? { 'Cache-Control': `public, max-age=${result.cacheSeconds}` }
      : NO_CACHE_HEADERS;
    return jsonResponse(result.body, result.status, headers);
  }

  // Overpass OSM (solo query read-only)
  if (method === 'POST' && pathname === '/api/osm/overpass') {
    const body = await parseJsonBody(request);
    if (!body) {
      return jsonResponse({ success: false, error: 'Body JSON non valido' }, 400, NO_CACHE_HEADERS);
    }
    const query = typeof body.query === 'string'
      ? body.query
      : typeof body.data === 'string'
        ? body.data
        : '';
    const result = await proxyOverpassQuery(query, safeFetch);
    const headers: Record<string, string> = result.cacheSeconds > 0
      ? { 'Cache-Control': `public, max-age=${result.cacheSeconds}` }
      : NO_CACHE_HEADERS;
    return jsonResponse(result.body, result.status, headers);
  }

  // AI assist (Gemini -> Groq -> Workers AI -> fallback locale)
  if (method === 'POST' && pathname === '/api/ai/assist') {
    const body = await parseJsonBody(request);
    if (!body) {
      return jsonResponse({ success: false, error: 'Body JSON non valido' }, 400, NO_CACHE_HEADERS);
    }
    const result = await runGeminiAssist(
      {
        GEMINI_API_KEY: env.GEMINI_API_KEY,
        GROQ_API_KEY: env.GROQ_API_KEY,
        GROQ_MODEL: env.GROQ_MODEL,
        GEMINI_MODEL: env.GEMINI_MODEL,
        AI: (env as any).AI,
        CF_AI_MODEL: (env as any).CF_AI_MODEL,
      },
      {
        prompt: body.prompt,
        system: body.system,
        imageBase64: body.imageBase64,
        mimeType: body.mimeType,
        targetSection: body.targetSection,
        temperature: body.temperature,
      },
      safeFetch
    );
    return jsonResponse(result.body, result.status, NO_CACHE_HEADERS);
  }

  // Stretta di Mano — proposta e conferma
  if (method === 'POST' && pathname === '/api/handshakes/propose') {
    const body = await parseJsonBody(request);
    if (!body) {
      return jsonResponse({ success: false, error: 'Body JSON non valido' }, 400, NO_CACHE_HEADERS);
    }
    const authUserId = resolveUserIdFromHeaders(request.headers);
    const fromUserId = authUserId || String(body.fromUserId || '').trim();
    if (!fromUserId) {
      return jsonResponse({ success: false, error: 'Autenticazione richiesta.' }, 401, NO_CACHE_HEADERS);
    }
    const result = await createHandshake(
      {
        UPSTASH_REDIS_REST_URL: env.UPSTASH_REDIS_REST_URL,
        UPSTASH_REDIS_REST_TOKEN: env.UPSTASH_REDIS_REST_TOKEN,
      },
      {
        listingId: body.listingId,
        fromUserId,
        toUserId: body.toUserId,
        message: body.message,
      },
      safeFetch
    );
    if (result.error) {
      return jsonResponse({ success: false, error: result.error }, result.status, NO_CACHE_HEADERS);
    }
    return jsonResponse(
      { success: true, duplicate: Boolean(result.duplicate), handshake: result.record },
      result.status,
      NO_CACHE_HEADERS
    );
  }

  if (method === 'POST' && pathname === '/api/handshakes/confirm') {
    const body = await parseJsonBody(request);
    if (!body) {
      return jsonResponse({ success: false, error: 'Body JSON non valido' }, 400, NO_CACHE_HEADERS);
    }
    const authUserId = resolveUserIdFromHeaders(request.headers);
    const userId = authUserId || String(body.userId || '').trim();
    if (!userId) {
      return jsonResponse({ success: false, error: 'Autenticazione richiesta.' }, 401, NO_CACHE_HEADERS);
    }
    const result = await confirmHandshake(
      {
        UPSTASH_REDIS_REST_URL: env.UPSTASH_REDIS_REST_URL,
        UPSTASH_REDIS_REST_TOKEN: env.UPSTASH_REDIS_REST_TOKEN,
      },
      { handshakeId: body.handshakeId, userId },
      safeFetch
    );
    if (result.error) {
      return jsonResponse({ success: false, error: result.error }, result.status, NO_CACHE_HEADERS);
    }
    return jsonResponse({ success: true, handshake: result.record }, result.status, NO_CACHE_HEADERS);
  }

  // 4. GET /api/pi/config
  if (method === 'GET' && pathname === '/api/pi/config') {
    const apiKey = getConfiguredPiApiKey(env);
    const a2uReadiness = getA2uSigningReadiness(env);
    return jsonResponse(
      {
        sandbox: isSandboxMode(env),
        network: resolvePiNetwork(env) ?? 'unconfigured',
        horizonUrl: resolvePiHorizonUrl(env),
        requireVerifiedWallet: String(env?.PI_REQUIRE_VERIFIED_WALLET || '').toLowerCase() === 'true',
        serverConfigured: Boolean(apiKey),
        mode: apiKey ? 'live_pi_api' : 'structured_fallback',
        firebaseCustomAuthConfigured: hasFirebaseServiceAccount(env),
        idempotencyScope: resolveIdempotencyScope(env),
        a2uHorizonSigningConfigured: a2uReadiness.ready && Boolean(hooks?.horizonSigner),
      },
      200,
      NO_CACHE_HEADERS,
      piCors.headers
    );
  }

  // 4b. POST /api/pi/orders — ordine firmato lato server (importo congelato)
  if (method === 'POST' && pathname === '/api/pi/orders') {
    const body = await parseJsonBody(request);
    if (!body) {
      return jsonResponse({ success: false, error: 'Body JSON non valido' }, 400, {}, piCors.headers);
    }
    const apiKey = getConfiguredPiApiKey(env);
    if (!apiKey) {
      return jsonResponse(
        {
          success: false,
          mode: 'unconfigured',
          error: 'PI_API_KEY non configurata: impossibile creare ordini di pagamento reali.',
        },
        503,
        {},
        piCors.headers
      );
    }
    const caller = await verifyPiCaller(request, body);
    if (!caller.ok || !caller.uid) {
      return jsonResponse(
        { success: false, error: caller.error || 'Identità Pi non verificata' },
        caller.status || 401,
        {},
        piCors.headers
      );
    }
    const amountPi = Number(body.amountPi);
    if (!Number.isFinite(amountPi) || amountPi <= 0 || amountPi > 1000) {
      return jsonResponse(
        { success: false, error: 'Importo ordine non valido (0 < amountPi <= 1000).' },
        400,
        {},
        piCors.headers
      );
    }
    const metadata =
      body.metadata && typeof body.metadata === 'object' && !Array.isArray(body.metadata)
        ? (body.metadata as Record<string, unknown>)
        : {};
    const { orderId, payload } = await createPiOrderToken(apiKey, caller.uid, amountPi, metadata);
    console.info(`[AUDIT] Worker /api/pi/orders created`, { uid: caller.uid, amountPi });
    return jsonResponse(
      {
        success: true,
        order: {
          orderId,
          userId: caller.uid,
          amountPi,
          metadata,
          expiresAt: payload.exp,
        },
        duplicate: false,
      },
      201,
      {},
      piCors.headers
    );
  }

  // 5. POST /api/pi/approve
  if (method === 'POST' && pathname === '/api/pi/approve') {
    const body = await parseJsonBody(request);
    if (!body) {
      return jsonResponse({ approved: false, error: 'Body JSON non valido' }, 400, {}, piCors.headers);
    }
    const rawPaymentId = body.paymentId;
    if (!isValidPiIdentifier(rawPaymentId)) {
      return jsonResponse(
        { approved: false, error: 'paymentId mancante o non valido' },
        400,
        {},
        piCors.headers
      );
    }
    const paymentId = rawPaymentId.trim();

    // Audit log
    console.info(`[AUDIT] Worker /api/pi/approve requested`, { paymentId, ip: request.headers.get('CF-Connecting-IP') });

    if (await hasIdempotencyLock(`complete_pay:${paymentId}`, env)) {
      console.warn(`[AUDIT] Worker /api/pi/approve duplicate blocked`, { paymentId });
      return jsonResponse(
        {
          approved: false,
          duplicate: true,
          paymentId,
          error: 'Pagamento già completato: approvazione duplicata bloccata.',
        },
        409,
        {},
        piCors.headers
      );
    }

    const apiKey = getConfiguredPiApiKey(env);
    if (!apiKey) {
      console.error(`[AUDIT] Worker /api/pi/approve FAIL-CLOSED: PI_API_KEY not configured`);
      return jsonResponse(
        {
          approved: false,
          paymentId,
          mode: 'unconfigured',
          error: 'PI_API_KEY non configurata: approvazione server-side non disponibile. Configurare PI_API_KEY per operazioni reali.',
        },
        503,
        {},
        piCors.headers
      );
    }

    // SEC_12 — identità del chiamante verificata su Pi e pagamento confrontato con l'ordine firmato.
    const caller = await verifyPiCaller(request, body);
    if (!caller.ok || !caller.uid) {
      return jsonResponse(
        { approved: false, paymentId, error: caller.error || 'Identità Pi non verificata' },
        caller.status || 401,
        {},
        piCors.headers
      );
    }

    const snapshot = await fetchPiPayment(paymentId, apiKey);
    if (!snapshot.ok || !snapshot.payment) {
      return jsonResponse(
        { approved: false, paymentId, error: snapshot.error || 'Pagamento non trovato su Pi Network' },
        snapshot.status || 404,
        {},
        piCors.headers
      );
    }

    const integrity = await verifyPaymentIntegrity(snapshot.payment, apiKey, caller.uid);
    if (!integrity.ok) {
      console.warn(`[AUDIT] Worker /api/pi/approve blocked`, { paymentId, code: integrity.code });
      return jsonResponse(
        { approved: false, paymentId, code: integrity.code, error: integrity.error },
        integrity.status || 409,
        {},
        piCors.headers
      );
    }

    try {
      const upstream = await safeFetch(
        `${PI_API_BASE}/payments/${encodeURIComponent(paymentId)}/approve`,
        {
          method: 'POST',
          headers: {
            Authorization: `Key ${apiKey}`,
            'Content-Type': 'application/json',
          },
          redirect: 'error',
        }
      );
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        console.error(`[AUDIT] Worker /api/pi/approve upstream error`, { paymentId, status: upstream.status, data });
        return jsonResponse(
          {
            approved: false,
            paymentId,
            mode: 'live_pi_api',
            error: (data as any)?.message || `Pi API HTTP ${upstream.status}`,
            details: data,
          },
          upstream.status,
          {},
          piCors.headers
        );
      }
      if ((data as any)?.status?.cancelled || (data as any)?.status?.user_cancelled) {
        console.warn(`[AUDIT] Worker /api/pi/approve payment cancelled on Pi`, { paymentId });
        return jsonResponse(
          {
            approved: false,
            paymentId,
            mode: 'live_pi_api',
            error: 'Pagamento annullato su Pi Network.',
          },
          409,
          {},
          piCors.headers
        );
      }
      console.info(`[AUDIT] Worker /api/pi/approve SUCCESS`, { paymentId, data });

      // Registra in pi_payments (server-only)
      const paymentAmount = Number(data?.payment?.amount ?? data?.amount ?? 0);
      const paymentUid = data?.payment?.uid ?? data?.uid ?? '';
      const paymentWalletAddress = data?.payment?.to_address ?? data?.to_address ?? '';
      const paymentMetadata = data?.payment?.metadata ?? data?.metadata ?? {};

      await recordPiPayment({
        paymentId,
        amountPi: paymentAmount,
        status: 'approved',
        uid: paymentUid,
        walletAddress: paymentWalletAddress,
        metadata: paymentMetadata,
      }, env);

      return jsonResponse(
        {
          approved: true,
          paymentId,
          mode: 'live_pi_api',
          payment: data,
          timestamp: new Date().toISOString(),
        },
        200,
        {},
        piCors.headers
      );
    } catch (err: any) {
      console.error(`[AUDIT] Worker /api/pi/approve exception`, { paymentId, error: err?.message });
      return jsonResponse(
        {
          approved: false,
          paymentId,
          mode: 'live_pi_api',
          error: err?.message || 'Errore connessione server Pi Network',
        },
        502,
        {},
        piCors.headers
      );
    }
  }

  // 6. POST /api/pi/complete
  if (method === 'POST' && pathname === '/api/pi/complete') {
    const body = await parseJsonBody(request);
    if (!body) {
      return jsonResponse({ completed: false, error: 'Body JSON non valido' }, 400, {}, piCors.headers);
    }
    const rawPaymentId = body.paymentId;
    const rawTxid = body.txid;
    if (!isValidPiIdentifier(rawPaymentId) || !isValidPiIdentifier(rawTxid)) {
      return jsonResponse(
        { completed: false, error: 'paymentId e txid obbligatori e validi' },
        400,
        {},
        piCors.headers
      );
    }
    const paymentId = rawPaymentId.trim();
    const txid = rawTxid.trim();

    // Audit log
    console.info(`[AUDIT] Worker /api/pi/complete requested`, { paymentId, txid, ip: request.headers.get('CF-Connecting-IP') });

    const payLockKey = `complete_pay:${paymentId}`;
    const txLockKey = `complete_txid:${txid}`;

    const payClaim = await acquireIdempotencyLock(payLockKey, txid, env);
    if (!payClaim.acquired) {
      console.warn(`[AUDIT] Worker /api/pi/complete duplicate payment blocked`, { paymentId, txid });
      return jsonResponse(
        {
          completed: false,
          duplicate: true,
          paymentId,
          txid,
          idempotencyScope: payClaim.scope,
          error: 'Pagamento già completato o in elaborazione: operazione duplicata bloccata.',
        },
        409,
        {},
        piCors.headers
      );
    }

    const txClaim = await acquireIdempotencyLock(txLockKey, paymentId, env);
    if (!txClaim.acquired) {
      await releaseIdempotencyLock(payLockKey, env);
      console.warn(`[AUDIT] Worker /api/pi/complete duplicate txid blocked`, { paymentId, txid });
      return jsonResponse(
        {
          completed: false,
          duplicate: true,
          paymentId,
          txid,
          idempotencyScope: txClaim.scope,
          error: 'txid già utilizzato: operazione duplicata bloccata.',
        },
        409,
        {},
        piCors.headers
      );
    }

    const apiKey = getConfiguredPiApiKey(env);
    if (!apiKey) {
      await releaseIdempotencyLock(payLockKey, env);
      await releaseIdempotencyLock(txLockKey, env);
      console.error(`[AUDIT] Worker /api/pi/complete FAIL-CLOSED: PI_API_KEY not configured`);
      return jsonResponse(
        {
          completed: false,
          paymentId,
          txid,
          mode: 'unconfigured',
          error: 'PI_API_KEY non configurata: completamento server-side non disponibile. Configurare PI_API_KEY per operazioni reali.',
        },
        503,
        {},
        piCors.headers
      );
    }

    // SEC_12 — identità del chiamante, ordine firmato, importo e txid verificati su Pi.
    const caller = await verifyPiCaller(request, body);
    if (!caller.ok || !caller.uid) {
      await releaseIdempotencyLock(payLockKey, env);
      await releaseIdempotencyLock(txLockKey, env);
      return jsonResponse(
        { completed: false, paymentId, txid, error: caller.error || 'Identità Pi non verificata' },
        caller.status || 401,
        {},
        piCors.headers
      );
    }

    const snapshot = await fetchPiPayment(paymentId, apiKey);
    if (!snapshot.ok || !snapshot.payment) {
      await releaseIdempotencyLock(payLockKey, env);
      await releaseIdempotencyLock(txLockKey, env);
      return jsonResponse(
        { completed: false, paymentId, txid, error: snapshot.error || 'Pagamento non trovato su Pi Network' },
        snapshot.status || 404,
        {},
        piCors.headers
      );
    }

    const integrity = await verifyPaymentIntegrity(snapshot.payment, apiKey, caller.uid, txid);
    if (!integrity.ok) {
      await releaseIdempotencyLock(payLockKey, env);
      await releaseIdempotencyLock(txLockKey, env);
      console.warn(`[AUDIT] Worker /api/pi/complete blocked`, { paymentId, txid, code: integrity.code });
      return jsonResponse(
        { completed: false, paymentId, txid, code: integrity.code, error: integrity.error },
        integrity.status || 409,
        {},
        piCors.headers
      );
    }

    try {
      const upstream = await safeFetch(
        `${PI_API_BASE}/payments/${encodeURIComponent(paymentId)}/complete`,
        {
          method: 'POST',
          headers: {
            Authorization: `Key ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ txid }),
          redirect: 'error',
        }
      );
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        await releaseIdempotencyLock(payLockKey, env);
        await releaseIdempotencyLock(txLockKey, env);
        console.error(`[AUDIT] Worker /api/pi/complete upstream error`, { paymentId, txid, status: upstream.status, data });
        return jsonResponse(
          {
            completed: false,
            paymentId,
            txid,
            mode: 'live_pi_api',
            error: (data as any)?.message || `Pi API HTTP ${upstream.status}`,
            details: data,
          },
          upstream.status,
          {},
          piCors.headers
        );
      }
      if ((data as any)?.status?.cancelled || (data as any)?.status?.user_cancelled) {
        await releaseIdempotencyLock(payLockKey, env);
        await releaseIdempotencyLock(txLockKey, env);
        console.warn(`[AUDIT] Worker /api/pi/complete payment cancelled on Pi`, { paymentId, txid });
        return jsonResponse(
          {
            completed: false,
            paymentId,
            txid,
            mode: 'live_pi_api',
            error: 'Pagamento annullato su Pi Network.',
          },
          409,
          {},
          piCors.headers
        );
      }
      console.info(`[AUDIT] Worker /api/pi/complete SUCCESS`, { paymentId, txid, data });

      // Registra in pi_payments (server-only) - status completed con txid
      await recordPiPayment({
        paymentId,
        txid,
        amountPi: Number(data?.payment?.amount ?? data?.amount ?? 0),
        status: 'completed',
        uid: data?.payment?.uid ?? data?.uid ?? '',
        walletAddress: data?.payment?.to_address ?? data?.to_address ?? '',
        metadata: { ...(data?.payment?.metadata ?? data?.metadata ?? {}), completedAt: new Date().toISOString() },
      }, env);

      return jsonResponse(
        {
          completed: true,
          paymentId,
          txid,
          mode: 'live_pi_api',
          idempotencyScope: payClaim.scope,
          payment: data,
          timestamp: new Date().toISOString(),
        },
        200,
        {},
        piCors.headers
      );
    } catch (err: any) {
      await releaseIdempotencyLock(payLockKey, env);
      await releaseIdempotencyLock(txLockKey, env);
      console.error(`[AUDIT] Worker /api/pi/complete exception`, { paymentId, txid, error: err?.message });
      return jsonResponse(
        {
          completed: false,
          paymentId,
          txid,
          mode: 'live_pi_api',
          error: err?.message || 'Errore completamento pagamento Pi Network',
        },
        502,
        {},
        piCors.headers
      );
    }
  }

  // 7. POST /api/pi/withdraw
  if (method === 'POST' && pathname === '/api/pi/withdraw') {
    const body = await parseJsonBody(request);
    if (!body) {
      return jsonResponse({ success: false, error: 'Body JSON non valido' }, 400, {}, piCors.headers);
    }
    const { requestedPi, walletAddress, pioneerUsername, uid } = body;
    const amountNum = Number(requestedPi);
    const networkFeePi = 0.01;
    if (!Number.isFinite(amountNum) || amountNum <= networkFeePi || amountNum > 100) {
      return jsonResponse(
        {
          success: false,
          error: `Importo non valido: deve superare la fee di rete di ${networkFeePi} π e non eccedere 100.00 π.`,
        },
        400,
        {},
        piCors.headers
      );
    }
    if (
      !walletAddress ||
      typeof walletAddress !== 'string' ||
      walletAddress.trim().length < 6 ||
      walletAddress.trim().length > 128
    ) {
      return jsonResponse(
        {
          success: false,
          error: 'Indirizzo Pi Wallet o Username Pioneer non valido (minimo 6 caratteri).',
        },
        400,
        {},
        piCors.headers
      );
    }
    const destinationAddress = walletAddress.trim();
    const looksLikeAddress = destinationAddress.startsWith('G') && destinationAddress.length >= 40;
    if (looksLikeAddress && !isValidPiWalletAddress(destinationAddress)) {
      return jsonResponse(
        { success: false, error: 'Indirizzo wallet Pi non valido (checksum StrKey errato).' },
        400,
        {},
        piCors.headers
      );
    }
    const walletVerified = body.walletVerified === true;
    if (
      String(env?.PI_REQUIRE_VERIFIED_WALLET || '').toLowerCase() === 'true' &&
      !walletVerified
    ) {
      return jsonResponse(
        {
          success: false,
          code: 'WALLET_NOT_VERIFIED',
          error: 'Wallet non verificato: accedi dal Pi Browser per autorizzare l\'indirizzo di accredito.',
        },
        403,
        {},
        piCors.headers
      );
    }
    if (!walletVerified) {
      console.warn('[AUDIT] Worker /api/pi/withdraw con wallet non verificato (indirizzo manuale)', {
        uid: typeof uid === 'string' ? uid : '',
      });
    }

    const rawIdempotencyKey =
      request.headers.get('Idempotency-Key') ||
      (typeof body.idempotencyKey === 'string' ? body.idempotencyKey : '');
    const idempotencyKey = rawIdempotencyKey.trim();

    const feeDeducted = 0.01;
    const netPiSent = Number((amountNum - feeDeducted).toFixed(4));
    const apiKey = getConfiguredPiApiKey(env);

    if (apiKey) {
      if (!isValidPiIdentifier(uid)) {
        return jsonResponse(
          {
            success: false,
            mode: 'live_pi_api',
            error: 'uid e accessToken Pi Pioneer obbligatori quando PI_API_KEY è configurata.',
          },
          401,
          {},
          piCors.headers
        );
      }
      const accessToken = extractBearerToken(request, body);
      if (!accessToken) {
        return jsonResponse(
          {
            success: false,
            mode: 'live_pi_api',
            error: 'accessToken Pi Pioneer obbligatorio per autorizzare prelievi A2U.',
          },
          401,
          {},
          piCors.headers
        );
      }

      try {
        const meRes = await safeFetch(`${PI_API_BASE}/me`, {
          method: 'GET',
          headers: { Authorization: `Bearer ${accessToken}` },
          redirect: 'error',
        });
        if (!meRes.ok) {
          return jsonResponse(
            {
              success: false,
              mode: 'live_pi_api',
              error: 'Sessione Pi Pioneer non valida o scaduta (/v2/me).',
            },
            401,
            {},
            piCors.headers
          );
        }
        const meData: any = await meRes.json().catch(() => ({}));
        if (!meData?.uid || meData.uid !== uid) {
          return jsonResponse(
            {
              success: false,
              mode: 'live_pi_api',
              error: 'Corrispondenza uid Pi Pioneer non valida.',
            },
            403,
            {},
            piCors.headers
          );
        }

        if (!idempotencyKey) {
          return jsonResponse(
            {
              success: false,
              mode: 'live_pi_api',
              error: 'Header Idempotency-Key obbligatorio per autorizzare prelievi A2U.',
            },
            400,
            {},
            piCors.headers
          );
        }

        const lockKey = `withdraw:${idempotencyKey}`;
        const claim = await acquireIdempotencyLock(lockKey, walletAddress.trim(), env);
        const acquiredScope = claim.scope;
        if (!claim.acquired) {
          return jsonResponse(
            {
              success: false,
              duplicate: true,
              idempotencyScope: claim.scope,
              error: 'Richiesta di prelievo duplicata (Idempotency-Key già processata).',
            },
            409,
            {},
            piCors.headers
          );
        }

        const releaseLock = async () => {
          await releaseIdempotencyLock(lockKey, env);
        };

        // Rete esplicita obbligatoria prima di qualsiasi movimento reale
        const declaredNetwork = resolvePiNetwork(env);
        if (!declaredNetwork) {
          await releaseLock();
          return jsonResponse(
            {
              success: false,
              mode: 'live_pi_api',
              code: 'PI_NETWORK_UNCONFIGURED',
              error:
                'Rete Pi non dichiarata: imposta PI_NETWORK ("testnet" o "mainnet") prima di eseguire prelievi reali.',
            },
            503,
            {},
            piCors.headers
          );
        }

        // Senza ledger Firestore il saldo non è verificabile: nessun accredito reale.
        if (!hasFirebaseServiceAccount(env)) {
          await releaseLock();
          return jsonResponse(
            {
              success: false,
              mode: 'live_pi_api',
              code: 'BALANCE_LEDGER_UNAVAILABLE',
              error:
                'Verifica saldo lato server non disponibile (Firebase Service Account assente): prelievo non eseguito.',
            },
            503,
            {},
            piCors.headers
          );
        }

        let debitedPoints = 0;
        if (hasFirebaseServiceAccount(env)) {
          const reserve = await reserveAndDebitWithdrawalPoints(
            {
              walletId: uid,
              requestedPi: amountNum,
              targetWalletAddress: walletAddress.trim(),
              pioneerUsername,
              txId: `wth_${idempotencyKey}`,
            },
            env
          );
          if (!reserve.ok) {
            await releaseLock();
            return jsonResponse(
              {
                success: false,
                mode: 'live_pi_api',
                error: reserve.reason || 'Saldo punti Firestore insufficiente per il prelievo.',
              },
              reserve.status || 400,
              {},
              piCors.headers
            );
          }
          debitedPoints = reserve.pointsDebited || 0;
        }

        // Prima di creare un nuovo pagamento, riallinea quelli rimasti pendenti (solo complete).
        try {
          await reconcilePendingA2uForUid({ apiKey, uid, env });
        } catch (err) {
          console.warn('[A2U] riconciliazione preventiva fallita', err);
        }

        const payoutStartedAt = Date.now();
        const payoutResult = await executeServerA2uPayout({
          apiKey,
          uid,
          walletAddress: walletAddress.trim(),
          netPiSent,
          requestedPi: amountNum,
          feeDeducted,
          pioneerUsername,
          sandbox: declaredNetwork === 'testnet',
          env,
          horizonSigner: hooks?.horizonSigner,
          onHorizonSubmitted: async ({ paymentId, txid, ledger }) => {
            await saveA2uRecord(
              {
                paymentId,
                uid,
                txid,
                requestedPi: amountNum,
                netPiSent,
                feeDeducted,
                destinationAddress: walletAddress.trim(),
                status: 'submitted',
                idempotencyKey,
                createdAt: payoutStartedAt,
                updatedAt: Date.now(),
                attempts: 1,
                lastError: null,
                stage: `horizon_submitted:${ledger ?? ''}`,
              },
              env
            );
          },
        });

        const payoutPaymentId =
          typeof payoutResult.body?.paymentId === 'string' ? payoutResult.body.paymentId : '';
        if (payoutPaymentId) {
          await persistA2uOutcome(
            {
              paymentId: payoutPaymentId,
              uid,
              requestedPi: amountNum,
              netPiSent,
              feeDeducted,
              destinationAddress: walletAddress.trim(),
              idempotencyKey,
              createdAt: payoutStartedAt,
            },
            payoutResult,
            env
          );
        }

        // Rimborso SOLO se non esiste una transazione on-chain.
        if (shouldRefundPoints(payoutResult)) {
          if (debitedPoints > 0) {
            await refundWithdrawalPoints(
              {
                walletId: uid,
                pointsToRefund: debitedPoints,
                refundTxId: `refund_wth_${idempotencyKey}`,
                reason: String(payoutResult.body?.error || 'Errore prelievo A2U'),
              },
              env
            );
          }
          await releaseLock();
        }

        // Registra prelievo A2U in pi_payments se completato on-chain
        if (payoutResult.body?.completed && typeof payoutResult.body?.txHash === 'string') {
          await recordPiPayment({
            paymentId: `a2u_${idempotencyKey}`,
            txid: payoutResult.body.txHash,
            amountPi: netPiSent,
            status: 'completed',
            uid,
            walletAddress: walletAddress.trim(),
            metadata: {
              type: 'a2u_withdrawal',
              requestedPi: amountNum,
              feeDeducted,
              pioneerUsername,
              idempotencyKey,
            },
          }, env);
        }

        return jsonResponse(
          {
            ...payoutResult.body,
            status: resolveA2uStatusFromPayout(payoutResult),
            idempotencyScope: acquiredScope,
          },
          payoutResult.status,
          {},
          piCors.headers
        );
      } catch (err: any) {
        if (idempotencyKey) {
          await releaseIdempotencyLock(`withdraw:${idempotencyKey}`, env);
        }
        return jsonResponse(
          {
            success: false,
            mode: 'live_pi_api',
            error: err?.message || 'Errore rete Pi Platform API durante prelievo A2U',
          },
          502,
          {},
          piCors.headers
        );
      }
    }

    if (!idempotencyKey) {
      return jsonResponse(
        {
          success: false,
          mode: 'unconfigured',
          error: 'Header Idempotency-Key obbligatorio. Configurare PI_API_KEY per prelievi reali.',
        },
        400,
        {},
        piCors.headers
      );
    }

    // In assenza di PI_API_KEY: rifiuta esplicitamente invece di simulare successo
    console.warn(`[AUDIT] Worker /api/pi/withdraw REJECTED: PI_API_KEY not configured`);
    return jsonResponse(
      {
        success: false,
        mode: 'unconfigured',
        error: 'PI_API_KEY non configurata: prelievi A2U reali non disponibili. Configurare PI_API_KEY, PI_WALLET_SEED e PI_WALLET_PUBLIC_KEY per operazioni reali.',
      },
      501,
      {},
      piCors.headers
    );
  }

  // 7b. POST /api/pi/a2u/reconcile — ritenta SOLO il complete di un prelievo già on-chain
  if (method === 'POST' && pathname === '/api/pi/a2u/reconcile') {
    const body = await parseJsonBody(request);
    if (!body) {
      return jsonResponse({ success: false, error: 'Body JSON non valido' }, 400, {}, piCors.headers);
    }
    const apiKey = getConfiguredPiApiKey(env);
    if (!apiKey) {
      return jsonResponse(
        {
          success: false,
          mode: 'unconfigured',
          error: 'PI_API_KEY non configurata: riconciliazione A2U non disponibile.',
        },
        503,
        {},
        piCors.headers
      );
    }
    const paymentId = typeof body.paymentId === 'string' ? body.paymentId.trim() : '';
    if (!isValidPiIdentifier(paymentId)) {
      return jsonResponse(
        { success: false, code: 'INVALID_PAYMENT_ID', error: 'paymentId non valido.' },
        400,
        {},
        piCors.headers
      );
    }
    const caller = await verifyPiCaller(request, body);
    if (!caller.ok || !caller.uid) {
      return jsonResponse(
        { success: false, error: caller.error || 'Identità Pi non verificata' },
        caller.status || 401,
        {},
        piCors.headers
      );
    }
    const result = await reconcileA2uWithdrawal({
      apiKey,
      paymentId,
      uid: caller.uid,
      env,
    });
    return jsonResponse(result.body, result.status, {}, piCors.headers);
  }

  // 8. POST /api/wallet/points (Sincronizzazione punti autenticata su Cloud Firestore)
  if (method === 'POST' && pathname === '/api/wallet/points') {
    const body = await parseJsonBody(request);
    if (!body) {
      return jsonResponse({ success: false, synced: false, error: 'Body JSON non valido' }, 400, {}, piCors.headers);
    }
    try {
      const firebaseIdToken =
        request.headers.get('X-Firebase-Token') ||
        (typeof body.firebaseIdToken === 'string' ? body.firebaseIdToken : '');
      const piAccessToken =
        extractBearerToken(request, body) ||
        (typeof body.piAccessToken === 'string' ? body.piAccessToken : '');

      const result = await executeServerWalletPointsSync({
        payload: {
          walletId: body.walletId,
          pointsDelta: Number(body.pointsDelta ?? 0),
          merchantPiDelta: Number(body.merchantPiDelta ?? 0),
          actionType: body.actionType,
          description: body.description,
          txId: body.txId,
          txHash: body.txHash,
          piEquivalent: body.piEquivalent,
          pioneerUsername: body.pioneerUsername,
          pioneerWalletAddress: body.pioneerWalletAddress,
          adStreamEnabled: body.adStreamEnabled,
          adCompletedStreakDelta: body.adCompletedStreakDelta,
          firebaseIdToken,
          piAccessToken,
        },
        env,
      });

      return jsonResponse(result.body, result.status, NO_CACHE_HEADERS, piCors.headers);
    } catch (err: any) {
      return jsonResponse(
        {
          success: false,
          synced: false,
          error: err?.message || 'Errore sincronizzazione punti wallet Firestore',
        },
        502,
        {},
        piCors.headers
      );
    }
  }

  // 9. GET / POST /api/testnet/query (parità edge senza FS locale)
  if ((method === 'GET' || method === 'POST') && pathname === '/api/testnet/query') {
    return jsonResponse({ success: true, data: [], runtime: 'cloudflare-worker' }, 200, NO_CACHE_HEADERS);
  }

  // 10. POST /api/testnet/publish (parità edge con server.ts, senza FS locale)
  if (method === 'POST' && pathname === '/api/testnet/publish') {
    const contentType = request.headers.get('content-type') || '';
    try {
      let input: Record<string, any> = {};
      if (contentType.includes('multipart/form-data')) {
        const formData = await request.formData();
        for (const [key, value] of formData.entries()) {
          input[key] = value instanceof File ? value.name : String(value);
        }
        if (formData.has('image')) {
          const file = formData.get('image');
          if (file instanceof File) {
            input.image_url = `/uploads/${file.name}`;
          }
        }
      } else {
        input = await request.json().catch(() => ({}));
      }

      const productName = String(input?.product_name || input?.title || input?.name || 'Nuovo Articolo').trim();
      const productId = `TXT-${Date.now().toString().slice(-6)}`;

      return jsonResponse(
        {
          status: 'success',
          success: true,
          product_id: productId,
          image_url: typeof input?.image_url === 'string' && input.image_url.trim() ? input.image_url.trim() : null,
          stored: {
            product_id: productId,
            product_name: productName,
            current_category: String(input?.current_category || input?.category || 'Varie'),
            is_18_plus: input?.is_18_plus === true || String(input?.is_18_plus).toLowerCase() === 'true',
            technical_specs: { anno: String(input?.specs_anno || input?.year || '2024') },
            location: {
              latitude: parseFloat(String(input?.user_lat ?? input?.lat ?? 0)) || 0,
              longitude: parseFloat(String(input?.user_lng ?? input?.lng ?? 0)) || 0,
            },
            image_url: typeof input?.image_url === 'string' && input.image_url.trim() ? input.image_url.trim() : null,
          },
        },
        200,
        NO_CACHE_HEADERS,
        piCors.headers
      );
    } catch (err: any) {
      const msg = err?.message || 'Errore publish testnet';
      return jsonResponse(
        { success: false, error: msg },
        /estensione|mime|dimensione|payload/i.test(msg) ? 400 : 500,
        {},
        piCors.headers
      );
    }
  }

  // 11. POST /api/osm/overpass (proxy con validazione query e cache)
  if (method === 'POST' && pathname === '/api/osm/overpass') {
    const cache = getDefaultCache();
    const cacheKey = new Request('https://osm.internal/overpass', { method: 'POST' });

    const body = await parseJsonBody(request);
    if (!body || typeof body.query !== 'string' || !body.query.trim()) {
      return jsonResponse({ success: false, error: 'query obbligatoria e non vuota' }, 400, {}, piCors.headers);
    }

    const query = body.query.trim();

    // Try cache
    if (cache) {
      try {
        const cached = await cache.match(cacheKey);
        if (cached) {
          return new Response(cached.body, {
            status: cached.status,
            headers: { ...PUBLIC_CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
          });
        }
      } catch {}
    }

    try {
      const upstream = await safeFetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
        redirect: 'error',
      });
      if (!upstream.ok) {
        return jsonResponse(
          { success: false, error: `Overpass HTTP ${upstream.status}` },
          upstream.status,
          {},
          piCors.headers
        );
      }
      const data = await upstream.json();
      const response = jsonResponse(
        { success: true, data },
        200,
        { 'Cache-Control': 'public, max-age=300' },
        piCors.headers
      );
      if (cache) {
        const putPromise = cache.put(cacheKey, response.clone());
        if (ctx?.waitUntil) {
          ctx.waitUntil(putPromise);
        } else {
          await putPromise;
        }
      }
      return response;
    } catch (err: any) {
      return jsonResponse(
        { success: false, error: err?.message || 'Errore proxy Overpass' },
        502,
        {},
        piCors.headers
      );
    }
  }

  // ==================== CHAT API (Worker) ====================
  // Crea o recupera chat P2P
  if (method === 'POST' && pathname === '/api/chats') {
    const body = await parseJsonBody(request);
    if (!body) return jsonResponse({ success: false, error: 'Body JSON non valido' }, 400, {}, piCors.headers);
    const { participant2Uid, listingId } = body || {};
    const piAccessToken = extractBearerToken(request, body);
    if (!piAccessToken) return jsonResponse({ success: false, error: 'Token Pi Pioneer obbligatorio' }, 401, {}, piCors.headers);
    if (!participant2Uid || !isValidPiIdentifier(participant2Uid)) return jsonResponse({ success: false, error: 'participant2Uid mancante o non valido' }, 400, {}, piCors.headers);

    const sa = resolveFirebaseServiceAccount(env);
    if (!sa) return jsonResponse({ success: false, error: 'FIREBASE_SERVICE_ACCOUNT non configurato' }, 503, {}, piCors.headers);

    try {
      const meRes = await safeFetch(`${PI_API_BASE}/me`, { method: 'GET', headers: { Authorization: `Bearer ${piAccessToken}` }, redirect: 'error' });
      if (!meRes.ok) return jsonResponse({ success: false, error: 'Token Pi non valido' }, 401, {}, piCors.headers);
      const meData: any = await meRes.json().catch(() => ({}));
      const callerUid = meData?.uid;
      if (!callerUid || callerUid === participant2Uid) return jsonResponse({ success: false, error: 'Utenti non validi' }, 400, {}, piCors.headers);

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      const chatId = [callerUid, participant2Uid].sort().join('_');
      const existingRes = await safeFetch(`${baseUrl}/chats/${encodeURIComponent(chatId)}`, {
        method: 'GET', headers: { Authorization: `Bearer ${accessToken}` }, redirect: 'error',
      });

      if (existingRes.ok) {
        const existing = await existingRes.json();
        return jsonResponse({ success: true, chatId, existing: true, chat: existing.fields }, 200, {}, piCors.headers);
      }

      const now = new Date().toISOString();
      const fieldsPayload = {
        id: { stringValue: chatId },
        participant1Uid: { stringValue: [callerUid, participant2Uid].sort()[0] },
        participant2Uid: { stringValue: [callerUid, participant2Uid].sort()[1] },
        createdAt: { timestampValue: now },
        lastMessageAt: { timestampValue: now },
        lastMessagePreview: { stringValue: 'Nuova chat' },
        unreadCount: { integerValue: '0' },
        ...(listingId ? { listingId: { stringValue: listingId } } : {}),
      };

      const createRes = await safeFetch(`${baseUrl}/chats?documentId=${encodeURIComponent(chatId)}`, {
        method: 'POST', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: fieldsPayload }), redirect: 'error',
      });

      if (!createRes.ok) return jsonResponse({ success: false, error: 'Errore creazione chat' }, 500, {}, piCors.headers);

      return jsonResponse({ success: true, chatId, existing: false }, 201, {}, piCors.headers);
    } catch (err: any) {
      return jsonResponse({ success: false, error: err?.message || 'Errore creazione chat' }, 502, {}, piCors.headers);
    }
  }

  // Lista chat utente
  if (method === 'GET' && pathname === '/api/chats') {
    const piAccessToken = extractBearerToken(request, await parseJsonBody(request));
    if (!piAccessToken) return jsonResponse({ success: false, error: 'Token Pi Pioneer obbligatorio' }, 401, {}, piCors.headers);

    const sa = resolveFirebaseServiceAccount(env);
    if (!sa) return jsonResponse({ success: false, error: 'FIREBASE_SERVICE_ACCOUNT non configurato' }, 503, {}, piCors.headers);

    try {
      const meRes = await safeFetch(`${PI_API_BASE}/me`, { method: 'GET', headers: { Authorization: `Bearer ${piAccessToken}` }, redirect: 'error' });
      if (!meRes.ok) return jsonResponse({ success: false, error: 'Token Pi non valido' }, 401, {}, piCors.headers);
      const meData: any = await meRes.json().catch(() => ({}));
      const uid = meData?.uid;
      if (!uid) return jsonResponse({ success: false, error: 'UID non valido' }, 401, {}, piCors.headers);

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      const url1 = `${baseUrl}/chats?where=participant1Uid==${encodeURIComponent(uid)}&orderBy=lastMessageAt desc`;
      const url2 = `${baseUrl}/chats?where=participant2Uid==${encodeURIComponent(uid)}&orderBy=lastMessageAt desc`;

      const [res1, res2] = await Promise.all([
        safeFetch(url1, { headers: { Authorization: `Bearer ${accessToken}` } }),
        safeFetch(url2, { headers: { Authorization: `Bearer ${accessToken}` } }),
      ]);
      const [data1, data2] = await Promise.all([res1.json().catch(() => ({})), res2.json().catch(() => ({}))]);
      const chats = [...(data1?.documents || []), ...(data2?.documents || [])].map(doc => ({ id: doc.name.split('/').pop(), ...doc.fields }));

      return jsonResponse({ success: true, chats }, 200, {}, piCors.headers);
    } catch (err: any) {
      return jsonResponse({ success: false, error: err?.message || 'Errore recupero chat' }, 502, {}, piCors.headers);
    }
  }

  // Messaggi chat
  if (method === 'GET' && pathname.startsWith('/api/chats/') && pathname.endsWith('/messages')) {
    const chatId = pathname.split('/')[3];
    const piAccessToken = extractBearerToken(request, await parseJsonBody(request));
    if (!piAccessToken || !chatId) return jsonResponse({ success: false, error: 'Parametri mancanti' }, 400, {}, piCors.headers);

    const sa = resolveFirebaseServiceAccount(env);
    if (!sa) return jsonResponse({ success: false, error: 'FIREBASE_SERVICE_ACCOUNT non configurato' }, 503, {}, piCors.headers);

    try {
      const meRes = await safeFetch(`${PI_API_BASE}/me`, { method: 'GET', headers: { Authorization: `Bearer ${piAccessToken}` }, redirect: 'error' });
      if (!meRes.ok) return jsonResponse({ success: false, error: 'Token Pi non valido' }, 401, {}, piCors.headers);
      const meData: any = await meRes.json().catch(() => ({}));
      const uid = meData?.uid;
      if (!uid) return jsonResponse({ success: false, error: 'UID non valido' }, 401, {}, piCors.headers);

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      const chatRes = await safeFetch(`${baseUrl}/chats/${encodeURIComponent(chatId)}`, { headers: { Authorization: `Bearer ${accessToken}` }, redirect: 'error' });
      if (!chatRes.ok) return jsonResponse({ success: false, error: 'Chat non trovata' }, 404, {}, piCors.headers);
      const chat = await chatRes.json();
      const p1 = chat.fields?.participant1Uid?.stringValue;
      const p2 = chat.fields?.participant2Uid?.stringValue;
      if (p1 !== uid && p2 !== uid) return jsonResponse({ success: false, error: 'Accesso negato' }, 403, {}, piCors.headers);

      const msgRes = await safeFetch(`${baseUrl}/chats/${encodeURIComponent(chatId)}/messages?orderBy=timestamp desc`, { headers: { Authorization: `Bearer ${accessToken}` }, redirect: 'error' });
      if (!msgRes.ok) return jsonResponse({ success: true, messages: [] }, 200, {}, piCors.headers);
      const msgData = await msgRes.json();
      const messages = (msgData.documents || []).map(doc => ({ id: doc.name.split('/').pop(), ...doc.fields }));

      return jsonResponse({ success: true, messages }, 200, {}, piCors.headers);
    } catch (err: any) {
      return jsonResponse({ success: false, error: err?.message || 'Errore recupero messaggi' }, 502, {}, piCors.headers);
    }
  }

  // Invia messaggio
  if (method === 'POST' && pathname.startsWith('/api/chats/') && pathname.endsWith('/messages')) {
    const chatId = pathname.split('/')[3];
    const body = await parseJsonBody(request);
    if (!body) return jsonResponse({ success: false, error: 'Body JSON non valido' }, 400, {}, piCors.headers);
    const { content, type = 'text', voiceNoteUrl, voiceDurationSec } = body || {};
    const piAccessToken = extractBearerToken(request, body);
    if (!piAccessToken || !chatId || !content) return jsonResponse({ success: false, error: 'Parametri mancanti' }, 400, {}, piCors.headers);

    const sa = resolveFirebaseServiceAccount(env);
    if (!sa) return jsonResponse({ success: false, error: 'FIREBASE_SERVICE_ACCOUNT non configurato' }, 503, {}, piCors.headers);

    try {
      const meRes = await safeFetch(`${PI_API_BASE}/me`, { method: 'GET', headers: { Authorization: `Bearer ${piAccessToken}` }, redirect: 'error' });
      if (!meRes.ok) return jsonResponse({ success: false, error: 'Token Pi non valido' }, 401, {}, piCors.headers);
      const meData: any = await meRes.json().catch(() => ({}));
      const uid = meData?.uid;
      if (!uid) return jsonResponse({ success: false, error: 'UID non valido' }, 401, {}, piCors.headers);

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      const chatRes = await safeFetch(`${baseUrl}/chats/${encodeURIComponent(chatId)}`, { headers: { Authorization: `Bearer ${accessToken}` }, redirect: 'error' });
      if (!chatRes.ok) return jsonResponse({ success: false, error: 'Chat non trovata' }, 404, {}, piCors.headers);
      const chat = await chatRes.json();
      const p1 = chat.fields?.participant1Uid?.stringValue;
      const p2 = chat.fields?.participant2Uid?.stringValue;
      if (p1 !== uid && p2 !== uid) return jsonResponse({ success: false, error: 'Accesso negato' }, 403, {}, piCors.headers);

      const messageId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const now = new Date().toISOString();
      const msgFields = {
        id: { stringValue: messageId }, chatId: { stringValue: chatId }, senderUid: { stringValue: uid },
        content: { stringValue: content }, type: { stringValue: type }, timestamp: { timestampValue: now },
        ...(voiceNoteUrl ? { voiceNoteUrl: { stringValue: voiceNoteUrl } } : {}),
        ...(voiceDurationSec ? { voiceDurationSec: { integerValue: String(voiceDurationSec) } } : {}),
      };

      const msgRes = await safeFetch(`${baseUrl}/chats/${encodeURIComponent(chatId)}/messages?documentId=${encodeURIComponent(messageId)}`, {
        method: 'POST', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: msgFields }), redirect: 'error',
      });

      if (!msgRes.ok) return jsonResponse({ success: false, error: 'Errore invio messaggio' }, 500, {}, piCors.headers);

      await safeFetch(`${baseUrl}/chats/${encodeURIComponent(chatId)}?updateMask.fieldPaths=lastMessageAt&updateMask.fieldPaths=lastMessagePreview`, {
        method: 'PATCH', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: { lastMessageAt: { timestampValue: now }, lastMessagePreview: { stringValue: content.slice(0, 200) } } }), redirect: 'error',
      });

      return jsonResponse({ success: true, messageId }, 201, {}, piCors.headers);
    } catch (err: any) {
      return jsonResponse({ success: false, error: err?.message || 'Errore invio messaggio' }, 502, {}, piCors.headers);
    }
  }

  // ==================== WEBRTC SIGNALING (Worker) ====================
  // Crea chiamata
  if (method === 'POST' && pathname === '/api/calls') {
    const body = await parseJsonBody(request);
    if (!body) return jsonResponse({ success: false, error: 'Body JSON non valido' }, 400, {}, piCors.headers);
    const { calleeUid, listingId } = body || {};
    const piAccessToken = extractBearerToken(request, body);
    if (!piAccessToken) return jsonResponse({ success: false, error: 'Token Pi Pioneer obbligatorio' }, 401, {}, piCors.headers);
    if (!calleeUid || !isValidPiIdentifier(calleeUid)) return jsonResponse({ success: false, error: 'calleeUid mancante o non valido' }, 400, {}, piCors.headers);

    const sa = resolveFirebaseServiceAccount(env);
    if (!sa) return jsonResponse({ success: false, error: 'FIREBASE_SERVICE_ACCOUNT non configurato' }, 503, {}, piCors.headers);

    try {
      const meRes = await safeFetch(`${PI_API_BASE}/me`, { method: 'GET', headers: { Authorization: `Bearer ${piAccessToken}` }, redirect: 'error' });
      if (!meRes.ok) return jsonResponse({ success: false, error: 'Token Pi non valido' }, 401, {}, piCors.headers);
      const meData: any = await meRes.json().catch(() => ({}));
      const callerUid = meData?.uid;
      if (!callerUid || callerUid === calleeUid) return jsonResponse({ success: false, error: 'Utenti non validi' }, 400, {}, piCors.headers);

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      const callId = `call_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const now = new Date().toISOString();
      const fieldsPayload = {
        id: { stringValue: callId }, callerUid: { stringValue: callerUid }, calleeUid: { stringValue: calleeUid },
        status: { stringValue: 'ringing' }, createdAt: { timestampValue: now },
        ...(listingId ? { listingId: { stringValue: listingId } } : {}),
      };

      const createRes = await safeFetch(`${baseUrl}/calls?documentId=${encodeURIComponent(callId)}`, {
        method: 'POST', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: fieldsPayload }), redirect: 'error',
      });

      if (!createRes.ok) return jsonResponse({ success: false, error: 'Errore creazione chiamata' }, 500, {}, piCors.headers);

      return jsonResponse({ success: true, callId }, 201, {}, piCors.headers);
    } catch (err: any) {
      return jsonResponse({ success: false, error: err?.message || 'Errore creazione chiamata' }, 502, {}, piCors.headers);
    }
  }

  // Signaling
  if (method === 'POST' && pathname.startsWith('/api/calls/') && pathname.endsWith('/signal')) {
    const callId = pathname.split('/')[3];
    const body = await parseJsonBody(request);
    if (!body) return jsonResponse({ success: false, error: 'Body JSON non valido' }, 400, {}, piCors.headers);
    const { type, payload } = body || {};
    const piAccessToken = extractBearerToken(request, body);
    if (!piAccessToken || !callId || !type || !payload) return jsonResponse({ success: false, error: 'Parametri mancanti' }, 400, {}, piCors.headers);
    if (!['offer', 'answer', 'ice-candidate'].includes(type)) return jsonResponse({ success: false, error: 'Type non valido' }, 400, {}, piCors.headers);

    const sa = resolveFirebaseServiceAccount(env);
    if (!sa) return jsonResponse({ success: false, error: 'FIREBASE_SERVICE_ACCOUNT non configurato' }, 503, {}, piCors.headers);

    try {
      const meRes = await safeFetch(`${PI_API_BASE}/me`, { method: 'GET', headers: { Authorization: `Bearer ${piAccessToken}` }, redirect: 'error' });
      if (!meRes.ok) return jsonResponse({ success: false, error: 'Token Pi non valido' }, 401, {}, piCors.headers);
      const meData: any = await meRes.json().catch(() => ({}));
      const uid = meData?.uid;
      if (!uid) return jsonResponse({ success: false, error: 'UID non valido' }, 401, {}, piCors.headers);

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      const callRes = await safeFetch(`${baseUrl}/calls/${encodeURIComponent(callId)}`, { headers: { Authorization: `Bearer ${accessToken}` }, redirect: 'error' });
      if (!callRes.ok) return jsonResponse({ success: false, error: 'Chiamata non trovata' }, 404, {}, piCors.headers);
      const call = await callRes.json();
      const caller = call.fields?.callerUid?.stringValue;
      const callee = call.fields?.calleeUid?.stringValue;
      if (caller !== uid && callee !== uid) return jsonResponse({ success: false, error: 'Accesso negato' }, 403, {}, piCors.headers);

      const signalId = `sig_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const now = new Date().toISOString();
      const signalFields = {
        id: { stringValue: signalId }, callId: { stringValue: callId }, senderUid: { stringValue: uid },
        type: { stringValue: type }, payload: { mapValue: { fields: Object.fromEntries(Object.entries(payload).map(([k, v]) => [k, { stringValue: String(v) }])) } },
        timestamp: { timestampValue: now },
      };

      const signalRes = await safeFetch(`${baseUrl}/calls/${encodeURIComponent(callId)}/signaling?documentId=${encodeURIComponent(signalId)}`, {
        method: 'POST', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: signalFields }), redirect: 'error',
      });

      if (!signalRes.ok) return jsonResponse({ success: false, error: 'Errore invio signaling' }, 500, {}, piCors.headers);

      return jsonResponse({ success: true, signalId }, 201, {}, piCors.headers);
    } catch (err: any) {
      return jsonResponse({ success: false, error: err?.message || 'Errore signaling' }, 502, {}, piCors.headers);
    }
  }

  // Get signaling
  if (method === 'GET' && pathname.startsWith('/api/calls/') && pathname.endsWith('/signaling')) {
    const callId = pathname.split('/')[3];
    const piAccessToken = extractBearerToken(request, await parseJsonBody(request));
    if (!piAccessToken || !callId) return jsonResponse({ success: false, error: 'Parametri mancanti' }, 400, {}, piCors.headers);

    const sa = resolveFirebaseServiceAccount(env);
    if (!sa) return jsonResponse({ success: false, error: 'FIREBASE_SERVICE_ACCOUNT non configurato' }, 503, {}, piCors.headers);

    try {
      const meRes = await safeFetch(`${PI_API_BASE}/me`, { method: 'GET', headers: { Authorization: `Bearer ${piAccessToken}` }, redirect: 'error' });
      if (!meRes.ok) return jsonResponse({ success: false, error: 'Token Pi non valido' }, 401, {}, piCors.headers);
      const meData: any = await meRes.json().catch(() => ({}));
      const uid = meData?.uid;
      if (!uid) return jsonResponse({ success: false, error: 'UID non valido' }, 401, {}, piCors.headers);

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      const callRes = await safeFetch(`${baseUrl}/calls/${encodeURIComponent(callId)}`, { headers: { Authorization: `Bearer ${accessToken}` }, redirect: 'error' });
      if (!callRes.ok) return jsonResponse({ success: false, error: 'Chiamata non trovata' }, 404, {}, piCors.headers);
      const call = await callRes.json();
      const caller = call.fields?.callerUid?.stringValue;
      const callee = call.fields?.calleeUid?.stringValue;
      if (caller !== uid && callee !== uid) return jsonResponse({ success: false, error: 'Accesso negato' }, 403, {}, piCors.headers);

      const sigRes = await safeFetch(`${baseUrl}/calls/${encodeURIComponent(callId)}/signaling?orderBy=timestamp`, { headers: { Authorization: `Bearer ${accessToken}` }, redirect: 'error' });
      if (!sigRes.ok) return jsonResponse({ success: true, signals: [] }, 200, {}, piCors.headers);
      const sigData = await sigRes.json();
      const signals = (sigData.documents || []).map(doc => ({ id: doc.name.split('/').pop(), ...doc.fields }));

      return jsonResponse({ success: true, signals }, 200, {}, piCors.headers);
    } catch (err: any) {
      return jsonResponse({ success: false, error: err?.message || 'Errore recupero signaling' }, 502, {}, piCors.headers);
    }
  }

  // Update call status
  if (method === 'PATCH' && pathname.startsWith('/api/calls/')) {
    const callId = pathname.split('/')[3];
    const body = await parseJsonBody(request);
    if (!body) return jsonResponse({ success: false, error: 'Body JSON non valido' }, 400, {}, piCors.headers);
    const { status, durationSec } = body || {};
    const piAccessToken = extractBearerToken(request, body);
    if (!piAccessToken || !callId || !status) return jsonResponse({ success: false, error: 'Parametri mancanti' }, 400, {}, piCors.headers);
    if (!['ringing', 'connected', 'ended', 'rejected', 'missed'].includes(status)) return jsonResponse({ success: false, error: 'Status non valido' }, 400, {}, piCors.headers);

    const sa = resolveFirebaseServiceAccount(env);
    if (!sa) return jsonResponse({ success: false, error: 'FIREBASE_SERVICE_ACCOUNT non configurato' }, 503, {}, piCors.headers);

    try {
      const meRes = await safeFetch(`${PI_API_BASE}/me`, { method: 'GET', headers: { Authorization: `Bearer ${piAccessToken}` }, redirect: 'error' });
      if (!meRes.ok) return jsonResponse({ success: false, error: 'Token Pi non valido' }, 401, {}, piCors.headers);
      const meData: any = await meRes.json().catch(() => ({}));
      const uid = meData?.uid;
      if (!uid) return jsonResponse({ success: false, error: 'UID non valido' }, 401, {}, piCors.headers);

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      const callRes = await safeFetch(`${baseUrl}/calls/${encodeURIComponent(callId)}`, { headers: { Authorization: `Bearer ${accessToken}` }, redirect: 'error' });
      if (!callRes.ok) return jsonResponse({ success: false, error: 'Chiamata non trovata' }, 404, {}, piCors.headers);
      const call = await callRes.json();
      const caller = call.fields?.callerUid?.stringValue;
      const callee = call.fields?.calleeUid?.stringValue;
      if (caller !== uid && callee !== uid) return jsonResponse({ success: false, error: 'Accesso negato' }, 403, {}, piCors.headers);

      const now = new Date().toISOString();
      const updateFields: any = { status: { stringValue: status } };
      if (status === 'ended' || status === 'rejected') {
        updateFields.endedAt = { timestampValue: now };
        if (durationSec) updateFields.durationSec = { integerValue: String(durationSec) };
      }

      const updateRes = await safeFetch(`${baseUrl}/calls/${encodeURIComponent(callId)}`, {
        method: 'PATCH', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: updateFields }), redirect: 'error',
      });

      if (!updateRes.ok) return jsonResponse({ success: false, error: 'Errore aggiornamento chiamata' }, 500, {}, piCors.headers);

      return jsonResponse({ success: true }, 200, {}, piCors.headers);
    } catch (err: any) {
      return jsonResponse({ success: false, error: err?.message || 'Errore aggiornamento chiamata' }, 502, {}, piCors.headers);
    }
  }

  // ==================== SALVAVATUTTO GUIDES (Worker) ====================
  // Crea guida
  if (method === 'POST' && pathname === '/api/guides') {
    const body = await parseJsonBody(request);
    if (!body) return jsonResponse({ success: false, error: 'Body JSON non valido' }, 400, {}, piCors.headers);
    const { title, category, content, steps, tags, author, readTimeMin } = body || {};
    const piAccessToken = extractBearerToken(request, body);
    if (!piAccessToken) return jsonResponse({ success: false, error: 'Token Pi Pioneer obbligatorio' }, 401, {}, piCors.headers);
    if (!title || !content || !steps || !Array.isArray(steps) || steps.length === 0) return jsonResponse({ success: false, error: 'Campi obbligatori mancanti' }, 400, {}, piCors.headers);

    const sa = resolveFirebaseServiceAccount(env);
    if (!sa) return jsonResponse({ success: false, error: 'FIREBASE_SERVICE_ACCOUNT non configurato' }, 503, {}, piCors.headers);

    try {
      const meRes = await safeFetch(`${PI_API_BASE}/me`, { method: 'GET', headers: { Authorization: `Bearer ${piAccessToken}` }, redirect: 'error' });
      if (!meRes.ok) return jsonResponse({ success: false, error: 'Token Pi non valido' }, 401, {}, piCors.headers);
      const meData: any = await meRes.json().catch(() => ({}));
      const uid = meData?.uid;
      if (!uid) return jsonResponse({ success: false, error: 'UID non valido' }, 401, {}, piCors.headers);

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      const guideId = `salv-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const now = new Date().toISOString();
      const fieldsPayload = {
        id: { stringValue: guideId }, authorUid: { stringValue: uid }, title: { stringValue: title },
        category: { stringValue: category || 'Generale' }, content: { stringValue: content },
        steps: { arrayValue: { values: steps.map(s => ({ stringValue: s })) } },
        tags: { arrayValue: { values: (tags || []).map(t => ({ stringValue: t })) } },
        author: { stringValue: author || meData?.username || 'Autore Locale' }, upvotes: { integerValue: '1' },
        readTimeMin: { integerValue: String(readTimeMin || Math.max(2, Math.round(content.length / 100))) },
        lastUpdated: { stringValue: now },
      };

      const createRes = await safeFetch(`${baseUrl}/guides?documentId=${encodeURIComponent(guideId)}`, {
        method: 'POST', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: fieldsPayload }), redirect: 'error',
      });

      if (!createRes.ok) return jsonResponse({ success: false, error: 'Errore creazione guida' }, 500, {}, piCors.headers);

      return jsonResponse({ success: true, guideId }, 201, {}, piCors.headers);
    } catch (err: any) {
      return jsonResponse({ success: false, error: err?.message || 'Errore creazione guida' }, 502, {}, piCors.headers);
    }
  }

  // Lista guide
  if (method === 'GET' && pathname === '/api/guides') {
    const sa = resolveFirebaseServiceAccount(env);
    if (!sa) return jsonResponse({ success: false, error: 'FIREBASE_SERVICE_ACCOUNT non configurato' }, 503, {}, piCors.headers);

    try {
      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      const res1 = await safeFetch(`${baseUrl}/guides?orderBy=lastUpdated desc&limit=50`, { headers: { Authorization: `Bearer ${accessToken}` }, redirect: 'error' });
      if (!res1.ok) return jsonResponse({ success: false, error: 'Errore recupero guide' }, 500, {}, piCors.headers);
      const data = await res1.json();
      const guides = (data.documents || []).map(doc => ({ id: doc.name.split('/').pop(), ...doc.fields }));

      return jsonResponse({ success: true, guides }, 200, {}, piCors.headers);
    } catch (err: any) {
      return jsonResponse({ success: false, error: err?.message || 'Errore recupero guide' }, 502, {}, piCors.headers);
    }
  }

  // Upvote guida
  if (method === 'POST' && pathname.startsWith('/api/guides/') && pathname.endsWith('/upvote')) {
    const guideId = pathname.split('/')[3];
    const body = await parseJsonBody(request);
    if (!body) return jsonResponse({ success: false, error: 'Body JSON non valido' }, 400, {}, piCors.headers);
    const piAccessToken = extractBearerToken(request, body);
    if (!piAccessToken || !guideId) return jsonResponse({ success: false, error: 'Parametri mancanti' }, 400, {}, piCors.headers);

    const sa = resolveFirebaseServiceAccount(env);
    if (!sa) return jsonResponse({ success: false, error: 'FIREBASE_SERVICE_ACCOUNT non configurato' }, 503, {}, piCors.headers);

    try {
      const meRes = await safeFetch(`${PI_API_BASE}/me`, { method: 'GET', headers: { Authorization: `Bearer ${piAccessToken}` }, redirect: 'error' });
      if (!meRes.ok) return jsonResponse({ success: false, error: 'Token Pi non valido' }, 401, {}, piCors.headers);
      const meData: any = await meRes.json().catch(() => ({}));
      const uid = meData?.uid;
      if (!uid) return jsonResponse({ success: false, error: 'UID non valido' }, 401, {}, piCors.headers);

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      const guideRes = await safeFetch(`${baseUrl}/guides/${encodeURIComponent(guideId)}`, { headers: { Authorization: `Bearer ${accessToken}` }, redirect: 'error' });
      if (!guideRes.ok) return jsonResponse({ success: false, error: 'Guida non trovata' }, 404, {}, piCors.headers);
      const guide = await guideRes.json();
      if (guide.fields?.authorUid?.stringValue === uid) return jsonResponse({ success: false, error: 'Non puoi votare la tua guida' }, 403, {}, piCors.headers);

      for (let attempt = 0; attempt < 3; attempt++) {
        const getRes = await safeFetch(`${baseUrl}/guides/${encodeURIComponent(guideId)}`, { headers: { Authorization: `Bearer ${accessToken}` }, redirect: 'error' });
        if (!getRes.ok) return jsonResponse({ success: false, error: 'Errore lettura guida' }, 500, {}, piCors.headers);
        const existing = await getRes.json();
        const currentUpvotes = Number(existing.fields?.upvotes?.integerValue || '1');
        const updateTime = existing.updateTime;
        const patchRes = await safeFetch(`${baseUrl}/guides/${encodeURIComponent(guideId)}?currentDocument.updateTime=${encodeURIComponent(updateTime)}`, {
          method: 'PATCH', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ fields: { upvotes: { integerValue: String(currentUpvotes + 1) } } }), redirect: 'error',
        });
        if (patchRes.ok) return jsonResponse({ success: true, upvotes: currentUpvotes + 1 }, 200, {}, piCors.headers);
        if (patchRes.status !== 409 && patchRes.status !== 412) return jsonResponse({ success: false, error: 'Errore upvote' }, 500, {}, piCors.headers);
      }

      return jsonResponse({ success: false, error: 'Conflitto upvote, riprova' }, 409, {}, piCors.headers);
    } catch (err: any) {
      return jsonResponse({ success: false, error: err?.message || 'Errore upvote' }, 502, {}, piCors.headers);
    }
  }

  // 9. GET / POST /api/testnet/query (parità edge senza FS locale)
  if ((method === 'GET' || method === 'POST') && pathname === '/api/testnet/query') {
    return jsonResponse({ success: true, data: [], runtime: 'cloudflare-worker' }, 200, NO_CACHE_HEADERS);
  }

  // ==================== ADS / FEED / CAMPAIGNS (Worker edge parity) ====================
  // Colma le rotte presenti in server.ts ma assenti nel Worker (no fs: stato in-memory per isolate).
  const workerAds = (globalThis as any).__h2w_worker_ads || ((globalThis as any).__h2w_worker_ads = {
    campaigns: new Map<string, any>(),
    impressions: new Map<string, any>(),
    rewards: new Map<string, any>(),
    creatives: new Map<string, any>(),
    orders: new Map<string, any>(),
    media: new Map<string, any>(),
    projects: new Map<string, any>(),
  });

  // GET /api/feed/ads — feed pubblicitario (empty di default, nessun 404)
  if (method === 'GET' && pathname === '/api/feed/ads') {
    return jsonResponse({ success: true, ads: [], count: 0, rateLimited: false, remaining: 0 }, 200, NO_CACHE_HEADERS, piCors.headers);
  }

  // === Creative Studio / Progetti (parità edge, stato in-memory) ===
  if (method === 'GET' && pathname === '/api/ads/creative/projects') {
    const advertiserId = url.searchParams.get('advertiserId') || '';
    const projects = Array.from(workerAds.projects.values()).filter(
      (item: any) => !advertiserId || item.advertiserId === advertiserId
    );
    return jsonResponse({ success: true, projects, count: projects.length }, 200, NO_CACHE_HEADERS, piCors.headers);
  }

  if (method === 'POST' && pathname === '/api/ads/creative/projects') {
    const body = await parseJsonBody(request);
    if (!body?.name || !body?.type || !body?.width || !body?.height) {
      return jsonResponse(
        { success: false, error: 'Campi obbligatori: name, type, width, height' },
        400,
        {},
        piCors.headers
      );
    }
    const id = String(body.id || `prj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
    const project = {
      id,
      advertiserId: String(body.advertiserId || request.headers.get('x-user-id') || ''),
      ...body,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    workerAds.projects.set(id, project);
    return jsonResponse({ success: true, project }, 201, NO_CACHE_HEADERS, piCors.headers);
  }

  if (pathname.startsWith('/api/ads/creative/projects/')) {
    const segments = pathname.split('/');
    const id = segments[5];
    const action = segments[6];
    const existing = workerAds.projects.get(id);

    if (method === 'GET' && !action) {
      if (!existing) return jsonResponse({ success: false, error: 'Progetto non trovato' }, 404, {}, piCors.headers);
      return jsonResponse({ success: true, project: existing }, 200, NO_CACHE_HEADERS, piCors.headers);
    }

    if ((method === 'PUT' || method === 'PATCH') && !action) {
      if (!existing) return jsonResponse({ success: false, error: 'Progetto non trovato' }, 404, {}, piCors.headers);
      const body = await parseJsonBody(request);
      const project = { ...existing, ...body, id, updatedAt: new Date().toISOString() };
      workerAds.projects.set(id, project);
      return jsonResponse({ success: true, project }, 200, NO_CACHE_HEADERS, piCors.headers);
    }

    if (method === 'DELETE' && !action) {
      if (!workerAds.projects.delete(id)) {
        return jsonResponse({ success: false, error: 'Progetto non trovato' }, 404, {}, piCors.headers);
      }
      return jsonResponse({ success: true }, 200, NO_CACHE_HEADERS, piCors.headers);
    }

    if (method === 'POST' && action === 'export') {
      if (!existing) return jsonResponse({ success: false, error: 'Progetto non trovato' }, 404, {}, piCors.headers);
      const body = await parseJsonBody(request);
      const project = {
        ...existing,
        exportedUrl: body?.exportedUrl || null,
        exportedMimeType: body?.mimeType || null,
        exportedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      workerAds.projects.set(id, project);
      return jsonResponse({ success: true, project }, 200, NO_CACHE_HEADERS, piCors.headers);
    }
  }

  // GET /api/ads/creative/media — libreria media (parità edge)
  if (method === 'GET' && pathname === '/api/ads/creative/media') {
    const advertiserId = url.searchParams.get('advertiserId') || '';
    const media = Array.from(workerAds.media.values()).filter(
      (item: any) => !advertiserId || item.advertiserId === advertiserId
    );
    return jsonResponse({ success: true, media, count: media.length }, 200, NO_CACHE_HEADERS, piCors.headers);
  }

  // POST /api/ads/creative/media — aggiunge media (parità edge)
  if (method === 'POST' && pathname === '/api/ads/creative/media') {
    const body = await parseJsonBody(request);
    if (!body?.fileKey || !body?.fileUrl || !body?.fileName || !body?.mimeType) {
      return jsonResponse(
        { success: false, error: 'Campi obbligatori: fileKey, fileUrl, fileName, mimeType' },
        400,
        {},
        piCors.headers
      );
    }
    const id = String(body.id || `med_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
    const media = {
      id,
      advertiserId: String(body.advertiserId || request.headers.get('x-user-id') || ''),
      ...body,
      createdAt: new Date().toISOString(),
    };
    workerAds.media.set(id, media);
    return jsonResponse({ success: true, media }, 201, NO_CACHE_HEADERS, piCors.headers);
  }

  // DELETE /api/ads/creative/media/:id
  if (method === 'DELETE' && pathname.startsWith('/api/ads/creative/media/')) {
    const id = pathname.split('/')[5];
    const deleted = workerAds.media.delete(id);
    if (!deleted) {
      return jsonResponse({ success: false, error: 'Media non trovato' }, 404, {}, piCors.headers);
    }
    return jsonResponse({ success: true }, 200, NO_CACHE_HEADERS, piCors.headers);
  }

  // POST /api/campaigns — crea campagna (idempotente in-memory)
  if (method === 'POST' && pathname === '/api/campaigns') {
    const body = await parseJsonBody(request);
    if (!body || !body.advertiserId || !body.title || !body.budgetTotal || !body.costPerImpression) {
      return jsonResponse({ success: false, error: 'Campi obbligatori mancanti: advertiserId, title, budgetTotal, costPerImpression' }, 400, {}, piCors.headers);
    }
    const id = String(body.id || `cmp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
    const campaign = { id, status: 'active', ...body };
    workerAds.campaigns.set(id, campaign);
    return jsonResponse({ success: true, duplicate: false, campaign, pricing: null }, 201, NO_CACHE_HEADERS, piCors.headers);
  }

  // GET /api/ads/campaigns — lista campagne
  if (method === 'GET' && pathname === '/api/ads/campaigns') {
    const campaigns = Array.from(workerAds.campaigns.values());
    return jsonResponse({ success: true, campaigns, count: campaigns.length }, 200, NO_CACHE_HEADERS, piCors.headers);
  }

  // POST /api/ads/campaigns/:id/toggle
  if (method === 'POST' && pathname.startsWith('/api/ads/campaigns/') && pathname.endsWith('/toggle')) {
    const id = pathname.split('/')[4];
    const body = await parseJsonBody(request);
    const status = body?.status;
    if (!status || !['active', 'paused'].includes(status)) {
      return jsonResponse({ success: false, error: 'Parametro "status" obbligatorio (active o paused)' }, 400, {}, piCors.headers);
    }
    const existing = workerAds.campaigns.get(id);
    if (!existing) return jsonResponse({ success: false, error: 'Campagna non trovata' }, 404, {}, piCors.headers);
    const campaign = { ...existing, status };
    workerAds.campaigns.set(id, campaign);
    return jsonResponse({ success: true, campaign }, 200, NO_CACHE_HEADERS, piCors.headers);
  }

  // POST /api/ads/campaigns/:id/refund
  if (method === 'POST' && pathname.startsWith('/api/ads/campaigns/') && pathname.endsWith('/refund')) {
    const id = pathname.split('/')[4];
    const body = await parseJsonBody(request);
    if (!body?.amount || !body?.idempotencyKey) {
      return jsonResponse({ success: false, error: 'Campi obbligatori: amount, idempotencyKey' }, 400, {}, piCors.headers);
    }
    return jsonResponse({ success: true, duplicate: false, entry: { id, amount: body.amount, idempotencyKey: body.idempotencyKey } }, 200, NO_CACHE_HEADERS, piCors.headers);
  }

  // POST /api/ads/creatives — registra una creatività
  if (method === 'POST' && pathname === '/api/ads/creatives') {
    const body = await parseJsonBody(request);
    if (!body?.type) {
      return jsonResponse({ success: false, error: 'Campo obbligatorio: type' }, 400, {}, piCors.headers);
    }
    const id = String(body.id || `crt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
    const creative = { id, status: 'pending_review', ...body };
    workerAds.creatives.set(id, creative);
    return jsonResponse({ success: true, creative }, 201, NO_CACHE_HEADERS, piCors.headers);
  }

  // POST /api/ads/orders/:id/assign — assegna un creator
  if (method === 'POST' && pathname.startsWith('/api/ads/orders/') && pathname.endsWith('/assign')) {
    const id = pathname.split('/')[4];
    const body = await parseJsonBody(request);
    if (!body?.creatorId) {
      return jsonResponse({ success: false, error: 'Campo obbligatorio: creatorId' }, 400, {}, piCors.headers);
    }
    const existing = workerAds.orders.get(id) || { id, advertiserId: body.advertiserId || '' };
    const order = {
      ...existing,
      creatorId: body.creatorId,
      creatorUsername: body.creatorUsername || null,
      status: 'in_production',
      updatedAt: new Date().toISOString(),
    };
    workerAds.orders.set(id, order);
    return jsonResponse({ success: true, order }, 200, NO_CACHE_HEADERS, piCors.headers);
  }

  // POST /api/ads/creatives/:id/review
  if (method === 'POST' && pathname.startsWith('/api/ads/creatives/') && pathname.endsWith('/review')) {
    const id = pathname.split('/')[4];
    const body = await parseJsonBody(request);
    if (typeof body?.approved !== 'boolean') {
      return jsonResponse({ success: false, error: 'Parametro "approved" obbligatorio (boolean)' }, 400, {}, piCors.headers);
    }
    return jsonResponse({ success: true, creative: { id, approved: body.approved, rejectionReason: body.rejectionReason || null } }, 200, NO_CACHE_HEADERS, piCors.headers);
  }

  // POST /api/ads/rewards/:id/reverse
  if (method === 'POST' && pathname.startsWith('/api/ads/rewards/') && pathname.endsWith('/reverse')) {
    const id = pathname.split('/')[4];
    const body = await parseJsonBody(request);
    if (!body?.idempotencyKey) {
      return jsonResponse({ success: false, error: 'Campo obbligatorio: idempotencyKey' }, 400, {}, piCors.headers);
    }
    return jsonResponse({ success: true, duplicate: false, entry: { id, idempotencyKey: body.idempotencyKey } }, 200, NO_CACHE_HEADERS, piCors.headers);
  }

  // GET /api/ads/stats/:campaignId
  if (method === 'GET' && pathname.startsWith('/api/ads/stats/')) {
    const campaignId = pathname.split('/')[4];
    return jsonResponse({ success: true, stats: { campaignId, impressions: 0, clicks: 0, spend: 0 } }, 200, NO_CACHE_HEADERS, piCors.headers);
  }

  // GET /api/ads/history/:userId
  if (method === 'GET' && pathname.startsWith('/api/ads/history/')) {
    const userId = pathname.split('/')[4];
    return jsonResponse({ success: true, history: { userId, items: [] } }, 200, NO_CACHE_HEADERS, piCors.headers);
  }

  // GET /api/ads/reconciliation
  if (method === 'GET' && pathname === '/api/ads/reconciliation') {
    return jsonResponse({ success: true, report: { campaigns: workerAds.campaigns.size, impressions: workerAds.impressions.size, rewards: workerAds.rewards.size } }, 200, NO_CACHE_HEADERS, piCors.headers);
  }

  // POST /api/ads/session/token
  if (method === 'POST' && pathname === '/api/ads/session/token') {
    const body = await parseJsonBody(request);
    if (!body?.userId || !body?.campaignId) {
      return jsonResponse({ success: false, error: 'Campi obbligatori: userId, campaignId' }, 400, {}, piCors.headers);
    }
    const token = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    return jsonResponse({ success: true, token }, 200, NO_CACHE_HEADERS, piCors.headers);
  }

  // POST /api/ads/session/verify
  if (method === 'POST' && pathname === '/api/ads/session/verify') {
    const body = await parseJsonBody(request);
    if (!body?.token || !body?.signature) {
      return jsonResponse({ success: false, error: 'Campi obbligatori: token, signature' }, 400, {}, piCors.headers);
    }
    return jsonResponse({ success: true, valid: false }, 200, NO_CACHE_HEADERS, piCors.headers);
  }

  // POST /api/impressions/certify
  if (method === 'POST' && pathname === '/api/impressions/certify') {
    const body = await parseJsonBody(request);
    if (!body || !body.campaignId || !body.userId || !body.sessionToken || !body.idempotencyKey || !body.nonce) {
      return jsonResponse({ success: false, error: 'Campi obbligatori mancanti: campaignId, userId, sessionToken, nonce, idempotencyKey' }, 400, {}, piCors.headers);
    }
    const duplicate = workerAds.impressions.has(body.idempotencyKey);
    if (!duplicate) workerAds.impressions.set(body.idempotencyKey, { ...body, at: Date.now() });
    return jsonResponse({ success: true, duplicate, impression: { id: body.idempotencyKey }, reward: duplicate ? 0 : 1 }, duplicate ? 200 : 201, NO_CACHE_HEADERS, piCors.headers);
  }

  // POST /api/uploads/presign
  if (method === 'POST' && pathname === '/api/uploads/presign') {
    const body = await parseJsonBody(request);
    if (!body?.fileName || !body?.contentType) {
      return jsonResponse({ success: false, error: 'Campi obbligatori: fileName, contentType' }, 400, {}, piCors.headers);
    }
    return jsonResponse({ success: true, uploadUrl: `/uploads/${body.fileName}`, publicUrl: `/uploads/${body.fileName}`, maxSizeBytes: body.maxSizeBytes || 0 }, 200, NO_CACHE_HEADERS, piCors.headers);
  }

  // Serve static assets for non-API routes (SPA fallback)
  if (!pathname.startsWith('/api/') && env.ASSETS) {
    return env.ASSETS.fetch(request);
  }

  return jsonResponse({ error: 'Not Found' }, 404);
}

export default {
  async fetch(
    request: Request,
    env: WorkerEnv,
    ctx: WorkerExecutionContext
  ): Promise<Response> {
    return handleWorkerRequest(request, env, ctx);
  },
};

// Durata predefinita annunci (giorni) - centralizzata
export const DEFAULT_LISTING_EXPIRY_DAYS = 30;
