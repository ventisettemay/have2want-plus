// Cloudflare Worker autonomo per Urbano3D / HAVE2WANT PLUS
// Gestisce le API /api/* senza esporre secret al frontend e mantenendo i contratti identici a server.ts

import {
  hasFirebaseServiceAccount,
  mintFirebaseCustomToken,
  normalizePiFirebaseUid,
  resolveFirebaseServiceAccount,
  getGoogleDatastoreAccessToken,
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
import { buildIceConfig } from './server/rtcIce';
import { buildIntegrationsStatus } from './server/integrationsStatus';
import {
  buildAppUrl,
  buildShopQrUrl,
  buildShopUrl,
  fetchPublicShop,
  isValidShopId,
  renderShopNotFoundPage,
  renderShopPage,
} from './server/shopPublicPage';
import { isQrPayloadAcceptable, renderQrSvg } from './server/shopQr';
import {
  createPriceLock,
  getPriceLock,
  PriceLockError,
} from './server/pricing/priceLock';
import { D1PriceLockStore } from './server/pricing/priceLockD1';
import { DURATION_FACTORS, SUPPORTED_DURATIONS, listCountries } from './server/pricing/core';
import { getCurrencyCatalog } from './server/pricing/currencyCatalog';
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
import { runAiAssist, isAiPromptTooLong, type AiAssistEnv } from './server/aiAssist';
import { runMerchantAi } from './server/merchantAi';
import { reconcileA2uWithdrawal } from './server/a2uReconciliation';
import { loadAdsSnapshot, saveAdsRow, deleteAdsRow } from './server/adsStore';
import {
  storageAvailability,
  storeMedia,
  storeAdAssetMetadata,
  purgeMedia,
  storeCatalogRecord,
  listCatalogRecords,
  sweepExpiredAdAssets,
  shouldKeepInCloud,
  type StorageKind,
  type StorageProvider,
} from './server/storageRouter';
import type { R2BucketLike } from './server/r2Store';
import { putMedia, getMedia, MAX_MEDIA_BYTES } from './server/mediaStore';
import {
  createHandshake,
  confirmHandshake,
  resolveUserIdFromHeaders,
} from './server/handshakeService';
import { activateCommercialPlan } from './server/plansActivation';
import { confirmOrderPickup } from './server/orderConfirmation';

export interface WorkerEnv
  extends FirebaseTokenEnv,
    IdempotencyEnv,
    PiA2uEnv,
    WalletSyncEnv,
    AiAssistEnv {
  PI_API_KEY?: string;
  APP_URL?: string;
  VITE_PI_SANDBOX?: string;
  ALLOWED_ORIGINS?: string;
  WINDY_WEBCAMS_API_KEY?: string;
  AD_SESSION_SECRET?: string;
  UPSTASH_REDIS_REST_URL?: string;
  UPSTASH_REDIS_REST_TOKEN?: string;
  TURSO_DATABASE_URL?: string;
  TURSO_AUTH_TOKEN?: string;
  POSTHOG_API_KEY?: string;
  POSTHOG_HOST?: string;
  TOMTOM_API_KEY?: string;
  // Relay WebRTC: le credenziali restano qui, mai nel bundle del browser.
  TURN_URL?: string;
  TURN_USERNAME?: string;
  TURN_CREDENTIAL?: string;
  CF_ACCOUNT_ID?: string;
  CF_API_TOKEN?: string;
  CLOUDINARY_CLOUD_NAME?: string;
  CLOUDINARY_UPLOAD_PRESET?: string;
  CLOUDINARY_API_KEY?: string;
  CLOUDINARY_API_SECRET?: string;
  // Router di stoccaggio multi-spazio: video su R2, audio su Supabase, cataloghi su Turso.
  R2?: R2BucketLike;
  R2_PUBLIC_BASE_URL?: string;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  SUPABASE_STORAGE_BUCKET?: string;
  GROQ_API_KEY?: string;
  PRICE_LOCK_HMAC_SECRET?: string;
  DB?: D1DatabaseLike;
  // Binding degli asset statici (wrangler [assets]): serve dist/ e il fallback SPA.
  ASSETS?: { fetch: (request: Request) => Promise<Response> };
  VITE_FIREBASE_API_KEY?: string;
}

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;
const workerRateLimitStore = new Map<string, { count: number; windowStart: number }>();

export interface WorkerExecutionContext {
  waitUntil?: (promise: Promise<unknown>) => void;
}

export interface WorkerRequestHooks {
  horizonSigner?: HorizonSignerFn;
}

const VALIDATION_KEY =
  '41d098c27068bf811f67caeefe5dc094a6304c413d84b17e9e0c5ae364e3af4ac4086bc073ce287d5bdc3f21cdf45a09ea1f1a842d5a6ccd784777aae7a286b7';
const PI_API_BASE = 'https://api.minepi.com/v2';
const RAINVIEWER_MAPS_URL = 'https://api.rainviewer.com/public/weather-maps.json';
const OVERPASS_CACHE_TTL_MS = 5 * 60 * 1000;
const workerOverpassCache = new Map<string, { data: any; timestamp: number }>();
const workerOverpassInFlight = new Map<string, Promise<any>>();

const WORKER_ALLOWED_UPLOAD_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
const WORKER_FORBIDDEN_UPLOAD_MIME = [/html/i, /svg/i, /javascript/i, /ecmascript/i, /xml/i, /php/i, /x-sh/i];
const WORKER_MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

// Creative Studio: lo store di server/adCreativeStore.ts usa node:fs e non gira sul Worker.
// Qui il medesimo contratto con uno store in memoria, come già fa il vecchio progetto.
const workerCreativeProjects = new Map<string, Record<string, any>>();
const workerCreativeMedia = new Map<string, Record<string, any>>();

// Circuito pubblicitario: campagne, creatività, contatori e impressioni certificate.
const workerAdCampaigns = new Map<string, Record<string, any>>();
const workerAdCreatives = new Map<string, Record<string, any>>();
const workerAdCounters = new Map<string, { impressions: number; clicks: number; views: number }>();
const workerAdImpressions = new Map<string, Record<string, any>>();

function readAdCounters(adId: string) {
  const c = workerAdCounters.get(adId);
  return {
    adId,
    impressions: c?.impressions ?? 0,
    clicks: c?.clicks ?? 0,
    views: c?.views ?? 0,
  };
}

function incrementAdCounters(adId: string, type: string, delta: number) {
  const current = workerAdCounters.get(adId) || { impressions: 0, clicks: 0, views: 0 };
  if (type === 'impression') current.impressions += delta;
  else if (type === 'click') current.clicks += delta;
  else current.views += delta;
  workerAdCounters.set(adId, current);
  return { adId, ...current };
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(value: string): Uint8Array {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function hmacSha256Base64Url(data: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return base64UrlEncode(new Uint8Array(signature));
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function signAdSessionToken(payload: Record<string, unknown>, secret: string): Promise<string> {
  const body = base64UrlEncode(new TextEncoder().encode(JSON.stringify(payload)));
  const signature = await hmacSha256Base64Url(body, secret);
  return `${body}.${signature}`;
}

async function verifyAdSessionToken(
  token: string,
  secret: string
): Promise<{
  success: boolean;
  valid: boolean;
  reason?: string;
  userId?: string;
  campaignId?: string;
  expiresAt?: number;
}> {
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { success: true, valid: false, reason: 'Formato token non valido.' };
  }
  const [body, signature] = parts;
  const expected = await hmacSha256Base64Url(body, secret);
  if (!timingSafeEqual(expected, signature)) {
    return { success: true, valid: false, reason: 'Firma del token non valida.' };
  }
  let payload: Record<string, any>;
  try {
    payload = JSON.parse(new TextDecoder().decode(base64UrlDecode(body)));
  } catch {
    return { success: true, valid: false, reason: 'Payload del token illeggibile.' };
  }
  if (!payload?.expiresAt || Number(payload.expiresAt) < Date.now()) {
    return { success: true, valid: false, reason: 'Token scaduto.' };
  }
  return {
    success: true,
    valid: true,
    userId: payload.userId,
    campaignId: payload.campaignId,
    expiresAt: Number(payload.expiresAt),
  };
}

// ==================== Pi: ordini firmati e verifica identità ====================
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

async function createPiOrderToken(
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
    nonce: base64UrlEncode(crypto.getRandomValues(new Uint8Array(9))),
  };
  const encoded = base64UrlEncode(new TextEncoder().encode(JSON.stringify(payload)));
  const signature = await hmacSha256Base64Url(encoded, secret);
  return { orderId: `ord_${encoded}.${signature}`, payload };
}

async function verifyPiOrderToken(
  secret: string,
  token: unknown
): Promise<{ ok: boolean; payload?: PiOrderPayload; error?: string }> {
  if (typeof token !== 'string' || !token.startsWith('ord_')) {
    return { ok: false, error: 'Ordine di pagamento assente o non valido.' };
  }
  const [encoded, signature] = token.slice(4).split('.');
  if (!encoded || !signature) return { ok: false, error: 'Ordine di pagamento malformato.' };

  const expected = await hmacSha256Base64Url(encoded, secret);
  if (!timingSafeEqual(expected, signature)) {
    return { ok: false, error: "Firma dell'ordine non valida." };
  }

  let payload: PiOrderPayload;
  try {
    payload = JSON.parse(new TextDecoder().decode(base64UrlDecode(encoded)));
  } catch {
    return { ok: false, error: 'Ordine di pagamento illeggibile.' };
  }
  if (payload?.v !== 1 || typeof payload.uid !== 'string' || !Number.isFinite(payload.amountPi)) {
    return { ok: false, error: "Contenuto dell'ordine non valido." };
  }
  if (typeof payload.exp !== 'number' || payload.exp < Date.now()) {
    return { ok: false, error: 'Ordine di pagamento scaduto.' };
  }
  return { ok: true, payload };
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
    const meRes = await fetch(`${PI_API_BASE}/me`, {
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


let adsStateHydrated = false;

async function hydrateAdsState(env: WorkerEnv): Promise<void> {
  if (adsStateHydrated || !env.DB) return;
  adsStateHydrated = true;
  const snapshot = await loadAdsSnapshot(env);
  if (!snapshot) return;
  for (const [id, value] of snapshot.campaigns) workerAdCampaigns.set(id, value);
  for (const [id, value] of snapshot.creatives) workerAdCreatives.set(id, value);
  for (const [id, value] of snapshot.impressions) workerAdImpressions.set(id, value);
  for (const [id, value] of snapshot.counters) workerAdCounters.set(id, value);
  for (const [id, value] of snapshot.projects) workerCreativeProjects.set(id, value);
  for (const [id, value] of snapshot.media) workerCreativeMedia.set(id, value);
}

export function resetWorkerDeduplicationStateForTests() {
  resetMemoryIdempotencyForTests();
  workerOverpassCache.clear();
  workerOverpassInFlight.clear();
  workerRateLimitStore.clear();
}

async function checkWorkerRateLimit(
  request: Request
): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const cache = getDefaultCache();
  const cacheKey = `ratelimit:${ip}`;

  if (cache) {
    try {
      const cached = await cache.match(new Request(`https://ratelimit.internal/${cacheKey}`));
      if (cached) {
        const data: any = await cached.json();
        const now = Date.now();
        if (now - data.windowStart < RATE_LIMIT_WINDOW_MS) {
          if (data.count >= RATE_LIMIT_MAX_REQUESTS) {
            return { allowed: false, remaining: 0, resetAt: data.windowStart + RATE_LIMIT_WINDOW_MS };
          }
          data.count++;
          const response = new Response(JSON.stringify(data), {
            headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60' },
          });
          await cache.put(new Request(`https://ratelimit.internal/${cacheKey}`), response);
          return {
            allowed: true,
            remaining: RATE_LIMIT_MAX_REQUESTS - data.count,
            resetAt: data.windowStart + RATE_LIMIT_WINDOW_MS,
          };
        }
      }
      const now = Date.now();
      const freshData = { count: 1, windowStart: now };
      await cache.put(
        new Request(`https://ratelimit.internal/${cacheKey}`),
        new Response(JSON.stringify(freshData), {
          headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60' },
        })
      );
      return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS - 1, resetAt: now + RATE_LIMIT_WINDOW_MS };
    } catch {
      // fallback a store in-memory
    }
  }

  const now = Date.now();
  const rec = workerRateLimitStore.get(cacheKey);
  if (!rec || now - rec.windowStart >= RATE_LIMIT_WINDOW_MS) {
    workerRateLimitStore.set(cacheKey, { count: 1, windowStart: now });
    return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS - 1, resetAt: now + RATE_LIMIT_WINDOW_MS };
  }
  if (rec.count >= RATE_LIMIT_MAX_REQUESTS) {
    return { allowed: false, remaining: 0, resetAt: rec.windowStart + RATE_LIMIT_WINDOW_MS };
  }
  rec.count++;
  return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS - rec.count, resetAt: rec.windowStart + RATE_LIMIT_WINDOW_MS };
}

const PUBLIC_CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Idempotency-Key, X-Firebase-Token, X-User-Id, X-Pi-Token, X-Ad-Session',
};

function randomHex(byteLength = 4): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

const NO_CACHE_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
  Pragma: 'no-cache',
};

function getConfiguredPiApiKey(env: WorkerEnv): string {
  const key = typeof env?.PI_API_KEY === 'string' ? env.PI_API_KEY.trim() : '';
  if (!key || key === 'MY_PI_API_KEY' || key === 'PLACEHOLDER') return '';
  return key;
}

function isSandboxMode(env: WorkerEnv): boolean {
  return String(env?.VITE_PI_SANDBOX || '').toLowerCase() === 'true';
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

const TRANSPARENT_1X1_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

const METNO_USER_AGENT = 'HAVE2WANT-PLUS/2.0 (https://have2want.app; contact@have2want.app)';

function transparentPngBytes(): Uint8Array {
  const binary = atob(TRANSPARENT_1X1_PNG_BASE64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function isValidRasterImageBytes(bytes: Uint8Array): boolean {
  if (!bytes || bytes.length < 8) return false;
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return true;
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return true;
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) return true;
  return (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  );
}

function isValidCoordinates(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

async function respondWithEdgeCache(
  cacheKeyUrl: string,
  producer: () => Promise<Response>,
  ctx?: WorkerExecutionContext
): Promise<Response> {
  const cache = getDefaultCache();
  const key = new Request(cacheKeyUrl, { method: 'GET' });
  if (cache) {
    const cached = await cache.match(key);
    if (cached) {
      const headers = new Headers(cached.headers);
      Object.entries(PUBLIC_CORS_HEADERS).forEach(([k, v]) => headers.set(k, v));
      return new Response(cached.body, { status: cached.status, headers });
    }
  }
  const response = await producer();
  if (cache && response.status === 200) {
    const putPromise = cache.put(key, response.clone());
    if (ctx?.waitUntil) {
      ctx.waitUntil(putPromise);
    } else {
      await putPromise;
    }
  }
  return response;
}

function isPointInRing(lng: number, lat: number, ring: any[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = Number(ring[i]?.[0]);
    const yi = Number(ring[i]?.[1]);
    const xj = Number(ring[j]?.[0]);
    const yj = Number(ring[j]?.[1]);
    if (!Number.isFinite(xi) || !Number.isFinite(yi) || !Number.isFinite(xj) || !Number.isFinite(yj)) continue;
    const intersect = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getGeometryCenter(geom: any): { lat: number; lng: number } | null {
  const coords =
    geom?.type === 'Polygon'
      ? geom.coordinates?.[0]
      : geom?.type === 'MultiPolygon'
      ? geom.coordinates?.[0]?.[0]
      : null;
  if (!Array.isArray(coords) || coords.length === 0) return null;
  let sumLat = 0;
  let sumLng = 0;
  let n = 0;
  for (const pt of coords) {
    const lng = Number(pt?.[0]);
    const lat = Number(pt?.[1]);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      sumLat += lat;
      sumLng += lng;
      n++;
    }
  }
  return n > 0 ? { lat: sumLat / n, lng: sumLng / n } : null;
}

function pointMatchesGeometry(lat: number, lng: number, geom: any, radiusKm: number): boolean {
  if (!geom) return false;
  if (geom.type === 'Polygon' && Array.isArray(geom.coordinates?.[0])) {
    if (isPointInRing(lng, lat, geom.coordinates[0])) return true;
  } else if (geom.type === 'MultiPolygon' && Array.isArray(geom.coordinates)) {
    for (const poly of geom.coordinates) {
      if (Array.isArray(poly?.[0]) && isPointInRing(lng, lat, poly[0])) return true;
    }
  }
  const center = getGeometryCenter(geom);
  return center ? haversineKm(lat, lng, center.lat, center.lng) <= radiusKm : false;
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

// Dominio pubblico delle pagine negozio: APP_URL è la fonte autorevole
// (dominio definitivo), l'origine della richiesta è solo il ripiego.
function resolvePublicOrigin(request: Request, env: WorkerEnv): string {
  const configured = (env.APP_URL || '').trim();
  if (configured) return configured.replace(/\/+$/, '');
  try {
    return new URL(request.url).origin;
  } catch {
    return '';
  }
}

const SHOP_PAGE_HEADERS: Record<string, string> = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'public, max-age=300, s-maxage=600',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy':
    "default-src 'none'; img-src 'self' https: data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};

const SHOP_JSON_HEADERS: Record<string, string> = {
  'Cache-Control': 'public, max-age=120, s-maxage=300',
  'X-Content-Type-Options': 'nosniff',
};

const SHOP_QR_HEADERS: Record<string, string> = {
  'Content-Type': 'image/svg+xml; charset=utf-8',
  'Cache-Control': 'public, max-age=86400, s-maxage=604800',
  'X-Content-Type-Options': 'nosniff',
};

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
    pathname.startsWith('/api/wallet/') ||
    pathname.startsWith('/api/plans/') ||
    pathname.startsWith('/api/orders/');
  const corsResult = isProtectedRoute
    ? resolvePiCorsHeaders(request, env)
    : { headers: PUBLIC_CORS_HEADERS, blocked: false };
  const piCors = {
    headers: { ...corsResult.headers },
    blocked: corsResult.blocked,
  };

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

  // Rate limiting per endpoint /api/pi/* e per le rotte che scrivono claim riservati
  if (
    pathname.startsWith('/api/pi/') ||
    pathname.startsWith('/api/plans/') ||
    pathname.startsWith('/api/orders/')
  ) {
    const { allowed, remaining, resetAt } = await checkWorkerRateLimit(request);
    const rateLimitHeaders = {
      'X-RateLimit-Limit': RATE_LIMIT_MAX_REQUESTS.toString(),
      'X-RateLimit-Remaining': remaining.toString(),
      'X-RateLimit-Reset': Math.ceil(resetAt / 1000).toString(),
    };

    if (!allowed) {
      console.warn(`[RATE_LIMIT] Worker /api/pi/* blocked for IP ${request.headers.get('CF-Connecting-IP') || 'unknown'}`);
      return jsonResponse(
        {
          success: false,
          error: 'Rate limit superato: troppe richieste. Riprovare tra 60 secondi.',
          retryAfter: Math.ceil((resetAt - Date.now()) / 1000),
        },
        429,
        rateLimitHeaders,
        piCors.headers
      );
    }
    Object.assign(piCors.headers, rateLimitHeaders);
  }

  // Validazione richieste Pi endpoints (solo mutanti)
  if (pathname.startsWith('/api/pi/') && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const contentType = request.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return jsonResponse({ success: false, error: 'Content-Type application/json obbligatorio' }, 400, {}, piCors.headers);
    }
  }

  // Verifica dominio Pi Network (/.well-known/validation-key.txt & /validation-key.txt)
  if (
    method === 'GET' &&
    (pathname === '/validation-key.txt' || pathname === '/.well-known/validation-key.txt')
  ) {
    return new Response(VALIDATION_KEY, {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        ...PUBLIC_CORS_HEADERS,
        ...NO_CACHE_HEADERS,
      },
    });
  }

  // POST /api/ai/assist — AI Assist (Gemini → Groq → Cloudflare AI → fallback locale)
  if (method === 'POST' && pathname === '/api/ai/assist') {
    const body = await parseJsonBody(request);
    if (!body) {
      return jsonResponse({ success: false, error: 'Body JSON non valido' }, 400, NO_CACHE_HEADERS);
    }
    const textPrompt = String(body.textPrompt || body.prompt || '').trim();
    const imageBase64 = String(body.imageBase64 || '').trim();
    if (isAiPromptTooLong(body.textPrompt ?? body.prompt)) {
      return jsonResponse({ success: false, error: 'Prompt troppo lungo' }, 413, NO_CACHE_HEADERS);
    }
    if (!textPrompt && !imageBase64 && !body.mediaUrl) {
      return jsonResponse(
        { success: false, configured: true, error: 'prompt obbligatorio.' },
        400,
        NO_CACHE_HEADERS
      );
    }
    const result = await runAiAssist(
      {
        targetSection: body.targetSection,
        textPrompt,
        imageBase64,
        mimeType: body.mimeType,
        mediaUrl: body.mediaUrl,
        context: body.context,
      },
      env
    );
    return jsonResponse(result, 200, NO_CACHE_HEADERS);
  }

  // Creative Studio — progetti creativi (contratto invariato: /api/ads/creative/projects)
  if (pathname === '/api/ads/creative/projects') {
    if (method === 'GET') {
      const advertiserId = url.searchParams.get('advertiserId') || '';
      const projects = Array.from(workerCreativeProjects.values()).filter(
        (item) => !advertiserId || item.advertiserId === advertiserId
      );
      return jsonResponse(
        { success: true, projects, count: projects.length },
        200,
        NO_CACHE_HEADERS
      );
    }
    if (method === 'POST') {
      const body = await parseJsonBody(request);
      if (!body?.name || !body?.type || !body?.width || !body?.height) {
        return jsonResponse(
          { success: false, error: 'Campi obbligatori: name, type, width, height' },
          400,
          NO_CACHE_HEADERS
        );
      }
      const id = String(body.id || `prj_${Date.now()}_${randomHex(4)}`);
      const now = new Date().toISOString();
      const project: Record<string, any> = {
        id,
        advertiserId: String(body.advertiserId || request.headers.get('x-user-id') || ''),
        name: String(body.name),
        type: body.type,
        canvasState: body.canvasState && typeof body.canvasState === 'object' ? body.canvasState : {},
        width: Number(body.width),
        height: Number(body.height),
        format: body.format ?? null,
        status: body.status || 'draft',
        exportedUrl: body.exportedUrl ?? null,
        mimeType: body.mimeType ?? null,
        createdAt: now,
        updatedAt: now,
      };
      workerCreativeProjects.set(id, project);
    await saveAdsRow(env, 'project', id, project);
      return jsonResponse({ success: true, project }, 201, NO_CACHE_HEADERS);
    }
  }

  if (pathname.startsWith('/api/ads/creative/projects/')) {
    const segments = pathname.split('/');
    const id = segments[5] || '';
    const action = segments[6] || '';
    const existing = id ? workerCreativeProjects.get(id) : undefined;

    if (method === 'GET' && !action) {
      if (!existing) {
        return jsonResponse({ success: false, error: 'Progetto non trovato' }, 404, NO_CACHE_HEADERS);
      }
      return jsonResponse({ success: true, project: existing }, 200, NO_CACHE_HEADERS);
    }

    if ((method === 'PUT' || method === 'PATCH') && !action) {
      if (!existing) {
        return jsonResponse({ success: false, error: 'Progetto non trovato' }, 404, NO_CACHE_HEADERS);
      }
      const body = (await parseJsonBody(request)) || {};
      const project = { ...existing, ...body, id, updatedAt: new Date().toISOString() };
      workerCreativeProjects.set(id, project);
    await saveAdsRow(env, 'project', id, project);
      return jsonResponse({ success: true, project }, 200, NO_CACHE_HEADERS);
    }

    if (method === 'DELETE' && !action) {
      await deleteAdsRow(env, 'project', id);
      if (!workerCreativeProjects.delete(id)) {
        return jsonResponse({ success: false, error: 'Progetto non trovato' }, 404, NO_CACHE_HEADERS);
      }
      return jsonResponse({ success: true }, 200, NO_CACHE_HEADERS);
    }

    if (method === 'POST' && action === 'export') {
      if (!existing) {
        return jsonResponse({ success: false, error: 'Progetto non trovato' }, 404, NO_CACHE_HEADERS);
      }
      const body = (await parseJsonBody(request)) || {};
      const now = new Date().toISOString();
      const project = {
        ...existing,
        exportedUrl: body.exportedUrl || null,
        exportedMimeType: body.mimeType || null,
        exportedAt: now,
        status: 'exported',
        updatedAt: now,
      };
      workerCreativeProjects.set(id, project);
    await saveAdsRow(env, 'project', id, project);
      return jsonResponse({ success: true, project }, 200, NO_CACHE_HEADERS);
    }
  }

  // Creative Studio — libreria media (contratto invariato: /api/ads/creative/media)
  if (pathname === '/api/ads/creative/media') {
    if (method === 'GET') {
      const advertiserId = url.searchParams.get('advertiserId') || '';
      const media = Array.from(workerCreativeMedia.values()).filter(
        (item) => !advertiserId || item.advertiserId === advertiserId
      );
      return jsonResponse({ success: true, media, count: media.length }, 200, NO_CACHE_HEADERS);
    }
    if (method === 'POST') {
      const body = await parseJsonBody(request);
      if (!body?.fileKey || !body?.fileUrl || !body?.fileName || !body?.mimeType) {
        return jsonResponse(
          { success: false, error: 'Campi obbligatori: fileKey, fileUrl, fileName, mimeType' },
          400,
          NO_CACHE_HEADERS
        );
      }
      const id = String(body.id || `med_${Date.now()}_${randomHex(4)}`);
      const item: Record<string, any> = {
        id,
        advertiserId: String(body.advertiserId || request.headers.get('x-user-id') || ''),
        fileKey: String(body.fileKey),
        fileUrl: String(body.fileUrl),
        fileName: String(body.fileName),
        mimeType: String(body.mimeType),
        sizeBytes: Number(body.sizeBytes || 0),
        tags: Array.isArray(body.tags) ? body.tags : [],
        createdAt: new Date().toISOString(),
      };
      workerCreativeMedia.set(id, item);
    await saveAdsRow(env, 'media', id, item);
      return jsonResponse({ success: true, media: item }, 201, NO_CACHE_HEADERS);
    }
  }

  if (method === 'DELETE' && pathname.startsWith('/api/ads/creative/media/')) {
    const id = pathname.split('/')[5] || '';
    await deleteAdsRow(env, 'media', id);
    if (!workerCreativeMedia.delete(id)) {
      return jsonResponse({ success: false, error: 'Media non trovato' }, 404, NO_CACHE_HEADERS);
    }
    return jsonResponse({ success: true }, 200, NO_CACHE_HEADERS);
  }

  // ==================== DIAGNOSTICA INTEGRAZIONI (solo booleani) ====================
  if (method === 'GET' && pathname === '/api/integrations/status') {
    return jsonResponse(buildIntegrationsStatus(env), 200, NO_CACHE_HEADERS);
  }

  // ==================== GEO / IP (nativo Cloudflare, nessun servizio esterno) ====================
  if (method === 'GET' && pathname === '/api/geo/ip') {
    const cf: any = (request as any).cf || {};
    const countryCode = String(cf.country || request.headers.get('cf-ipcountry') || '')
      .trim()
      .toUpperCase();
    const unusable = !countryCode || countryCode === 'XX' || countryCode === 'T1';
    if (unusable) {
      return jsonResponse(
        {
          success: true,
          detected: false,
          countryCode: null,
          countryName: null,
          lat: null,
          lng: null,
          timezone: 'UTC',
          source: 'cloudflare-geo-unavailable',
        },
        200,
        NO_CACHE_HEADERS
      );
    }
    const lat = Number(cf.latitude);
    const lng = Number(cf.longitude);
    return jsonResponse(
      {
        success: true,
        detected: true,
        countryCode,
        countryName: null,
        region: cf.region || cf.regionCode || null,
        city: cf.city || null,
        lat: Number.isFinite(lat) ? lat : null,
        lng: Number.isFinite(lng) ? lng : null,
        timezone: cf.timezone || 'UTC',
        source: 'cloudflare-cf-object',
      },
      200,
      NO_CACHE_HEADERS
    );
  }

  // ==================== ADS: contatori, campagne, creatività, sessioni, feed ====================
  await hydrateAdsState(env);
  if (method === 'GET' && pathname === '/api/ads/counter') {
    const adId = url.searchParams.get('adId') || '';
    if (adId) {
      return jsonResponse(
        { success: true, counters: readAdCounters(adId) },
        200,
        NO_CACHE_HEADERS
      );
    }
    const counters = Array.from(workerAdCounters.entries()).map(([id, c]) => ({
      adId: id,
      impressions: c.impressions,
      clicks: c.clicks,
      views: c.views,
    }));
    return jsonResponse({ success: true, counters, count: counters.length }, 200, NO_CACHE_HEADERS);
  }

  if (method === 'POST' && pathname === '/api/ads/counter') {
    const body = await parseJsonBody(request);
    const adId = String(body?.adId || body?.campaignId || '').trim();
    const type = String(body?.type || '').trim().toLowerCase();
    const validTypes = ['impression', 'click', 'view'];
    if (!adId || !validTypes.includes(type)) {
      return jsonResponse(
        { success: false, error: 'Campi obbligatori: adId, type (impression|click|view)' },
        400,
        NO_CACHE_HEADERS
      );
    }
    const delta = Number(body?.delta ?? 1);
    if (!Number.isFinite(delta) || delta <= 0 || delta > 1000) {
      return jsonResponse(
        { success: false, error: 'delta deve essere un numero tra 1 e 1000' },
        400,
        NO_CACHE_HEADERS
      );
    }
    const counters = incrementAdCounters(adId, type, Math.round(delta));
    await saveAdsRow(env, 'counter', adId, counters);
    return jsonResponse({ success: true, counters }, 200, NO_CACHE_HEADERS);
  }

  if (method === 'GET' && pathname === '/api/pricing/countries') {
    const countries = listCountries().map((c) => ({
      alpha2: c.alpha2,
      alpha3: c.alpha3,
      nameIt: c.nameIt,
      nameEn: c.nameEn,
      isSovereign: c.isSovereign,
      currency: c.currency
        ? { code: c.currency.code, type: c.currency.type, symbol: c.currency.symbol }
        : null,
      I: c.I,
      I_source: c.I_source,
    }));
    return jsonResponse(
      {
        success: true,
        count: countries.length,
        B: 10,
        B_currency: 'USD',
        launchCoefficient: 0.5,
        durations: SUPPORTED_DURATIONS.map((days) => ({ days, factor: DURATION_FACTORS[days] })),
        formula: 'Math.ceil((B * I * 0.5 * fattoreDurata / P) * 100) / 100',
        countries,
      },
      200,
      NO_CACHE_HEADERS
    );
  }

  if (method === 'GET' && pathname === '/api/pricing/currencies') {
    try {
      const catalog = await getCurrencyCatalog();
      return jsonResponse({ success: true, ...catalog }, 200, NO_CACHE_HEADERS);
    } catch (err: any) {
      return jsonResponse(
        {
          success: false,
          code: 'currency-catalog-unavailable',
          error: err?.message || 'Catalogo valute non disponibile: nessun dato sostitutivo inventato',
        },
        503,
        NO_CACHE_HEADERS
      );
    }
  }

  if (method === 'POST' && pathname === '/api/pricing/lock') {
    if (!env.DB) {
      return jsonResponse(
        {
          success: false,
          code: 'store-unavailable',
          error:
            'D1 non configurato: il blocco prezzo non sarebbe persistente, quindi non viene emesso (fail-closed).',
        },
        503,
        NO_CACHE_HEADERS
      );
    }
    const body = await parseJsonBody(request);
    try {
      const lock = await createPriceLock(
        { countryCode: body?.countryCode, durationDays: body?.durationDays },
        {
          store: new D1PriceLockStore(env.DB),
          secret: String(env.PRICE_LOCK_HMAC_SECRET || '').trim(),
        }
      );
      return jsonResponse({ success: true, lock }, 201, NO_CACHE_HEADERS);
    } catch (err: any) {
      const status = err instanceof PriceLockError ? err.status : 500;
      return jsonResponse(
        {
          success: false,
          code: err?.code || 'price-lock-error',
          error: err?.message || 'Errore calcolo prezzo',
          details: err?.details ?? null,
        },
        status,
        NO_CACHE_HEADERS
      );
    }
  }

  if (method === 'GET' && pathname.startsWith('/api/pricing/lock/')) {
    if (!env.DB) {
      return jsonResponse(
        { success: false, code: 'store-unavailable', error: 'D1 non configurato: blocco prezzo non disponibile' },
        503,
        NO_CACHE_HEADERS
      );
    }
    const lockId = pathname.slice('/api/pricing/lock/'.length);
    try {
      const lock = await getPriceLock(lockId, {
        store: new D1PriceLockStore(env.DB),
        secret: String(env.PRICE_LOCK_HMAC_SECRET || '').trim(),
      });
      return jsonResponse({ success: true, lock }, 200, NO_CACHE_HEADERS);
    } catch (err: any) {
      const status = err instanceof PriceLockError ? err.status : 500;
      return jsonResponse(
        { success: false, code: err?.code || 'price-lock-error', error: err?.message || 'Errore prezzo' },
        status,
        NO_CACHE_HEADERS
      );
    }
  }

  if (method === 'GET' && pathname === '/api/ads/campaigns') {
    const advertiserId = url.searchParams.get('advertiserId') || '';
    const campaigns = Array.from(workerAdCampaigns.values()).filter(
      (c) => !advertiserId || c.advertiserId === advertiserId
    );
    return jsonResponse({ success: true, campaigns, count: campaigns.length }, 200, NO_CACHE_HEADERS);
  }

  if (method === 'POST' && pathname === '/api/ads/campaigns') {
    const body = await parseJsonBody(request);
    const name = String(body?.name || '').trim();
    const advertiserId = String(body?.advertiserId || request.headers.get('x-user-id') || '').trim();
    if (!name || !advertiserId) {
      return jsonResponse(
        { success: false, error: 'Campi obbligatori: name, advertiserId' },
        400,
        NO_CACHE_HEADERS
      );
    }
    const id = String(body?.id || `cmp_${Date.now()}_${randomHex(4)}`);
    const now = new Date().toISOString();
    const campaign = {
      id,
      advertiserId,
      name,
      status: body?.status === 'active' ? 'active' : 'draft',
      budget: Number(body?.budget || 0),
      currency: String(body?.currency || 'PI'),
      countryCode: body?.countryCode ? String(body.countryCode).toUpperCase() : null,
      targeting: body?.targeting && typeof body.targeting === 'object' ? body.targeting : {},
      createdAt: now,
      updatedAt: now,
    };
    workerAdCampaigns.set(id, campaign);
    await saveAdsRow(env, 'campaign', id, campaign);
    return jsonResponse({ success: true, campaign }, 201, NO_CACHE_HEADERS);
  }

  if (method === 'PATCH' && pathname.startsWith('/api/ads/campaigns/') && pathname.endsWith('/adjust')) {
    const id = pathname.slice('/api/ads/campaigns/'.length, -'/adjust'.length);
    const campaign = workerAdCampaigns.get(id);
    if (!campaign) {
      return jsonResponse({ success: false, error: 'Campagna non trovata' }, 404, NO_CACHE_HEADERS);
    }
    const requesterId = String(request.headers.get('x-user-id') || '').trim();
    if (requesterId && requesterId !== campaign.advertiserId) {
      return jsonResponse(
        { success: false, error: 'Solo l\'inserzionista proprietario puo\' modificare la campagna' },
        403,
        NO_CACHE_HEADERS
      );
    }
    const body = await parseJsonBody(request);
    const immutable = ['countryCode', 'currency', 'budget', 'durationDays', 'amountPi', 'priceLockId'];
    const attempted = immutable.filter((key) => body && key in body);
    if (attempted.length > 0) {
      return jsonResponse(
        {
          success: false,
          code: 'immutable-field',
          error: 'Campi non modificabili dopo il pagamento: Paese, durata e importo restano quelli del prezzo bloccato',
          fields: attempted,
        },
        400,
        NO_CACHE_HEADERS
      );
    }
    const updated = {
      ...campaign,
      name: typeof body?.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 160) : campaign.name,
      targeting:
        body?.targeting && typeof body.targeting === 'object'
          ? { ...campaign.targeting, ...body.targeting }
          : campaign.targeting,
      updatedAt: new Date().toISOString(),
    };
    workerAdCampaigns.set(id, updated);
    await saveAdsRow(env, 'campaign', id, updated);
    return jsonResponse({ success: true, adjusted: true, reprice: false, campaign: updated }, 200, NO_CACHE_HEADERS);
  }

  if (pathname.startsWith('/api/ads/campaigns/')) {
    const segments = pathname.split('/');
    const id = segments[4] || '';
    const action = segments[5] || '';
    const existing = id ? workerAdCampaigns.get(id) : undefined;

    if (method === 'GET' && !action) {
      if (!existing) {
        return jsonResponse({ success: false, error: 'Campagna non trovata' }, 404, NO_CACHE_HEADERS);
      }
      return jsonResponse({ success: true, campaign: existing }, 200, NO_CACHE_HEADERS);
    }

    if ((method === 'PUT' || method === 'PATCH') && !action) {
      if (!existing) {
        return jsonResponse({ success: false, error: 'Campagna non trovata' }, 404, NO_CACHE_HEADERS);
      }
      const body = (await parseJsonBody(request)) || {};
      const campaign = {
        ...existing,
        ...body,
        id,
        advertiserId: existing.advertiserId,
        updatedAt: new Date().toISOString(),
      };
      workerAdCampaigns.set(id, campaign);
    await saveAdsRow(env, 'campaign', id, campaign);
      return jsonResponse({ success: true, campaign }, 200, NO_CACHE_HEADERS);
    }

    if (method === 'POST' && action === 'toggle') {
      const body = (await parseJsonBody(request)) || {};
      const status = String(body.status || '');
      if (!['active', 'paused'].includes(status)) {
        return jsonResponse(
          { success: false, error: 'Parametro "status" obbligatorio (active o paused)' },
          400,
          NO_CACHE_HEADERS
        );
      }
      if (!existing) {
        return jsonResponse({ success: false, error: 'Campagna non trovata' }, 404, NO_CACHE_HEADERS);
      }
      const campaign = { ...existing, status, updatedAt: new Date().toISOString() };
      workerAdCampaigns.set(id, campaign);
    await saveAdsRow(env, 'campaign', id, campaign);
      return jsonResponse({ success: true, campaign }, 200, NO_CACHE_HEADERS);
    }
  }

  if (method === 'GET' && pathname === '/api/ads/creatives') {
    const campaignId = url.searchParams.get('campaignId') || '';
    const creatives = Array.from(workerAdCreatives.values()).filter(
      (c) => !campaignId || c.campaignId === campaignId
    );
    return jsonResponse({ success: true, creatives, count: creatives.length }, 200, NO_CACHE_HEADERS);
  }

  if (method === 'POST' && pathname === '/api/ads/creatives') {
    const body = await parseJsonBody(request);
    if (!body?.type) {
      return jsonResponse({ success: false, error: 'Campo obbligatorio: type' }, 400, NO_CACHE_HEADERS);
    }
    const id = String(body.id || `crt_${Date.now()}_${randomHex(4)}`);
    const now = new Date().toISOString();
    const creative = {
      id,
      campaignId: body.campaignId ? String(body.campaignId) : null,
      advertiserId: String(body.advertiserId || request.headers.get('x-user-id') || ''),
      type: String(body.type),
      mediaUrl: body.mediaUrl ? String(body.mediaUrl) : null,
      headline: body.headline ? String(body.headline) : null,
      body: body.body ? String(body.body) : null,
      status: 'pending_review',
      createdAt: now,
      updatedAt: now,
    };
    workerAdCreatives.set(id, creative);
    await saveAdsRow(env, 'creative', id, creative);
    return jsonResponse({ success: true, creative }, 201, NO_CACHE_HEADERS);
  }

  if (pathname.startsWith('/api/ads/creatives/')) {
    const segments = pathname.split('/');
    const id = segments[4] || '';
    const action = segments[5] || '';
    const existing = id ? workerAdCreatives.get(id) : undefined;

    if (method === 'GET' && !action) {
      if (!existing) {
        return jsonResponse({ success: false, error: 'Creatività non trovata' }, 404, NO_CACHE_HEADERS);
      }
      return jsonResponse({ success: true, creative: existing }, 200, NO_CACHE_HEADERS);
    }

    if (method === 'POST' && action === 'review') {
      const body = (await parseJsonBody(request)) || {};
      if (typeof body.approved !== 'boolean') {
        return jsonResponse(
          { success: false, error: 'Parametro "approved" obbligatorio (boolean)' },
          400,
          NO_CACHE_HEADERS
        );
      }
      if (!existing) {
        return jsonResponse({ success: false, error: 'Creatività non trovata' }, 404, NO_CACHE_HEADERS);
      }
      const creative = {
        ...existing,
        status: body.approved ? 'approved' : 'rejected',
        rejectionReason: body.approved ? null : body.rejectionReason || null,
        reviewedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      workerAdCreatives.set(id, creative);
    await saveAdsRow(env, 'creative', id, creative);
      return jsonResponse({ success: true, creative }, 200, NO_CACHE_HEADERS);
    }
  }

  if (method === 'GET' && pathname === '/api/ads/stats') {
    const campaignId = url.searchParams.get('campaignId') || '';
    if (!campaignId) {
      return jsonResponse({ success: false, error: 'Parametro campaignId obbligatorio' }, 400, NO_CACHE_HEADERS);
    }
    return jsonResponse({ success: true, stats: readAdCounters(campaignId) }, 200, NO_CACHE_HEADERS);
  }

  if (method === 'GET' && pathname.startsWith('/api/ads/stats/')) {
    const campaignId = pathname.split('/')[4] || '';
    if (!campaignId) {
      return jsonResponse({ success: false, error: 'campaignId mancante' }, 400, NO_CACHE_HEADERS);
    }
    return jsonResponse({ success: true, stats: readAdCounters(campaignId) }, 200, NO_CACHE_HEADERS);
  }

  if (method === 'GET' && pathname === '/api/ads/reconciliation') {
    const campaigns = Array.from(workerAdCampaigns.values());
    const creatives = Array.from(workerAdCreatives.values());
    const counters = Array.from(workerAdCounters.values());
    const totals = counters.reduce(
      (acc, c) => ({
        impressions: acc.impressions + c.impressions,
        clicks: acc.clicks + c.clicks,
        views: acc.views + c.views,
      }),
      { impressions: 0, clicks: 0, views: 0 }
    );
    return jsonResponse(
      {
        success: true,
        report: {
          campaigns: campaigns.length,
          activeCampaigns: campaigns.filter((c) => c.status === 'active').length,
          creatives: creatives.length,
          approvedCreatives: creatives.filter((c) => c.status === 'approved').length,
          pendingReview: creatives.filter((c) => c.status === 'pending_review').length,
          ...totals,
          certifiedImpressions: workerAdImpressions.size,
          reconciledAt: new Date().toISOString(),
        },
      },
      200,
      NO_CACHE_HEADERS
    );
  }

  if (method === 'GET' && pathname.startsWith('/api/ads/history/')) {
    const userId = pathname.split('/')[4] || '';
    if (!userId) {
      return jsonResponse({ success: false, error: 'userId mancante' }, 400, NO_CACHE_HEADERS);
    }
    const items = Array.from(workerAdImpressions.values())
      .filter((item) => item.userId === userId)
      .sort((a, b) => b.at - a.at)
      .slice(0, 200);
    return jsonResponse(
      { success: true, history: { userId, items, count: items.length } },
      200,
      NO_CACHE_HEADERS
    );
  }

  if (method === 'POST' && pathname === '/api/ads/session/token') {
    const body = await parseJsonBody(request);
    const userId = String(body?.userId || '').trim();
    const campaignId = String(body?.campaignId || '').trim();
    if (!userId || !campaignId) {
      return jsonResponse(
        { success: false, error: 'Campi obbligatori: userId, campaignId' },
        400,
        NO_CACHE_HEADERS
      );
    }
    const secret = String(env.AD_SESSION_SECRET || '').trim();
    if (!secret) {
      return jsonResponse(
        {
          success: false,
          configured: false,
          error:
            'AD_SESSION_SECRET non configurata: le sessioni pubblicitarie firmate richiedono questo secret.',
        },
        503,
        NO_CACHE_HEADERS
      );
    }
    const ttlSeconds = Math.min(Math.max(Number(body?.ttlSeconds || 600), 60), 3600);
    const expiresAt = Date.now() + ttlSeconds * 1000;
    const payload = { userId, campaignId, expiresAt, nonce: crypto.randomUUID() };
    const token = await signAdSessionToken(payload, secret);
    return jsonResponse({ success: true, token, expiresAt }, 200, NO_CACHE_HEADERS);
  }

  if (method === 'POST' && pathname === '/api/ads/session/verify') {
    const body = await parseJsonBody(request);
    const token = String(body?.token || '').trim();
    if (!token) {
      return jsonResponse({ success: false, error: 'Campo obbligatorio: token' }, 400, NO_CACHE_HEADERS);
    }
    const secret = String(env.AD_SESSION_SECRET || '').trim();
    if (!secret) {
      return jsonResponse(
        {
          success: false,
          configured: false,
          error: 'AD_SESSION_SECRET non configurata: verifica sessioni non disponibile.',
        },
        503,
        NO_CACHE_HEADERS
      );
    }
    const verified = await verifyAdSessionToken(token, secret);
    return jsonResponse(verified, 200, NO_CACHE_HEADERS);
  }

  if (method === 'GET' && pathname === '/api/feed/ads') {
    const limit = Math.min(Math.max(Number(url.searchParams.get('limit') || 10), 1), 50);
    const activeIds = new Set(
      Array.from(workerAdCampaigns.values())
        .filter((c) => c.status === 'active')
        .map((c) => c.id)
    );
    const ads = Array.from(workerAdCreatives.values())
      .filter((c) => c.status === 'approved' && (!c.campaignId || activeIds.has(c.campaignId)))
      .slice(0, limit);
    return jsonResponse({ success: true, ads, count: ads.length }, 200, NO_CACHE_HEADERS);
  }

  if (method === 'POST' && pathname === '/api/impressions/certify') {
    const body = await parseJsonBody(request);
    const campaignId = String(body?.campaignId || '').trim();
    const userId = String(body?.userId || '').trim();
    const sessionToken = String(body?.sessionToken || '').trim();
    const idempotencyKey = String(body?.idempotencyKey || '').trim();
    const nonce = String(body?.nonce || '').trim();
    if (!campaignId || !userId || !sessionToken || !idempotencyKey || !nonce) {
      return jsonResponse(
        {
          success: false,
          error:
            'Campi obbligatori mancanti: campaignId, userId, sessionToken, nonce, idempotencyKey',
        },
        400,
        NO_CACHE_HEADERS
      );
    }
    const secret = String(env.AD_SESSION_SECRET || '').trim();
    if (!secret) {
      return jsonResponse(
        {
          success: false,
          configured: false,
          error: 'AD_SESSION_SECRET non configurata: certificazione impressioni non disponibile.',
        },
        503,
        NO_CACHE_HEADERS
      );
    }
    const verified = await verifyAdSessionToken(sessionToken, secret);
    if (!verified.valid) {
      return jsonResponse(
        { success: false, valid: false, error: verified.reason || 'Sessione non valida.' },
        403,
        NO_CACHE_HEADERS
      );
    }
    if (verified.campaignId && verified.campaignId !== campaignId) {
      return jsonResponse(
        { success: false, valid: false, error: 'Il token non appartiene a questa campagna.' },
        403,
        NO_CACHE_HEADERS
      );
    }
    // Lock persistito (D1 -> Firestore -> memoria): evita doppi conteggi
    // anche quando due istanze del Worker ricevono la stessa richiesta.
    const lock = await acquireIdempotencyLock(`ads_impression:${idempotencyKey}`, userId, env);
    if (!lock.acquired) {
      const existing = workerAdImpressions.get(idempotencyKey);
      return jsonResponse(
        {
          success: true,
          duplicate: true,
          impression: existing || { id: idempotencyKey },
          reward: 0,
          dedupScope: lock.scope,
        },
        200,
        NO_CACHE_HEADERS
      );
    }
    const impression = {
      id: idempotencyKey,
      campaignId,
      userId,
      nonce,
      at: Date.now(),
    };
    workerAdImpressions.set(idempotencyKey, impression);
    await saveAdsRow(env, 'impression', idempotencyKey, impression);
    const counters = incrementAdCounters(campaignId, 'impression', 1);
    await saveAdsRow(env, 'counter', campaignId, counters);
    return jsonResponse({ success: true, duplicate: false, impression, reward: 1, counters }, 201, NO_CACHE_HEADERS);
  }

  // ==================== Pi: ordini di pagamento firmati ====================
  if (method === 'POST' && pathname === '/api/pi/orders') {
    const body = await parseJsonBody(request);
    if (!body) {
      return jsonResponse({ success: false, error: 'Body JSON non valido' }, 400, NO_CACHE_HEADERS);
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
        NO_CACHE_HEADERS
      );
    }
    const caller = await verifyPiCaller(request, body);
    if (!caller.ok || !caller.uid) {
      return jsonResponse(
        { success: false, error: caller.error || 'Identità Pi non verificata' },
        caller.status || 401,
        NO_CACHE_HEADERS
      );
    }
    const amountPi = Number(body.amountPi);
    if (!Number.isFinite(amountPi) || amountPi <= 0 || amountPi > 1000) {
      return jsonResponse(
        { success: false, error: 'Importo ordine non valido (0 < amountPi <= 1000).' },
        400,
        NO_CACHE_HEADERS
      );
    }
    const metadata =
      body.metadata && typeof body.metadata === 'object' && !Array.isArray(body.metadata)
        ? (body.metadata as Record<string, unknown>)
        : {};
    const { orderId, payload } = await createPiOrderToken(apiKey, caller.uid, amountPi, metadata);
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
      NO_CACHE_HEADERS
    );
  }

  // ==================== Pi: riconciliazione A2U ====================
  if (method === 'POST' && pathname === '/api/pi/a2u/reconcile') {
    const body = await parseJsonBody(request);
    if (!body) {
      return jsonResponse({ success: false, error: 'Body JSON non valido' }, 400, NO_CACHE_HEADERS);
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
        NO_CACHE_HEADERS
      );
    }
    const paymentId = typeof body.paymentId === 'string' ? body.paymentId.trim() : '';
    if (!isValidPiIdentifier(paymentId)) {
      return jsonResponse(
        { success: false, code: 'INVALID_PAYMENT_ID', error: 'paymentId non valido.' },
        400,
        NO_CACHE_HEADERS
      );
    }
    const caller = await verifyPiCaller(request, body);
    if (!caller.ok || !caller.uid) {
      return jsonResponse(
        { success: false, error: caller.error || 'Identità Pi non verificata' },
        caller.status || 401,
        NO_CACHE_HEADERS
      );
    }
    const result = await reconcileA2uWithdrawal({
      apiKey,
      paymentId,
      uid: caller.uid,
      env,
    });
    return jsonResponse(result.body, result.status, NO_CACHE_HEADERS);
  }

  // ==================== Punto d'Incontro: proposta e conferma ====================
  const isHandshakePropose =
    pathname === '/api/punto-incontro/propose' || pathname === '/api/handshakes/propose';
  const isHandshakeConfirm =
    pathname === '/api/punto-incontro/confirm' || pathname === '/api/handshakes/confirm';

  if (method === 'POST' && isHandshakePropose) {
    const body = await parseJsonBody(request);
    if (!body) {
      return jsonResponse({ success: false, error: 'Body JSON non valido' }, 400, NO_CACHE_HEADERS);
    }
    const authUserId = resolveUserIdFromHeaders(request.headers);
    if (!authUserId) {
      return jsonResponse(
        { success: false, error: 'Autenticazione richiesta per proporre un punto d\'incontro.' },
        401,
        NO_CACHE_HEADERS
      );
    }
    const result = await createHandshake(
      {
        UPSTASH_REDIS_REST_URL: env.UPSTASH_REDIS_REST_URL,
        UPSTASH_REDIS_REST_TOKEN: env.UPSTASH_REDIS_REST_TOKEN,
      },
      {
        listingId: body.listingId,
        fromUserId: authUserId,
        toUserId: body.toUserId,
        message: body.message,
        pinCode: typeof body.pinCode === 'string' ? body.pinCode : undefined,
      }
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

  if (method === 'POST' && isHandshakeConfirm) {
    const body = await parseJsonBody(request);
    if (!body) {
      return jsonResponse({ success: false, error: 'Body JSON non valido' }, 400, NO_CACHE_HEADERS);
    }
    // La conferma usa solo l'identità autenticata: un userId nel body non è una prova.
    const authUserId = resolveUserIdFromHeaders(request.headers);
    if (!authUserId) {
      return jsonResponse(
        { success: false, error: 'Autenticazione richiesta per confermare un punto d\'incontro.' },
        401,
        NO_CACHE_HEADERS
      );
    }
    const result = await confirmHandshake(
      {
        UPSTASH_REDIS_REST_URL: env.UPSTASH_REDIS_REST_URL,
        UPSTASH_REDIS_REST_TOKEN: env.UPSTASH_REDIS_REST_TOKEN,
      },
      {
        handshakeId: body.handshakeId || body.id,
        userId: authUserId,
        pinCode: typeof body.pinCode === 'string' ? body.pinCode : undefined,
      }
    );
    if (result.error) {
      return jsonResponse({ success: false, error: result.error }, result.status, NO_CACHE_HEADERS);
    }
    return jsonResponse({ success: true, handshake: result.record }, result.status, NO_CACHE_HEADERS);
  }

  // ==================== Router di stoccaggio multi-spazio ====================
  if (method === 'GET' && pathname === '/api/storage/status') {
    return jsonResponse(
      { success: true, providers: storageAvailability(env) },
      200,
      NO_CACHE_HEADERS
    );
  }

  if (method === 'POST' && pathname === '/api/storage/upload') {
    const body = await parseJsonBody(request);
    const kind = String(body?.kind || '').trim().toLowerCase();
    if (kind !== 'image' && kind !== 'video' && kind !== 'audio') {
      return jsonResponse(
        { success: false, error: 'kind non valido: usa image, video o audio.' },
        400,
        NO_CACHE_HEADERS
      );
    }
    const base64 = typeof body?.data === 'string' ? body.data : '';
    const contentType = String(body?.contentType || '').trim() || 'application/octet-stream';
    if (!base64) {
      return jsonResponse(
        { success: false, error: 'Campo obbligatorio: data (base64).' },
        400,
        NO_CACHE_HEADERS
      );
    }
    const keepForRepeat = Boolean(body?.keepForRepeat);
    const planActive = body?.planActive === undefined ? keepForRepeat : Boolean(body.planActive);
    const expiresAt = typeof body?.expiresAt === 'number' ? body.expiresAt : null;
    if (!shouldKeepInCloud({ keepForRepeat, planActive, expiresAt })) {
      return jsonResponse(
        {
          success: false,
          provider: 'local',
          reason: 'conservazione-locale',
          error: 'Contenuto personale o campagna scaduta: resta sul dispositivo, nessun caricamento cloud.',
        },
        200,
        NO_CACHE_HEADERS
      );
    }

    let bytes: Uint8Array;
    try {
      const binary = atob(base64.includes(',') ? base64.split(',').pop() || '' : base64);
      bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    } catch {
      return jsonResponse({ success: false, error: 'Payload base64 non valido.' }, 400, NO_CACHE_HEADERS);
    }

    const estensione = (contentType.split('/')[1] || 'bin').replace(/[^a-zA-Z0-9]/g, '').slice(0, 8);
    const key = `${kind}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${estensione}`;
    const stored = await storeMedia(env, {
      kind: kind as StorageKind,
      bytes,
      contentType,
      key,
      keepForRepeat,
      campaignId: String(body?.campaignId || '').trim(),
      expiresAt,
    });
    if (!stored.success) {
      const stato = stored.reason === 'nessuno-spazio-configurato' ? 503 : 400;
      return jsonResponse(
        { success: false, error: stored.error, reason: stored.reason },
        stato,
        NO_CACHE_HEADERS
      );
    }

    const campaignId = String(body?.campaignId || '').trim();
    if (campaignId) {
      await storeAdAssetMetadata(env, {
        campaignId,
        kind: kind as StorageKind,
        provider: stored.provider || 'd1',
        url: stored.url || '',
        publicId: stored.publicId || '',
        bytes: stored.bytes || bytes.byteLength,
        expiresAt,
        keepForRepeat,
      });
    }

    return jsonResponse(
      {
        success: true,
        url: stored.url,
        provider: stored.provider,
        publicId: stored.publicId || null,
        bytes: stored.bytes || bytes.byteLength,
        fallback: Boolean(stored.fallback),
      },
      201,
      NO_CACHE_HEADERS
    );
  }

  if (method === 'POST' && pathname === '/api/storage/purge') {
    const body = await parseJsonBody(request);
    const assets = Array.isArray(body?.assets) ? body.assets : [];
    if (assets.length === 0) {
      return jsonResponse({ success: true, results: [] }, 200, NO_CACHE_HEADERS);
    }
    const results = await purgeMedia(
      env,
      assets.map((asset: any) => ({
        provider: String(asset?.provider || '') as StorageProvider,
        id: String(asset?.id || ''),
        kind: (asset?.kind as StorageKind) || 'image',
      }))
    );
    return jsonResponse({ success: true, results }, 200, NO_CACHE_HEADERS);
  }

  if (method === 'POST' && pathname === '/api/storage/sweep') {
    const esito = await sweepExpiredAdAssets(env);
    return jsonResponse(
      { success: true, checked: esito.checked, kept: esito.kept, purged: esito.purged },
      200,
      NO_CACHE_HEADERS
    );
  }

  if (pathname === '/api/catalogs/shops') {
    if (method === 'GET') {
      const risultato = await listCatalogRecords(env, 'shops', 200);
      return jsonResponse(
        { success: true, provider: risultato.provider, fallback: risultato.fallback, shops: risultato.records },
        200,
        NO_CACHE_HEADERS
      );
    }
    if (method === 'POST') {
      const body = await parseJsonBody(request);
      const shopId = String(body?.id || '').trim();
      if (!shopId) {
        return jsonResponse({ success: false, error: 'Campo obbligatorio: id.' }, 400, NO_CACHE_HEADERS);
      }
      const salvato = await storeCatalogRecord(env, 'shops', shopId, body);
      if (!salvato.success) {
        return jsonResponse(
          {
            success: false,
            provider: salvato.provider,
            fallback: true,
            error: salvato.error,
          },
          503,
          NO_CACHE_HEADERS
        );
      }
      return jsonResponse({ success: true, provider: salvato.provider, fallback: false }, 201, NO_CACHE_HEADERS);
    }
  }

  // ==================== Media: upload e lettura reali su D1 ====================
  if (method === 'POST' && pathname === '/api/uploads') {
    if (!env.DB) {
      return jsonResponse(
        {
          success: false,
          configured: false,
          error: 'Binding DB (D1) non configurato: upload media non disponibile.',
        },
        503,
        NO_CACHE_HEADERS
      );
    }
    const body = await parseJsonBody(request);
    const base64 = typeof body?.data === 'string' ? body.data : '';
    const contentType = typeof body?.contentType === 'string' ? body.contentType.trim() : '';
    if (!base64 || !contentType) {
      return jsonResponse(
        { success: false, error: 'Campi obbligatori: data (base64), contentType' },
        400,
        NO_CACHE_HEADERS
      );
    }
    let bytes: Uint8Array;
    try {
      const binary = atob(base64.includes(',') ? base64.split(',').pop() || '' : base64);
      bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    } catch {
      return jsonResponse({ success: false, error: 'Payload base64 non valido.' }, 400, NO_CACHE_HEADERS);
    }
    if (bytes.byteLength > MAX_MEDIA_BYTES) {
      return jsonResponse(
        { success: false, error: `File troppo grande (massimo ${MAX_MEDIA_BYTES} byte).` },
        413,
        NO_CACHE_HEADERS
      );
    }
    const id = `med_${Date.now()}_${randomHex(4)}`;
    const ownerId = resolveUserIdFromHeaders(request.headers) || undefined;
    const stored = await putMedia(env, { id, contentType, bytes, ownerId });
    if (!stored.ok) {
      return jsonResponse(
        { success: false, error: `Salvataggio media non riuscito (${stored.error}).` },
        502,
        NO_CACHE_HEADERS
      );
    }
    return jsonResponse(
      {
        success: true,
        media: { id, contentType, size: bytes.byteLength, publicUrl: `/api/media/${id}` },
      },
      201,
      NO_CACHE_HEADERS
    );
  }

  if (method === 'GET' && pathname.startsWith('/api/media/')) {
    const id = pathname.slice('/api/media/'.length);
    if (!id) {
      return jsonResponse({ success: false, error: 'id media mancante' }, 400, NO_CACHE_HEADERS);
    }
    const media = await getMedia(env, id);
    if (!media) {
      return jsonResponse({ success: false, error: 'Media non trovato' }, 404, NO_CACHE_HEADERS);
    }
    return new Response(media.bytes, {
      status: 200,
      headers: {
        'Content-Type': media.contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  }

  // Il vecchio presign restituiva un URL che non esisteva: ora dichiara il vero endpoint.
  if (method === 'POST' && pathname === '/api/uploads/presign') {
    if (!env.DB) {
      return jsonResponse(
        {
          success: false,
          configured: false,
          error: 'Binding DB (D1) non configurato: nessun upload disponibile.',
        },
        503,
        NO_CACHE_HEADERS
      );
    }
    const body = await parseJsonBody(request);
    return jsonResponse(
      {
        success: true,
        uploadUrl: '/api/uploads',
        method: 'POST',
        encoding: 'base64-json',
        maxSizeBytes: MAX_MEDIA_BYTES,
        contentTypeHint: typeof body?.contentType === 'string' ? body.contentType : null,
      },
      200,
      NO_CACHE_HEADERS
    );
  }

  // 1. GET /api/health
  if (method === 'POST' && pathname === '/api/pi/identity') {
    const body = await parseJsonBody(request);
    const accessToken = extractBearerToken(request, body);
    if (!accessToken) {
      return jsonResponse(
        {
          success: false,
          piAccountAuthenticated: false,
          kycAttestationStatus: 'non_verificato_preview',
          error: 'accessToken Pi Pioneer obbligatorio.',
        },
        401,
        NO_CACHE_HEADERS,
        piCors.headers
      );
    }

    try {
      const meRes = await fetch(`${PI_API_BASE}/me`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${accessToken}` },
        redirect: 'error',
      });
      if (!meRes.ok) {
        return jsonResponse(
          {
            success: false,
            piAccountAuthenticated: false,
            kycAttestationStatus: 'non_verificato_preview',
            error: 'Token Pi Pioneer non valido o scaduto (/v2/me).',
          },
          401,
          NO_CACHE_HEADERS,
          piCors.headers
        );
      }
      const meData: any = await meRes.json().catch(() => ({}));
      if (!meData?.uid) {
        return jsonResponse(
          {
            success: false,
            piAccountAuthenticated: false,
            kycAttestationStatus: 'non_verificato_preview',
            error: 'Risposta /v2/me priva di uid valido.',
          },
          401,
          NO_CACHE_HEADERS,
          piCors.headers
        );
      }

      const firebaseUid = normalizePiFirebaseUid(meData.uid);
      const hasKycClaim =
        meData?.kyc_verified === true || meData?.credentials?.kyc === true;
      const kycAttestationStatus = hasKycClaim
        ? 'verificato_pi_api'
        : 'non_disponibile_via_api';

      return jsonResponse(
        {
          success: true,
          piUid: String(meData.uid),
          firebaseUid,
          username: String(meData.username || '@pioneer'),
          piAccountAuthenticated: true,
          kycAttestationStatus,
          kycExplanation: hasKycClaim
            ? 'Attestazione KYC confermata esplicitamente dalla risposta Pi API.'
            : 'Account Pi autenticato su /v2/me (uid + username). L’attestazione KYC documentale non è esposta dalle API pubbliche standard /v2/me e non viene simulata.',
        },
        200,
        NO_CACHE_HEADERS,
        piCors.headers
      );
    } catch (err: any) {
      return jsonResponse(
        {
          success: false,
          piAccountAuthenticated: false,
          error: err?.message || 'Errore verifica identità Pi',
        },
        502,
        NO_CACHE_HEADERS,
        piCors.headers
      );
    }
  }

  if (method === 'POST' && pathname === '/api/pi/plans/verify') {
    const body = await parseJsonBody(request);
    if (!body) {
      return jsonResponse(
        { success: false, verified: false, error: 'Body JSON non valido' },
        400,
        NO_CACHE_HEADERS,
        piCors.headers
      );
    }

    const planPrices: Record<string, number> = { BASE: 5, VIP: 25, PREMIUM: 50 };
    const planId = String(body.planId || '').toUpperCase().trim();
    const expectedPricePi = planPrices[planId];
    if (!expectedPricePi) {
      return jsonResponse(
        {
          success: false,
          verified: false,
          error: 'Piano commerciale non valido (ammessi: BASE, VIP, PREMIUM).',
        },
        400,
        NO_CACHE_HEADERS,
        piCors.headers
      );
    }

    if (body.expectedAmountPi !== undefined && Number(body.expectedAmountPi) !== expectedPricePi) {
      return jsonResponse(
        {
          success: false,
          verified: false,
          error: `Importo non coerente con il listino ufficiale per il piano ${planId} (${expectedPricePi} π).`,
        },
        400,
        NO_CACHE_HEADERS,
        piCors.headers
      );
    }

    const paymentId = typeof body.paymentId === 'string' ? body.paymentId.trim() : '';
    const txid = typeof body.txid === 'string' ? body.txid.trim() : '';
    if (!isValidPiIdentifier(paymentId) || !isValidPiIdentifier(txid)) {
      return jsonResponse(
        {
          success: false,
          verified: false,
          error: 'paymentId e txid validi obbligatori per verificare l’attivazione del piano.',
        },
        400,
        NO_CACHE_HEADERS,
        piCors.headers
      );
    }

    const apiKey = getConfiguredPiApiKey(env);
    if (!apiKey) {
      return jsonResponse(
        {
          success: false,
          verified: false,
          mode: 'unconfigured',
          error:
            'PI_API_KEY non configurata sul server: verifica pagamento reale non eseguibile.',
        },
        503,
        NO_CACHE_HEADERS,
        piCors.headers
      );
    }

    try {
      const upstream = await fetch(
        `${PI_API_BASE}/payments/${encodeURIComponent(paymentId)}`,
        {
          method: 'GET',
          headers: { Authorization: `Key ${apiKey}` },
          redirect: 'error',
        }
      );
      const paymentData: any = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        return jsonResponse(
          {
            success: false,
            verified: false,
            error: paymentData?.message || `Pi API HTTP ${upstream.status}`,
          },
          upstream.status,
          NO_CACHE_HEADERS,
          piCors.headers
        );
      }

      const settledAmount = Number(paymentData?.amount ?? 0);
      const isCompleted = Boolean(
        paymentData?.status?.developer_completed || paymentData?.transaction?.txid
      );
      if (!isCompleted || settledAmount < expectedPricePi) {
        return jsonResponse(
          {
            success: false,
            verified: false,
            error: `Pagamento non completato o importo inferiore (${settledAmount} π < ${expectedPricePi} π).`,
          },
          409,
          NO_CACHE_HEADERS,
          piCors.headers
        );
      }

      return jsonResponse(
        {
          success: true,
          verified: true,
          planId,
          amountPi: settledAmount,
          paymentId,
          txid,
          verifiedAt: new Date().toISOString(),
        },
        200,
        NO_CACHE_HEADERS,
        piCors.headers
      );
    } catch (err: any) {
      return jsonResponse(
        {
          success: false,
          verified: false,
          error: err?.message || 'Errore verifica pagamento piano su Pi Network',
        },
        502,
        NO_CACHE_HEADERS,
        piCors.headers
      );
    }
  }

  // Attivazione piano: verifica live del pagamento + scrittura admin di
  // user_entitlements e plan_purchases (il client non può più farlo).
  if (method === 'POST' && pathname === '/api/plans/activate') {
    const body = await parseJsonBody(request);
    if (!body) {
      return jsonResponse(
        { success: false, error: 'Body JSON non valido' },
        400,
        NO_CACHE_HEADERS,
        piCors.headers
      );
    }

    const result = await activateCommercialPlan(
      {
        planId: body.planId,
        paymentId: body.paymentId,
        txid: body.txid,
        accessToken: extractBearerToken(request, body),
      },
      env
    );
    return jsonResponse(result.body, result.status, NO_CACHE_HEADERS, piCors.headers);
  }

  // Conferma ritiro: PIN/QR validato sul documento dell'ordine, scrittura admin.
  if (method === 'POST' && pathname === '/api/orders/confirm') {
    const body = await parseJsonBody(request);
    if (!body) {
      return jsonResponse(
        { success: false, error: 'Body JSON non valido' },
        400,
        NO_CACHE_HEADERS,
        piCors.headers
      );
    }

    const result = await confirmOrderPickup(
      {
        orderId: body.orderId,
        code: body.code ?? body.qrCode ?? body.pinCode,
        txid: body.txid,
        accessToken: extractBearerToken(request, body),
      },
      env
    );
    return jsonResponse(result.body, result.status, NO_CACHE_HEADERS, piCors.headers);
  }

  if (method === 'POST' && pathname === '/api/merchant/ai') {
    const body = await parseJsonBody(request);
    if (!body || typeof body.draft !== 'object' || body.draft === null) {
      return jsonResponse(
        { success: false, error: 'Campo obbligatorio: draft (oggetto con i dati del venditore).' },
        400,
        NO_CACHE_HEADERS
      );
    }
    const result = await runMerchantAi(
      body.draft,
      body.context && typeof body.context === 'object' ? body.context : {},
      env
    );
    return jsonResponse(result, 200, NO_CACHE_HEADERS);
  }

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
      },
      200,
      NO_CACHE_HEADERS
    );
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
      const meRes = await fetch(`${PI_API_BASE}/me`, {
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
      const upstream = await fetch(RAINVIEWER_MAPS_URL, { redirect: 'error' });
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
      const upstream = await fetch(targetUrl, { redirect: 'error' });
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

  // 2b. GET /api/weather/metno (MET Norway Locationforecast 2.0, proxy server-side)
  if (method === 'GET' && pathname === '/api/weather/metno') {
    const lat = Number(url.searchParams.get('lat'));
    const lng = Number(url.searchParams.get('lng') ?? url.searchParams.get('lon'));
    if (!isValidCoordinates(lat, lng)) {
      return jsonResponse({ error: 'Coordinate lat/lng non valide' }, 400);
    }

    const roundLat = Number(lat.toFixed(4));
    const roundLng = Number(lng.toFixed(4));

    return respondWithEdgeCache(
      `https://h2w-edge-cache.internal/weather/metno?lat=${roundLat}&lng=${roundLng}`,
      async () => {
        try {
          const upstream = await fetch(
            `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${roundLat}&lon=${roundLng}`,
            {
              headers: { 'User-Agent': METNO_USER_AGENT, Accept: 'application/json' },
              redirect: 'error',
              signal: AbortSignal.timeout(9000),
            }
          );
          if (!upstream.ok) {
            return jsonResponse({ error: `MET Norway HTTP ${upstream.status}` }, upstream.status);
          }

          const json: any = await upstream.json();
          const rawSeries = Array.isArray(json?.properties?.timeseries) ? json.properties.timeseries : [];
          const instant = rawSeries[0]?.data?.instant?.details || {};
          const next1h = rawSeries[0]?.data?.next_1_hours || {};
          const next6h = rawSeries[0]?.data?.next_6_hours || {};

          const temp = typeof instant.air_temperature === 'number' ? instant.air_temperature : null;
          const windSpeed = typeof instant.wind_speed === 'number' ? instant.wind_speed : null;
          const windDir = typeof instant.wind_from_direction === 'number' ? instant.wind_from_direction : null;
          const precip1h =
            typeof next1h?.details?.precipitation_amount === 'number' ? next1h.details.precipitation_amount : 0;
          const precipProb =
            typeof next1h?.details?.probability_of_precipitation === 'number'
              ? next1h.details.probability_of_precipitation
              : typeof next6h?.details?.probability_of_precipitation === 'number'
              ? next6h.details.probability_of_precipitation
              : null;
          const precipitationType = precip1h > 0 && temp !== null ? (temp <= 1.5 ? 'snow' : 'rain') : 'none';
          const symbolCode = next1h?.summary?.symbol_code || next6h?.summary?.symbol_code || 'clearsky_day';

          const payload = {
            source: 'MET Norway Locationforecast 2.0 (CC BY 4.0)',
            coordinates: { lat: roundLat, lng: roundLng },
            temperature: temp !== null ? Math.round(temp * 10) / 10 : null,
            humidity: typeof instant.relative_humidity === 'number' ? Math.round(instant.relative_humidity) : null,
            pressure:
              typeof instant.air_pressure_at_sea_level === 'number'
                ? Math.round(instant.air_pressure_at_sea_level)
                : null,
            cloudCover: typeof instant.cloud_area_fraction === 'number' ? Math.round(instant.cloud_area_fraction) : null,
            windSpeedKmh: windSpeed !== null ? Math.round(windSpeed * 3.6 * 10) / 10 : null,
            windDirectionDeg: windDir !== null ? Math.round(windDir) : null,
            precipitationMm: precip1h,
            precipitationProbability: precipProb,
            precipitationType,
            symbolCode,
            isDay: !symbolCode.includes('_night'),
            timeseries: rawSeries.map((t: any) => ({
              time: t.time,
              temperature: t?.data?.instant?.details?.air_temperature ?? null,
              humidity: t?.data?.instant?.details?.relative_humidity ?? null,
              pressure: t?.data?.instant?.details?.air_pressure_at_sea_level ?? null,
              cloudCover: t?.data?.instant?.details?.cloud_area_fraction ?? null,
              precipitation:
                t?.data?.next_1_hours?.details?.precipitation_amount ??
                t?.data?.next_6_hours?.details?.precipitation_amount ??
                0,
              probabilityOfPrecipitation:
                t?.data?.next_1_hours?.details?.probability_of_precipitation ??
                t?.data?.next_6_hours?.details?.probability_of_precipitation ??
                null,
              windSpeed: t?.data?.instant?.details?.wind_speed ?? null,
              windDirectionDeg: t?.data?.instant?.details?.wind_from_direction ?? null,
              symbolCode:
                t?.data?.next_1_hours?.summary?.symbol_code ||
                t?.data?.next_6_hours?.summary?.symbol_code ||
                'clearsky_day',
            })),
            lastUpdated: new Date().toISOString(),
          };

          return jsonResponse(payload, 200, { 'Cache-Control': 'public, max-age=1200' });
        } catch (err: any) {
          return jsonResponse({ error: err?.message || 'Errore upstream MET Norway' }, 502);
        }
      },
      ctx
    );
  }

  // 2c. GET /api/weather/metno-ocean (MET Norway Oceanforecast 2.0)
  if (method === 'GET' && pathname === '/api/weather/metno-ocean') {
    const lat = Number(url.searchParams.get('lat'));
    const lng = Number(url.searchParams.get('lng') ?? url.searchParams.get('lon'));
    if (!isValidCoordinates(lat, lng)) {
      return jsonResponse({ error: 'Coordinate non valide per MET Norway Oceanforecast' }, 400);
    }

    const roundLat = Number(lat.toFixed(4));
    const roundLng = Number(lng.toFixed(4));

    return respondWithEdgeCache(
      `https://h2w-edge-cache.internal/weather/metno-ocean?lat=${roundLat}&lng=${roundLng}`,
      async () => {
        try {
          const upstream = await fetch(
            `https://api.met.no/weatherapi/oceanforecast/2.0/complete?lat=${roundLat}&lon=${roundLng}`,
            {
              headers: { 'User-Agent': METNO_USER_AGENT, Accept: 'application/json' },
              redirect: 'error',
              signal: AbortSignal.timeout(9000),
            }
          );

          if (upstream.status === 422) {
            return jsonResponse(
              {
                isCoastal: false,
                source: 'MET Norway Oceanforecast 2.0 (CC BY 4.0)',
                waveHeightMeters: null,
                waveDirectionDeg: null,
                seaWaterTemperature: null,
                seaState: { label: 'Entroterra / Fuori griglia marina', badge: 'N/D', level: 0 },
                note: "Località nell'entroterra o fuori dalla griglia oceanica coperta da MET Norway.",
                lastUpdated: new Date().toISOString(),
              },
              200,
              { 'Cache-Control': 'public, max-age=1200' }
            );
          }

          if (!upstream.ok) {
            return jsonResponse({ error: `MET Norway Ocean HTTP ${upstream.status}` }, upstream.status);
          }

          const json: any = await upstream.json();
          const details = json?.properties?.timeseries?.[0]?.data?.instant?.details || {};
          const waveHeight = typeof details.sea_surface_wave_height === 'number' ? details.sea_surface_wave_height : null;
          const waveDir =
            typeof details.sea_surface_wave_from_direction === 'number' ? details.sea_surface_wave_from_direction : null;
          const waterTemp = typeof details.sea_water_temperature === 'number' ? details.sea_water_temperature : null;

          const payload = {
            isCoastal: waveHeight !== null || waterTemp !== null,
            source: 'MET Norway Oceanforecast 2.0 (CC BY 4.0)',
            waveHeightMeters: waveHeight !== null ? Math.round(waveHeight * 100) / 100 : null,
            waveDirectionDeg: waveDir !== null ? Math.round(waveDir) : null,
            seaWaterTemperature: waterTemp !== null ? Math.round(waterTemp * 10) / 10 : null,
            seaState:
              waveHeight === null
                ? { label: 'Non rilevato', badge: 'N/D', level: 0 }
                : waveHeight < 0.2
                ? { label: 'Calmo / Piatto', badge: 'Forza 0', level: 0 }
                : waveHeight < 0.6
                ? { label: 'Quasi Calmo / Increspato', badge: 'Forza 1-2', level: 1 }
                : waveHeight < 1.25
                ? { label: 'Poco Mosso', badge: 'Forza 3', level: 2 }
                : waveHeight < 2.5
                ? { label: 'Mosso', badge: 'Forza 4', level: 3 }
                : { label: 'Molto Mosso / Agitato', badge: 'Forza 5+', level: 4 },
            lastUpdated: new Date().toISOString(),
          };

          return jsonResponse(payload, 200, { 'Cache-Control': 'public, max-age=1200' });
        } catch (err: any) {
          return jsonResponse({ error: err?.message || 'Errore upstream MET Norway Ocean' }, 502);
        }
      },
      ctx
    );
  }

  // 2d. GET /api/weather/dwd-radar (timeline frame precipitazioni DWD)
  if (method === 'GET' && pathname === '/api/weather/dwd-radar') {
    return respondWithEdgeCache(
      'https://h2w-edge-cache.internal/weather/dwd-radar',
      async () => {
        const now = Date.now();
        const baseTime = Math.floor(now / (10 * 60 * 1000)) * (10 * 60 * 1000);
        const frames: any[] = [];
        for (let i = 6; i >= 0; i -= 1) {
          const timeMs = baseTime - i * 10 * 60 * 1000;
          frames.push({
            time: new Date(timeMs).toISOString(),
            timestamp: timeMs,
            isNowcast: false,
            label: i === 0 ? 'Adesso' : `${i * 10} min fa`,
            wmsLayer: 'dwd:Niederschlagsradar',
          });
        }
        frames.push({
          time: new Date(baseTime + 30 * 60 * 1000).toISOString(),
          timestamp: baseTime + 30 * 60 * 1000,
          isNowcast: true,
          label: '+30 min Nowcast',
          wmsLayer: 'dwd:RADOLAN-RY',
        });

        return jsonResponse(
          {
            source: 'DWD Deutscher Wetterdienst Open Data',
            generated: new Date().toISOString(),
            wmsBaseUrl: 'https://maps.dwd.de/geoserver/dwd/wms',
            frames,
            legend: {
              rainColor: '#00c3ff',
              heavyRainColor: '#ff0055',
              snowColor: '#b366ff',
              opacity: 0.65,
            },
          },
          200,
          { 'Cache-Control': 'public, max-age=180' }
        );
      },
      ctx
    );
  }

  // 2e. GET /api/weather/dwd-radar/tile (proxy WMS con validazione magic byte)
  if (method === 'GET' && pathname === '/api/weather/dwd-radar/tile') {
    const rawLayer = (url.searchParams.get('layers') || 'dwd:Niederschlagsradar').trim();
    const layerMap: Record<string, string> = {
      'dwd:Niederschlagsradar': 'dwd:Niederschlagsradar',
      'dwd:RADOLAN-RY': 'dwd:RADOLAN-RY',
      'dwd:Radarfilm_Aktuell': 'dwd:Niederschlagsradar',
      'dwd:FX-Produkt': 'dwd:Niederschlagsradar',
    };
    const safeLayer = layerMap[rawLayer] || 'dwd:Niederschlagsradar';

    const rawBbox = url.searchParams.get('bbox') || '';
    const bboxParts = rawBbox.split(',').map((v) => Number(v.trim()));
    if (bboxParts.length !== 4 || bboxParts.some((n) => !Number.isFinite(n))) {
      return jsonResponse({ error: 'Parametro bbox non valido per tile DWD.' }, 400);
    }

    const reqWidth = Math.min(512, Math.max(64, Number(url.searchParams.get('width')) || 256));
    const reqHeight = Math.min(512, Math.max(64, Number(url.searchParams.get('height')) || 256));

    return respondWithEdgeCache(
      `https://h2w-edge-cache.internal/weather/dwd-radar/tile?layer=${encodeURIComponent(
        safeLayer
      )}&bbox=${bboxParts.join(',')}&w=${reqWidth}&h=${reqHeight}`,
      async () => {
        try {
          const targetUrl = `https://maps.dwd.de/geoserver/dwd/wms?service=WMS&version=1.3.0&request=GetMap&layers=${encodeURIComponent(
            safeLayer
          )}&styles=&format=image/png&transparent=true&crs=EPSG:3857&width=${reqWidth}&height=${reqHeight}&bbox=${bboxParts.join(
            ','
          )}`;
          const upstream = await fetch(targetUrl, { redirect: 'error', signal: AbortSignal.timeout(7000) });
          const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
          if (upstream.ok && contentType.startsWith('image/')) {
            const bytes = new Uint8Array(await upstream.arrayBuffer());
            if (isValidRasterImageBytes(bytes)) {
              return new Response(bytes, {
                status: 200,
                headers: {
                  'Content-Type': contentType,
                  'Cache-Control': 'public, max-age=180',
                  ...PUBLIC_CORS_HEADERS,
                },
              });
            }
          }
        } catch {
          // fallback trasparente: evita ServiceExceptionReport XML su createImageBitmap
        }

        return new Response(transparentPngBytes(), {
          status: 200,
          headers: {
            'Content-Type': 'image/png',
            'Cache-Control': 'public, max-age=60',
            ...PUBLIC_CORS_HEADERS,
          },
        });
      },
      ctx
    );
  }

  // 2f. GET /api/weather/metalerts (MET Norway MetAlerts 2.0 / CAP)
  if (method === 'GET' && pathname === '/api/weather/metalerts') {
    const hasLat = url.searchParams.has('lat');
    const hasLng = url.searchParams.has('lng') || url.searchParams.has('lon');
    const lat = Number(url.searchParams.get('lat'));
    const lng = Number(url.searchParams.get('lng') ?? url.searchParams.get('lon'));
    const rawRadius = Number(url.searchParams.get('radiusKm'));
    const radiusKm = Number.isFinite(rawRadius) ? Math.min(800, Math.max(20, rawRadius)) : 180;

    if ((hasLat || hasLng) && !isValidCoordinates(lat, lng)) {
      return jsonResponse({ error: 'Coordinate lat/lng non valide per MetAlerts.' }, 400);
    }

    const cache = getDefaultCache();
    const cacheKey = new Request('https://h2w-edge-cache.internal/weather/metalerts/current.json', {
      method: 'GET',
    });
    let features: any[] | null = null;

    if (cache) {
      const cached = await cache.match(cacheKey);
      if (cached) {
        const data: any = await cached.json().catch(() => null);
        if (Array.isArray(data?.features)) features = data.features;
      }
    }

    if (!features) {
      try {
        const upstream = await fetch('https://api.met.no/weatherapi/metalerts/2.0/current.json?lang=en', {
          headers: { 'User-Agent': METNO_USER_AGENT, Accept: 'application/json' },
          redirect: 'error',
          signal: AbortSignal.timeout(9000),
        });
        if (!upstream.ok) {
          return jsonResponse(
            { source: 'MET Norway MetAlerts 2.0 (CAP)', alerts: [], error: `MetAlerts HTTP ${upstream.status}` },
            200,
            { 'Cache-Control': 'public, max-age=60' }
          );
        }
        const raw: any = await upstream.json();
        features = Array.isArray(raw?.features) ? raw.features : [];
        if (cache) {
          const putPromise = cache.put(
            cacheKey,
            jsonResponse({ features }, 200, { 'Cache-Control': 'public, max-age=600' })
          );
          if (ctx?.waitUntil) {
            ctx.waitUntil(putPromise);
          } else {
            await putPromise;
          }
        }
      } catch (err: any) {
        return jsonResponse(
          {
            source: 'MET Norway MetAlerts 2.0 (CAP)',
            alerts: [],
            error: err?.message || 'Errore upstream MET Norway MetAlerts',
          },
          502
        );
      }
    }

    const matched =
      hasLat && hasLng
        ? features.filter((f) => pointMatchesGeometry(lat, lng, f?.geometry, radiusKm))
        : features.slice(0, 25);

    const alerts = matched.slice(0, 15).map((f: any) => {
      const p = f?.properties || {};
      const center = getGeometryCenter(f?.geometry);
      return {
        id: String(p.id || f?.id || ''),
        event: String(p.event || p.eventAwarenessName || 'Allerta meteo'),
        title: String(p.title || p.eventAwarenessName || p.event || 'Allerta ufficiale'),
        area: String(p.area || ''),
        severity: String(p.severity || 'Moderate'),
        certainty: String(p.certainty || ''),
        awarenessLevel: String(p.awareness_level || ''),
        color: String(p.riskMatrixColor || 'Yellow'),
        description: String(p.description || ''),
        instruction: String(p.instruction || ''),
        onset: String(f?.when?.interval?.[0] || ''),
        expires: String(f?.when?.interval?.[1] || ''),
        lat: center?.lat ?? null,
        lng: center?.lng ?? null,
        geometry: f?.geometry || null,
      };
    });

    return jsonResponse(
      {
        source: 'MET Norway MetAlerts 2.0 (CAP)',
        totalActive: features.length,
        filtered: hasLat && hasLng,
        alerts,
        lastUpdated: new Date().toISOString(),
      },
      200,
      { 'Cache-Control': 'public, max-age=300' }
    );
  }

  // 3b. GET /api/webcams/nearby (Windy Webcams API v3 proxy)
  if (method === 'GET' && pathname === '/api/webcams/nearby') {
    const lat = Number(url.searchParams.get('lat'));
    const lng = Number(url.searchParams.get('lng'));
    const radiusParam = url.searchParams.get('radius');
    const rawRadius = radiusParam !== null ? Number(radiusParam) : 35;

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180 ||
      (lat === 0 && lng === 0)
    ) {
      return jsonResponse({ error: 'Coordinate lat/lng non valide per webcam nearby.' }, 400);
    }
    const radiusKm = Number.isFinite(rawRadius) ? Math.min(100, Math.max(1, Math.round(rawRadius))) : 35;

    const windyKey = typeof env?.WINDY_WEBCAMS_API_KEY === 'string' ? env.WINDY_WEBCAMS_API_KEY.trim() : '';
    if (!windyKey || windyKey === 'PLACEHOLDER' || windyKey === 'MY_WINDY_API_KEY') {
      return jsonResponse(
        {
          configured: false,
          source: 'Windy Webcams API v3',
          webcams: [],
          message: 'WINDY_WEBCAMS_API_KEY non configurata sul server: integrazione pronta, nessun costo attivo.',
        },
        200
      );
    }

    const windyUrl = `https://api.windy.com/webcams/api/v3/webcams?nearby=${encodeURIComponent(
      `${lat.toFixed(4)},${lng.toFixed(4)},${radiusKm}`
    )}&include=images,location,player,urls&limit=12`;

    const cache = getDefaultCache();
    const cacheKey = new Request(windyUrl, { method: 'GET' });
    if (cache) {
      const cached = await cache.match(cacheKey);
      if (cached) {
        const clonedHeaders = new Headers(cached.headers);
        Object.entries(PUBLIC_CORS_HEADERS).forEach(([k, v]) => clonedHeaders.set(k, v));
        return new Response(cached.body, { status: cached.status, headers: clonedHeaders });
      }
    }

    try {
      const upstream = await fetch(windyUrl, {
        method: 'GET',
        headers: {
          'x-windy-api-key': windyKey,
          Accept: 'application/json',
        },
        redirect: 'error',
      });
      if (!upstream.ok) {
        return jsonResponse(
          {
            configured: true,
            source: 'Windy Webcams API v3',
            webcams: [],
            error: `Windy Webcams HTTP ${upstream.status}`,
          },
          upstream.status
        );
      }
      const rawJson: any = await upstream.json().catch(() => ({}));
      const rawList = Array.isArray(rawJson?.webcams) ? rawJson.webcams : [];
      const webcams = rawList
        .map((w: any) => {
          const wLat = Number(w?.location?.latitude);
          const wLng = Number(w?.location?.longitude);
          const previewImageUrl =
            w?.images?.current?.preview || w?.images?.daylight?.preview || w?.images?.current?.thumbnail || '';
          if (!previewImageUrl || !Number.isFinite(wLat) || !Number.isFinite(wLng) || (wLat === 0 && wLng === 0)) {
            return null;
          }
          return {
            id: String(w.webcamId ?? w.id ?? ''),
            title: String(w.title || 'Webcam Live'),
            status: String(w.status || 'active'),
            lat: wLat,
            lng: wLng,
            city: String(w?.location?.city || ''),
            region: String(w?.location?.region || ''),
            country: String(w?.location?.country || ''),
            previewImageUrl: String(previewImageUrl),
            playerUrl: typeof w?.player?.day === 'string' ? w.player.day : typeof w?.player?.live === 'string' ? w.player.live : null,
            windyPageUrl: String(w?.urls?.detail || `https://www.windy.com/webcams/${encodeURIComponent(String(w.webcamId ?? ''))}`),
            lastUpdatedIso: w?.lastUpdatedOn ? String(w.lastUpdatedOn) : null,
          };
        })
        .filter(Boolean);

      const response = jsonResponse(
        { configured: true, source: 'Windy Webcams API v3', webcams },
        200,
        { 'Cache-Control': 'public, max-age=300' }
      );
      if (cache) {
        const putPromise = cache.put(cacheKey, response.clone());
        if (ctx?.waitUntil) ctx.waitUntil(putPromise);
        else await putPromise;
      }
      return response;
    } catch (err: any) {
      return jsonResponse(
        {
          configured: true,
          source: 'Windy Webcams API v3',
          webcams: [],
          error: err?.message || 'Errore proxy Windy Webcams',
        },
        502
      );
    }
  }

  // 3d. POST /api/osm/overpass (OpenStreetMap Overpass Proxy con cache 5 min e deduplicazione)
  if (method === 'POST' && pathname === '/api/osm/overpass') {
    const body = await parseJsonBody(request);
    if (!body) {
      return jsonResponse({ error: 'Body JSON non valido' }, 400);
    }
    const rawQuery = typeof body.query === 'string' ? body.query.trim() : '';
    if (!rawQuery || rawQuery.length > 2048 || !rawQuery.includes('[out:json]')) {
      return jsonResponse({ error: 'Query Overpass [out:json] non valida' }, 400);
    }

    const now = Date.now();
    const cached = workerOverpassCache.get(rawQuery);
    if (cached && now - cached.timestamp < OVERPASS_CACHE_TTL_MS) {
      return jsonResponse(cached.data, 200, { 'Cache-Control': 'public, max-age=300' });
    }

    let pending = workerOverpassInFlight.get(rawQuery);
    if (!pending) {
      pending = (async () => {
        const mirrors = [
          'https://overpass.openstreetmap.fr/api/interpreter',
          'https://overpass-api.de/api/interpreter',
          'https://overpass.private.coffee/api/interpreter',
        ];
        let lastErr = 'Overpass mirror non raggiungibile';
        for (const mirror of mirrors) {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 9000);
          try {
            const upstream = await fetch(mirror, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                Accept: 'application/json',
                'User-Agent': 'HAVE2WANT-PLUS/1.0 (https://have2want.app)',
              },
              body: `data=${encodeURIComponent(rawQuery)}`,
              signal: controller.signal,
              redirect: 'error',
            });
            clearTimeout(timer);
            if (!upstream.ok) {
              lastErr = `Overpass HTTP ${upstream.status}`;
              continue;
            }
            const data = await upstream.json();
            workerOverpassCache.set(rawQuery, { data, timestamp: Date.now() });
            return data;
          } catch (err: any) {
            clearTimeout(timer);
            lastErr = err?.name === 'AbortError' ? 'Timeout Overpass API' : err?.message || lastErr;
          }
        }
        throw new Error(lastErr);
      })();
      workerOverpassInFlight.set(rawQuery, pending);
    }

    try {
      const data = await pending;
      return jsonResponse(data, 200, { 'Cache-Control': 'public, max-age=300' });
    } catch (err: any) {
      return jsonResponse({ error: err?.message || 'Errore proxy Overpass OSM' }, 502);
    } finally {
      workerOverpassInFlight.delete(rawQuery);
    }
  }

  // 4. GET /api/pi/config
  if (method === 'GET' && pathname === '/api/pi/config') {
    const apiKey = getConfiguredPiApiKey(env);
    const a2uReadiness = getA2uSigningReadiness(env);
    return jsonResponse(
      {
        sandbox: isSandboxMode(env),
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

  // 5. POST /api/pi/approve
  if (method === 'POST' && pathname === '/api/pi/approve') {
    const body = await parseJsonBody(request);
    if (!body) {
      return jsonResponse({ success: false, approved: false, error: 'Body JSON non valido' }, 400, {}, piCors.headers);
    }
    const rawPaymentId = body.paymentId;
    if (!isValidPiIdentifier(rawPaymentId)) {
      return jsonResponse(
        { success: false, approved: false, error: 'paymentId mancante o non valido' },
        400,
        {},
        piCors.headers
      );
    }
    const paymentId = rawPaymentId.trim();

    console.info(`[AUDIT] Worker /api/pi/approve requested`, { paymentId, ip: request.headers.get('CF-Connecting-IP') });

    if (await hasIdempotencyLock(`complete_pay:${paymentId}`, env)) {
      console.warn(`[AUDIT] Worker /api/pi/approve duplicate blocked`, { paymentId });
      return jsonResponse(
        {
          success: false,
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
          success: false,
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

    try {
      const upstream = await fetch(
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
      const data: any = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        console.error(`[AUDIT] Worker /api/pi/approve upstream error`, { paymentId, status: upstream.status, data });
        return jsonResponse(
          {
            success: false,
            approved: false,
            paymentId,
            mode: 'live_pi_api',
            error: data?.message || `Pi API HTTP ${upstream.status}`,
            details: data,
          },
          upstream.status,
          {},
          piCors.headers
        );
      }
      if (data?.status?.cancelled || data?.status?.user_cancelled) {
        console.warn(`[AUDIT] Worker /api/pi/approve payment cancelled on Pi`, { paymentId });
        return jsonResponse(
          {
            success: false,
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
      }, env).catch(() => {});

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
          success: false,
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
      return jsonResponse({ success: false, completed: false, error: 'Body JSON non valido' }, 400, {}, piCors.headers);
    }
    const rawPaymentId = body.paymentId;
    const rawTxid = body.txid;
    if (!isValidPiIdentifier(rawPaymentId) || !isValidPiIdentifier(rawTxid)) {
      return jsonResponse(
        { success: false, completed: false, error: 'paymentId e txid obbligatori e validi' },
        400,
        {},
        piCors.headers
      );
    }
    const paymentId = rawPaymentId.trim();
    const txid = rawTxid.trim();

    console.info(`[AUDIT] Worker /api/pi/complete requested`, { paymentId, txid, ip: request.headers.get('CF-Connecting-IP') });

    const payLockKey = `complete_pay:${paymentId}`;
    const txLockKey = `complete_txid:${txid}`;

    const payClaim = await acquireIdempotencyLock(payLockKey, txid, env);
    if (!payClaim.acquired) {
      console.warn(`[AUDIT] Worker /api/pi/complete duplicate payment blocked`, { paymentId, txid });
      return jsonResponse(
        {
          success: false,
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
          success: false,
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
          success: false,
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

    try {
      const upstream = await fetch(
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
      const data: any = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        await releaseIdempotencyLock(payLockKey, env);
        await releaseIdempotencyLock(txLockKey, env);
        console.error(`[AUDIT] Worker /api/pi/complete upstream error`, { paymentId, txid, status: upstream.status, data });
        return jsonResponse(
          {
            success: false,
            completed: false,
            paymentId,
            txid,
            mode: 'live_pi_api',
            error: data?.message || `Pi API HTTP ${upstream.status}`,
            details: data,
          },
          upstream.status,
          {},
          piCors.headers
        );
      }
      if (data?.status?.cancelled || data?.status?.user_cancelled) {
        await releaseIdempotencyLock(payLockKey, env);
        await releaseIdempotencyLock(txLockKey, env);
        console.warn(`[AUDIT] Worker /api/pi/complete payment cancelled on Pi`, { paymentId, txid });
        return jsonResponse(
          {
            success: false,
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

      await recordPiPayment({
        paymentId,
        txid,
        amountPi: Number(data?.payment?.amount ?? data?.amount ?? 0),
        status: 'completed',
        uid: data?.payment?.uid ?? data?.uid ?? '',
        walletAddress: data?.payment?.to_address ?? data?.to_address ?? '',
        metadata: { ...(data?.payment?.metadata ?? data?.metadata ?? {}), completedAt: new Date().toISOString() },
      }, env).catch(() => {});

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
          success: false,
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
    if (!Number.isFinite(amountNum) || amountNum < 0.5 || amountNum > 100) {
      return jsonResponse(
        {
          success: false,
          error: 'Importo non valido: consentito tra 0.50 π e 100.00 π per operazione.',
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
        const meRes = await fetch(`${PI_API_BASE}/me`, {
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

        const payoutResult = await executeServerA2uPayout({
          apiKey,
          uid,
          walletAddress: walletAddress.trim(),
          netPiSent,
          requestedPi: amountNum,
          feeDeducted,
          pioneerUsername,
          sandbox: isSandboxMode(env),
          env,
          horizonSigner: hooks?.horizonSigner,
        });

        if (!payoutResult.createdRemotePayment && payoutResult.status >= 400) {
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
          }, env).catch(() => {});
        }

        return jsonResponse(
          {
            ...payoutResult.body,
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

  // 9b. POST /api/testnet/publish (parità edge con validazione multipart/JSON, senza FS locale)
  if (method === 'POST' && pathname === '/api/testnet/publish') {
    try {
      const contentType = String(request.headers.get('Content-Type') || '').toLowerCase();
      let input: Record<string, any> = {};
      let imageUrl: string | null = null;

      if (contentType.includes('multipart/form-data')) {
        const form = await request.formData();
        for (const [key, value] of form.entries()) {
          if (typeof value === 'string') {
            input[key] = value.trim();
          } else if (value && typeof value === 'object' && typeof (value as File).name === 'string') {
            const file = value as File;
            const fileName = file.name.trim();
            if (!fileName) continue;
            const dotIdx = fileName.lastIndexOf('.');
            const ext = dotIdx >= 0 ? fileName.slice(dotIdx).toLowerCase() : '';
            if (!WORKER_ALLOWED_UPLOAD_EXTENSIONS.has(ext)) {
              return jsonResponse(
                {
                  success: false,
                  error: `Estensione file non consentita (${ext || 'sconosciuta'}). Ammesse solo: .jpg, .jpeg, .png, .webp, .gif`,
                },
                400,
                NO_CACHE_HEADERS
              );
            }
            const mime = String(file.type || '').toLowerCase();
            if (
              mime &&
              (!mime.startsWith('image/') ||
                WORKER_FORBIDDEN_UPLOAD_MIME.some((rx) => rx.test(mime)))
            ) {
              return jsonResponse(
                { success: false, error: `MIME type non consentito per upload immagine: ${mime}` },
                400,
                NO_CACHE_HEADERS
              );
            }
            if (file.size <= 0 || file.size > WORKER_MAX_UPLOAD_BYTES) {
              return jsonResponse(
                {
                  success: false,
                  error: 'Dimensione file immagine non valida (consentito 1 B – 5 MB).',
                },
                400,
                NO_CACHE_HEADERS
              );
            }
            const safeName = fileName.replace(/[^a-zA-Z0-9_.-]/g, '_');
            imageUrl = `/uploads/${Date.now()}_${safeName}`;
          }
        }
      } else {
        const parsed = await parseJsonBody(request);
        if (!parsed) {
          return jsonResponse({ success: false, error: 'Payload JSON non valido' }, 400, NO_CACHE_HEADERS);
        }
        input = parsed;
      }

      if (!imageUrl && typeof input.image_url === 'string' && input.image_url.trim()) {
        imageUrl = input.image_url.trim();
      }

      const productName = String(
        input.product_name || input.title || input.name || 'Nuovo Articolo'
      ).trim();
      const specsAnno = String(input.specs_anno || input.year || '2024').trim();
      const userLat = parseFloat(String(input.user_lat ?? input.lat ?? 0)) || 0;
      const userLng = parseFloat(String(input.user_lng ?? input.lng ?? 0)) || 0;
      const is18Plus =
        input.is_18_plus === true || String(input.is_18_plus).toLowerCase() === 'true';
      const productId = `TXT-${Date.now().toString().slice(-6)}`;

      const stored = {
        product_id: productId,
        product_name: productName,
        current_category: String(input.current_category || input.category || 'Varie'),
        is_18_plus: is18Plus,
        technical_specs: { anno: specsAnno },
        location: { latitude: userLat, longitude: userLng },
        image_url: imageUrl,
        ...(input.type ? { type: String(input.type) } : {}),
      };

      return jsonResponse(
        {
          status: 'success',
          success: true,
          product_id: productId,
          image_url: imageUrl,
          stored,
          runtime: 'cloudflare-worker',
        },
        200,
        NO_CACHE_HEADERS
      );
    } catch (err: any) {
      return jsonResponse(
        { success: false, error: err?.message || 'Errore publish testnet' },
        500,
        NO_CACHE_HEADERS
      );
    }
  }

  // ==================== CHAT API (Worker) ====================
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
      const meRes = await fetch(`${PI_API_BASE}/me`, { method: 'GET', headers: { Authorization: `Bearer ${piAccessToken}` }, redirect: 'error' });
      if (!meRes.ok) return jsonResponse({ success: false, error: 'Token Pi non valido' }, 401, {}, piCors.headers);
      const meData: any = await meRes.json().catch(() => ({}));
      const callerUid = meData?.uid;
      if (!callerUid || callerUid === participant2Uid) return jsonResponse({ success: false, error: 'Utenti non validi' }, 400, {}, piCors.headers);

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      const chatId = [callerUid, participant2Uid].sort().join('_');
      const existingRes = await fetch(`${baseUrl}/chats/${encodeURIComponent(chatId)}`, { method: 'GET', headers: { Authorization: `Bearer ${accessToken}` }, redirect: 'error' });
      if (existingRes.ok) {
        const existing: any = await existingRes.json();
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

      const createRes = await fetch(`${baseUrl}/chats?documentId=${encodeURIComponent(chatId)}`, {
        method: 'POST', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: fieldsPayload }), redirect: 'error',
      });
      if (!createRes.ok) return jsonResponse({ success: false, error: 'Errore creazione chat' }, 500, {}, piCors.headers);
      return jsonResponse({ success: true, chatId, existing: false }, 201, {}, piCors.headers);
    } catch (err: any) {
      return jsonResponse({ success: false, error: err?.message || 'Errore creazione chat' }, 502, {}, piCors.headers);
    }
  }

  if (method === 'GET' && pathname === '/api/chats') {
    const piAccessToken = extractBearerToken(request, {}) || url.searchParams.get('piAccessToken') || '';
    if (!piAccessToken) return jsonResponse({ success: false, error: 'Token Pi Pioneer obbligatorio' }, 401, {}, piCors.headers);

    const sa = resolveFirebaseServiceAccount(env);
    if (!sa) return jsonResponse({ success: false, error: 'FIREBASE_SERVICE_ACCOUNT non configurato' }, 503, {}, piCors.headers);

    try {
      const meRes = await fetch(`${PI_API_BASE}/me`, { method: 'GET', headers: { Authorization: `Bearer ${piAccessToken}` }, redirect: 'error' });
      if (!meRes.ok) return jsonResponse({ success: false, error: 'Token Pi non valido' }, 401, {}, piCors.headers);
      const meData: any = await meRes.json().catch(() => ({}));
      const uid = meData?.uid;
      if (!uid) return jsonResponse({ success: false, error: 'UID non valido' }, 401, {}, piCors.headers);

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      const [res1, res2] = await Promise.all([
        fetch(`${baseUrl}/chats?where=participant1Uid==${encodeURIComponent(uid)}&orderBy=lastMessageAt desc`, { headers: { Authorization: `Bearer ${accessToken}` }, redirect: 'error' }),
        fetch(`${baseUrl}/chats?where=participant2Uid==${encodeURIComponent(uid)}&orderBy=lastMessageAt desc`, { headers: { Authorization: `Bearer ${accessToken}` }, redirect: 'error' }),
      ]);
      const [data1, data2]: any[] = await Promise.all([res1.json().catch(() => ({})), res2.json().catch(() => ({}))]);
      const allChats = [...(data1?.documents || []), ...(data2?.documents || [])].map((doc: any) => ({ id: doc.name.split('/').pop(), ...doc.fields }));
      return jsonResponse({ success: true, chats: allChats }, 200, {}, piCors.headers);
    } catch (err: any) {
      return jsonResponse({ success: false, error: err?.message || 'Errore recupero chat' }, 502, {}, piCors.headers);
    }
  }

  if (method === 'GET' && pathname.startsWith('/api/chats/') && pathname.endsWith('/messages')) {
    const chatId = pathname.split('/')[3];
    const piAccessToken = extractBearerToken(request, {}) || url.searchParams.get('piAccessToken') || '';
    if (!piAccessToken || !chatId) return jsonResponse({ success: false, error: 'Parametri mancanti' }, 400, {}, piCors.headers);

    const sa = resolveFirebaseServiceAccount(env);
    if (!sa) return jsonResponse({ success: false, error: 'FIREBASE_SERVICE_ACCOUNT non configurato' }, 503, {}, piCors.headers);

    try {
      const meRes = await fetch(`${PI_API_BASE}/me`, { method: 'GET', headers: { Authorization: `Bearer ${piAccessToken}` }, redirect: 'error' });
      if (!meRes.ok) return jsonResponse({ success: false, error: 'Token Pi non valido' }, 401, {}, piCors.headers);
      const meData: any = await meRes.json().catch(() => ({}));
      const uid = meData?.uid;
      if (!uid) return jsonResponse({ success: false, error: 'UID non valido' }, 401, {}, piCors.headers);

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      const chatRes = await fetch(`${baseUrl}/chats/${encodeURIComponent(chatId)}`, { headers: { Authorization: `Bearer ${accessToken}` }, redirect: 'error' });
      if (!chatRes.ok) return jsonResponse({ success: false, error: 'Chat non trovata' }, 404, {}, piCors.headers);
      const chat: any = await chatRes.json();
      const p1 = chat.fields?.participant1Uid?.stringValue;
      const p2 = chat.fields?.participant2Uid?.stringValue;
      if (p1 !== uid && p2 !== uid) return jsonResponse({ success: false, error: 'Accesso negato' }, 403, {}, piCors.headers);

      const msgRes = await fetch(`${baseUrl}/chats/${encodeURIComponent(chatId)}/messages?orderBy=timestamp desc`, { headers: { Authorization: `Bearer ${accessToken}` }, redirect: 'error' });
      if (!msgRes.ok) return jsonResponse({ success: true, messages: [] }, 200, {}, piCors.headers);
      const msgData: any = await msgRes.json();
      const messages = (msgData.documents || []).map((doc: any) => ({ id: doc.name.split('/').pop(), ...doc.fields }));
      return jsonResponse({ success: true, messages }, 200, {}, piCors.headers);
    } catch (err: any) {
      return jsonResponse({ success: false, error: err?.message || 'Errore recupero messaggi' }, 502, {}, piCors.headers);
    }
  }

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
      const meRes = await fetch(`${PI_API_BASE}/me`, { method: 'GET', headers: { Authorization: `Bearer ${piAccessToken}` }, redirect: 'error' });
      if (!meRes.ok) return jsonResponse({ success: false, error: 'Token Pi non valido' }, 401, {}, piCors.headers);
      const meData: any = await meRes.json().catch(() => ({}));
      const uid = meData?.uid;
      if (!uid) return jsonResponse({ success: false, error: 'UID non valido' }, 401, {}, piCors.headers);

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      const chatRes = await fetch(`${baseUrl}/chats/${encodeURIComponent(chatId)}`, { headers: { Authorization: `Bearer ${accessToken}` }, redirect: 'error' });
      if (!chatRes.ok) return jsonResponse({ success: false, error: 'Chat non trovata' }, 404, {}, piCors.headers);
      const chat: any = await chatRes.json();
      const p1 = chat.fields?.participant1Uid?.stringValue;
      const p2 = chat.fields?.participant2Uid?.stringValue;
      if (p1 !== uid && p2 !== uid) return jsonResponse({ success: false, error: 'Accesso negato' }, 403, {}, piCors.headers);

      const messageId = `msg_${Date.now()}_${randomHex(4)}`;
      const now = new Date().toISOString();
      const msgFields = {
        id: { stringValue: messageId }, chatId: { stringValue: chatId }, senderUid: { stringValue: uid },
        content: { stringValue: content }, type: { stringValue: type }, timestamp: { timestampValue: now },
        ...(voiceNoteUrl ? { voiceNoteUrl: { stringValue: voiceNoteUrl } } : {}),
        ...(voiceDurationSec ? { voiceDurationSec: { integerValue: String(voiceDurationSec) } } : {}),
      };

      const msgRes = await fetch(`${baseUrl}/chats/${encodeURIComponent(chatId)}/messages?documentId=${encodeURIComponent(messageId)}`, {
        method: 'POST', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: msgFields }), redirect: 'error',
      });
      if (!msgRes.ok) return jsonResponse({ success: false, error: 'Errore invio messaggio' }, 500, {}, piCors.headers);

      await fetch(`${baseUrl}/chats/${encodeURIComponent(chatId)}`, {
        method: 'PATCH', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: { lastMessageAt: { timestampValue: now }, lastMessagePreview: { stringValue: String(content).slice(0, 200) } } }), redirect: 'error',
      });

      return jsonResponse({ success: true, messageId }, 201, {}, piCors.headers);
    } catch (err: any) {
      return jsonResponse({ success: false, error: err?.message || 'Errore invio messaggio' }, 502, {}, piCors.headers);
    }
  }

  // ==================== WEBRTC SIGNALING (Worker) ====================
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
      const meRes = await fetch(`${PI_API_BASE}/me`, { method: 'GET', headers: { Authorization: `Bearer ${piAccessToken}` }, redirect: 'error' });
      if (!meRes.ok) return jsonResponse({ success: false, error: 'Token Pi non valido' }, 401, {}, piCors.headers);
      const meData: any = await meRes.json().catch(() => ({}));
      const callerUid = meData?.uid;
      if (!callerUid || callerUid === calleeUid) return jsonResponse({ success: false, error: 'Utenti non validi' }, 400, {}, piCors.headers);

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      const callId = `call_${Date.now()}_${randomHex(4)}`;
      const now = new Date().toISOString();
      const fieldsPayload = {
        id: { stringValue: callId }, callerUid: { stringValue: callerUid }, calleeUid: { stringValue: calleeUid },
        status: { stringValue: 'ringing' }, createdAt: { timestampValue: now },
        ...(listingId ? { listingId: { stringValue: listingId } } : {}),
      };

      const createRes = await fetch(`${baseUrl}/calls?documentId=${encodeURIComponent(callId)}`, {
        method: 'POST', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: fieldsPayload }), redirect: 'error',
      });
      if (!createRes.ok) return jsonResponse({ success: false, error: 'Errore creazione chiamata' }, 500, {}, piCors.headers);
      return jsonResponse({ success: true, callId }, 201, {}, piCors.headers);
    } catch (err: any) {
      return jsonResponse({ success: false, error: err?.message || 'Errore creazione chiamata' }, 502, {}, piCors.headers);
    }
  }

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
      const meRes = await fetch(`${PI_API_BASE}/me`, { method: 'GET', headers: { Authorization: `Bearer ${piAccessToken}` }, redirect: 'error' });
      if (!meRes.ok) return jsonResponse({ success: false, error: 'Token Pi non valido' }, 401, {}, piCors.headers);
      const meData: any = await meRes.json().catch(() => ({}));
      const uid = meData?.uid;
      if (!uid) return jsonResponse({ success: false, error: 'UID non valido' }, 401, {}, piCors.headers);

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      const callRes = await fetch(`${baseUrl}/calls/${encodeURIComponent(callId)}`, { headers: { Authorization: `Bearer ${accessToken}` }, redirect: 'error' });
      if (!callRes.ok) return jsonResponse({ success: false, error: 'Chiamata non trovata' }, 404, {}, piCors.headers);
      const call: any = await callRes.json();
      const caller = call.fields?.callerUid?.stringValue;
      const callee = call.fields?.calleeUid?.stringValue;
      if (caller !== uid && callee !== uid) return jsonResponse({ success: false, error: 'Accesso negato' }, 403, {}, piCors.headers);

      const signalId = `sig_${Date.now()}_${randomHex(4)}`;
      const now = new Date().toISOString();
      const signalFields = {
        id: { stringValue: signalId }, callId: { stringValue: callId }, senderUid: { stringValue: uid },
        type: { stringValue: type },
        payload: { mapValue: { fields: Object.fromEntries(Object.entries(payload).map(([k, v]) => [k, { stringValue: String(v) }])) } },
        timestamp: { timestampValue: now },
      };

      const signalRes = await fetch(`${baseUrl}/calls/${encodeURIComponent(callId)}/signaling?documentId=${encodeURIComponent(signalId)}`, {
        method: 'POST', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: signalFields }), redirect: 'error',
      });
      if (!signalRes.ok) return jsonResponse({ success: false, error: 'Errore invio signaling' }, 500, {}, piCors.headers);
      return jsonResponse({ success: true, signalId }, 201, {}, piCors.headers);
    } catch (err: any) {
      return jsonResponse({ success: false, error: err?.message || 'Errore signaling' }, 502, {}, piCors.headers);
    }
  }

  if (method === 'GET' && pathname.startsWith('/api/calls/') && pathname.endsWith('/signaling')) {
    const callId = pathname.split('/')[3];
    const piAccessToken = extractBearerToken(request, {}) || url.searchParams.get('piAccessToken') || '';
    if (!piAccessToken || !callId) return jsonResponse({ success: false, error: 'Parametri mancanti' }, 400, {}, piCors.headers);

    const sa = resolveFirebaseServiceAccount(env);
    if (!sa) return jsonResponse({ success: false, error: 'FIREBASE_SERVICE_ACCOUNT non configurato' }, 503, {}, piCors.headers);

    try {
      const meRes = await fetch(`${PI_API_BASE}/me`, { method: 'GET', headers: { Authorization: `Bearer ${piAccessToken}` }, redirect: 'error' });
      if (!meRes.ok) return jsonResponse({ success: false, error: 'Token Pi non valido' }, 401, {}, piCors.headers);
      const meData: any = await meRes.json().catch(() => ({}));
      const uid = meData?.uid;
      if (!uid) return jsonResponse({ success: false, error: 'UID non valido' }, 401, {}, piCors.headers);

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      const callRes = await fetch(`${baseUrl}/calls/${encodeURIComponent(callId)}`, { headers: { Authorization: `Bearer ${accessToken}` }, redirect: 'error' });
      if (!callRes.ok) return jsonResponse({ success: false, error: 'Chiamata non trovata' }, 404, {}, piCors.headers);
      const call: any = await callRes.json();
      const caller = call.fields?.callerUid?.stringValue;
      const callee = call.fields?.calleeUid?.stringValue;
      if (caller !== uid && callee !== uid) return jsonResponse({ success: false, error: 'Accesso negato' }, 403, {}, piCors.headers);

      const sigRes = await fetch(`${baseUrl}/calls/${encodeURIComponent(callId)}/signaling?orderBy=timestamp`, { headers: { Authorization: `Bearer ${accessToken}` }, redirect: 'error' });
      if (!sigRes.ok) return jsonResponse({ success: true, signals: [] }, 200, {}, piCors.headers);
      const sigData: any = await sigRes.json();
      const signals = (sigData.documents || []).map((doc: any) => ({ id: doc.name.split('/').pop(), ...doc.fields }));
      return jsonResponse({ success: true, signals }, 200, {}, piCors.headers);
    } catch (err: any) {
      return jsonResponse({ success: false, error: err?.message || 'Errore recupero signaling' }, 502, {}, piCors.headers);
    }
  }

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
      const meRes = await fetch(`${PI_API_BASE}/me`, { method: 'GET', headers: { Authorization: `Bearer ${piAccessToken}` }, redirect: 'error' });
      if (!meRes.ok) return jsonResponse({ success: false, error: 'Token Pi non valido' }, 401, {}, piCors.headers);
      const meData: any = await meRes.json().catch(() => ({}));
      const uid = meData?.uid;
      if (!uid) return jsonResponse({ success: false, error: 'UID non valido' }, 401, {}, piCors.headers);

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      const callRes = await fetch(`${baseUrl}/calls/${encodeURIComponent(callId)}`, { headers: { Authorization: `Bearer ${accessToken}` }, redirect: 'error' });
      if (!callRes.ok) return jsonResponse({ success: false, error: 'Chiamata non trovata' }, 404, {}, piCors.headers);
      const call: any = await callRes.json();
      const caller = call.fields?.callerUid?.stringValue;
      const callee = call.fields?.calleeUid?.stringValue;
      if (caller !== uid && callee !== uid) return jsonResponse({ success: false, error: 'Accesso negato' }, 403, {}, piCors.headers);

      const now = new Date().toISOString();
      const updateFields: any = { status: { stringValue: status } };
      if (status === 'ended' || status === 'rejected') {
        updateFields.endedAt = { timestampValue: now };
        if (durationSec) updateFields.durationSec = { integerValue: String(durationSec) };
      }

      const updateRes = await fetch(`${baseUrl}/calls/${encodeURIComponent(callId)}`, {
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
      const meRes = await fetch(`${PI_API_BASE}/me`, { method: 'GET', headers: { Authorization: `Bearer ${piAccessToken}` }, redirect: 'error' });
      if (!meRes.ok) return jsonResponse({ success: false, error: 'Token Pi non valido' }, 401, {}, piCors.headers);
      const meData: any = await meRes.json().catch(() => ({}));
      const uid = meData?.uid;
      if (!uid) return jsonResponse({ success: false, error: 'UID non valido' }, 401, {}, piCors.headers);

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      const guideId = `salv-${Date.now()}-${randomHex(4)}`;
      const now = new Date().toISOString();
      const fieldsPayload = {
        id: { stringValue: guideId }, authorUid: { stringValue: uid }, title: { stringValue: title },
        category: { stringValue: category || 'Generale' }, content: { stringValue: content },
        steps: { arrayValue: { values: steps.map((s: any) => ({ stringValue: String(s) })) } },
        tags: { arrayValue: { values: (tags || []).map((t: any) => ({ stringValue: String(t) })) } },
        author: { stringValue: author || meData?.username || 'Autore Locale' }, upvotes: { integerValue: '1' },
        readTimeMin: { integerValue: String(readTimeMin || Math.max(2, Math.round(String(content).length / 100))) },
        lastUpdated: { stringValue: now },
      };

      const createRes = await fetch(`${baseUrl}/guides?documentId=${encodeURIComponent(guideId)}`, {
        method: 'POST', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: fieldsPayload }), redirect: 'error',
      });
      if (!createRes.ok) return jsonResponse({ success: false, error: 'Errore creazione guida' }, 500, {}, piCors.headers);
      return jsonResponse({ success: true, guideId }, 201, {}, piCors.headers);
    } catch (err: any) {
      return jsonResponse({ success: false, error: err?.message || 'Errore creazione guida' }, 502, {}, piCors.headers);
    }
  }

  if (method === 'GET' && pathname === '/api/guides') {
    const sa = resolveFirebaseServiceAccount(env);
    if (!sa) return jsonResponse({ success: false, error: 'FIREBASE_SERVICE_ACCOUNT non configurato' }, 503, {}, piCors.headers);

    try {
      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      const res1 = await fetch(`${baseUrl}/guides?orderBy=lastUpdated desc&limit=50`, { headers: { Authorization: `Bearer ${accessToken}` }, redirect: 'error' });
      if (!res1.ok) return jsonResponse({ success: false, error: 'Errore recupero guide' }, 500, {}, piCors.headers);
      const data: any = await res1.json();
      const guides = (data.documents || []).map((doc: any) => ({ id: doc.name.split('/').pop(), ...doc.fields }));
      return jsonResponse({ success: true, guides }, 200, {}, piCors.headers);
    } catch (err: any) {
      return jsonResponse({ success: false, error: err?.message || 'Errore recupero guide' }, 502, {}, piCors.headers);
    }
  }

  if (method === 'POST' && pathname.startsWith('/api/guides/') && pathname.endsWith('/upvote')) {
    const guideId = pathname.split('/')[3];
    const body = await parseJsonBody(request);
    if (!body) return jsonResponse({ success: false, error: 'Body JSON non valido' }, 400, {}, piCors.headers);
    const piAccessToken = extractBearerToken(request, body);
    if (!piAccessToken || !guideId) return jsonResponse({ success: false, error: 'Parametri mancanti' }, 400, {}, piCors.headers);

    const sa = resolveFirebaseServiceAccount(env);
    if (!sa) return jsonResponse({ success: false, error: 'FIREBASE_SERVICE_ACCOUNT non configurato' }, 503, {}, piCors.headers);

    try {
      const meRes = await fetch(`${PI_API_BASE}/me`, { method: 'GET', headers: { Authorization: `Bearer ${piAccessToken}` }, redirect: 'error' });
      if (!meRes.ok) return jsonResponse({ success: false, error: 'Token Pi non valido' }, 401, {}, piCors.headers);
      const meData: any = await meRes.json().catch(() => ({}));
      const uid = meData?.uid;
      if (!uid) return jsonResponse({ success: false, error: 'UID non valido' }, 401, {}, piCors.headers);

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      const guideRes = await fetch(`${baseUrl}/guides/${encodeURIComponent(guideId)}`, { headers: { Authorization: `Bearer ${accessToken}` }, redirect: 'error' });
      if (!guideRes.ok) return jsonResponse({ success: false, error: 'Guida non trovata' }, 404, {}, piCors.headers);
      const guide: any = await guideRes.json();
      if (guide.fields?.authorUid?.stringValue === uid) return jsonResponse({ success: false, error: 'Non puoi votare la tua guida' }, 403, {}, piCors.headers);

      for (let attempt = 0; attempt < 3; attempt++) {
        const getRes = await fetch(`${baseUrl}/guides/${encodeURIComponent(guideId)}`, { headers: { Authorization: `Bearer ${accessToken}` }, redirect: 'error' });
        if (!getRes.ok) return jsonResponse({ success: false, error: 'Errore lettura guida' }, 500, {}, piCors.headers);
        const existing: any = await getRes.json();
        const currentUpvotes = Number(existing.fields?.upvotes?.integerValue || '1');
        const updateTime = existing.updateTime;
        const patchRes = await fetch(`${baseUrl}/guides/${encodeURIComponent(guideId)}?currentDocument.updateTime=${encodeURIComponent(updateTime)}`, {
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

  // apiKey Web Firebase per il client: è una chiave pubblica, non un segreto.
  // Serve quando la build non ha ricevuto VITE_FIREBASE_API_KEY (es. secret
  // di runtime Cloudflare): il client la chiede qui al primo avvio.
  if (method === 'GET' && pathname === '/api/firebase-config') {
    const apiKey = (env.FIREBASE_WEB_API_KEY || env.VITE_FIREBASE_API_KEY || '').trim();
    return jsonResponse({ apiKey }, 200, { 'Cache-Control': 'no-store' });
  }

  // Pagina pubblica del negozio + QR automatico dell'esercente.
  // Il QR è l'indirizzo della pagina, derivato da shop.id: nessun provisioning,
  // nessun duplicato, nessun dato personale dentro il codice.
  if (method === 'GET') {
    const shopPageMatch = /^\/negozio\/([^/]+)$/.exec(pathname);
    if (shopPageMatch) {
      const shopId = decodeURIComponent(shopPageMatch[1] || '');
      const origin = resolvePublicOrigin(request, env);
      const appUrl = buildAppUrl(origin, isValidShopId(shopId) ? shopId : undefined);
      if (!isValidShopId(shopId)) {
        return new Response(renderShopNotFoundPage(appUrl, 'invalid_id'), {
          status: 404,
          headers: SHOP_PAGE_HEADERS,
        });
      }
      const result = await fetchPublicShop(env, shopId);
      if (result.ok === false) {
        const status = result.reason === 'not_found' ? 404 : result.reason === 'invalid_id' ? 404 : 503;
        return new Response(renderShopNotFoundPage(appUrl, result.reason), {
          status,
          headers: SHOP_PAGE_HEADERS,
        });
      }
      const html = renderShopPage({
        shop: result.shop,
        pageUrl: buildShopUrl(origin, shopId),
        qrUrl: buildShopQrUrl(origin, shopId),
        appUrl: buildAppUrl(origin, shopId),
      });
      return new Response(html, { status: 200, headers: SHOP_PAGE_HEADERS });
    }

    const shopQrMatch = /^\/api\/shop\/public\/([^/]+)\/qr\.svg$/.exec(pathname);
    if (shopQrMatch) {
      const shopId = decodeURIComponent(shopQrMatch[1] || '');
      const origin = resolvePublicOrigin(request, env);
      if (!isValidShopId(shopId)) {
        return jsonResponse({ success: false, error: 'Identificativo negozio non valido.' }, 400, SHOP_JSON_HEADERS);
      }
      const payload = buildShopUrl(origin, shopId);
      if (!isQrPayloadAcceptable(payload)) {
        return jsonResponse({ success: false, error: 'Contenuto QR non valido.' }, 400, SHOP_JSON_HEADERS);
      }
      return new Response(renderQrSvg(payload, { title: `Negozio ${shopId}` }), {
        status: 200,
        headers: SHOP_QR_HEADERS,
      });
    }

    const shopPublicMatch = /^\/api\/shop\/public\/([^/]+)$/.exec(pathname);
    if (shopPublicMatch) {
      const shopId = decodeURIComponent(shopPublicMatch[1] || '');
      const origin = resolvePublicOrigin(request, env);
      if (!isValidShopId(shopId)) {
        return jsonResponse({ success: false, error: 'Identificativo negozio non valido.' }, 400, SHOP_JSON_HEADERS);
      }
      const result = await fetchPublicShop(env, shopId);
      if (result.ok === false) {
        const status = result.reason === 'not_found' || result.reason === 'invalid_id' ? 404 : 503;
        return jsonResponse({ success: false, error: 'Negozio non disponibile.' }, status, SHOP_JSON_HEADERS);
      }
      return jsonResponse(
        {
          success: true,
          shop: result.shop,
          pageUrl: buildShopUrl(origin, shopId),
          qrUrl: buildShopQrUrl(origin, shopId),
          appUrl: buildAppUrl(origin, shopId),
        },
        200,
        SHOP_JSON_HEADERS
      );
    }
  }

  // ==================== WEBRTC ICE (credenziali TURN solo lato server) ====================
  // Il client chiede i relay qui: nessuna credenziale TURN viaggia nel bundle.
  if (method === 'GET' && pathname === '/api/rtc/ice') {
    return jsonResponse({ success: true, ...buildIceConfig(env) }, 200, NO_CACHE_HEADERS);
  }

  // Identità della build servita: legge version.json dagli asset statici.
  // Se manca, la build è precedente al marchio e la risposta lo dichiara.
  if (method === 'GET' && pathname === '/api/version') {
    if (!env.ASSETS) {
      return jsonResponse(
        { success: false, error: 'Asset statici non disponibili su questo runtime.' },
        503,
        NO_CACHE_HEADERS
      );
    }
    const versionUrl = new URL('/version.json', request.url).toString();
    const assetResponse = await env.ASSETS.fetch(new Request(versionUrl, { method: 'GET' }));
    if (!assetResponse.ok) {
      return jsonResponse(
        { success: false, error: 'version.json assente: build precedente al marchio di versione.' },
        503,
        NO_CACHE_HEADERS
      );
    }
    const raw = await assetResponse.text();
    try {
      const info = JSON.parse(raw);
      return jsonResponse({ success: true, ...info }, 200, NO_CACHE_HEADERS);
    } catch {
      return jsonResponse(
        { success: false, error: 'version.json non leggibile.' },
        503,
        NO_CACHE_HEADERS
      );
    }
  }

  // Tutto ciò che non è /api/* è l'app web: la servono gli asset statici di
  // dist/ (con fallback SPA su index.html per le rotte client-side).
  if (!pathname.startsWith('/api/') && env.ASSETS) {
    return env.ASSETS.fetch(request);
  }

  return jsonResponse({ error: 'Not found' }, 404);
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
