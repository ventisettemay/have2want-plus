// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
import 'dotenv/config';
import { isValidPiWalletAddress } from './src/lib/piWalletAddress';
import {
  persistA2uOutcome,
  shouldRefundPoints,
  reconcileA2uWithdrawal,
  reconcilePendingA2uForUid,
  resolveA2uStatusFromPayout,
} from './server/a2uReconciliation';
import { saveA2uRecord } from './server/a2uStore';
import express from 'express';
import path from 'path';
import fs from 'fs';
// Optional: API docs (yamljs + swagger-ui-express). Loaded dynamically to avoid hard dependency.
let yaml: any = null;
let swaggerUi: any = null;
try {
  // @ts-ignore
  const yamlMod = require('yamljs');
  yaml = (yamlMod && (yamlMod.default || yamlMod)) || null;
  // @ts-ignore
  const swaggerMod = require('swagger-ui-express');
  swaggerUi = (swaggerMod && (swaggerMod.default || swaggerMod)) || null;
} catch {
  // optional deps not installed — /api/docs disabled
}
import { createServer as createViteServer } from 'vite';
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
  resolveIdempotencyScope,
  type LocalFilePersistenceHooks,
} from './server/idempotencyStore';
import {
  executeServerA2uPayout,
  getA2uSigningReadiness,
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
import {
  loadTestnetFlatDb,
  parseMultipartTestnetBody,
  publishTestnetRecord,
  queryTestnetProducts,
  TESTNET_UPLOADS_DIR,
} from './server/testnetFlatDb';

import {
  createCampaign as adCreateCampaign,
  addCreative as adAddCreative,
  getAdFeed as adGetAdFeed,
  certifyImpression as adCertifyImpression,
  getPresignUpload as adGetPresignUpload,
  getCampaignStats as adGetCampaignStats,
  toggleCampaign as adToggleCampaign,
  reviewCreative as adReviewCreative,
  createSessionToken as adCreateSessionToken,
  verifySessionTokenFull as adVerifySessionTokenFull,
  refundCampaign as adRefundCampaign,
  reverseRewardAction as adReverseRewardAction,
  getUserAdHistory as adGetUserAdHistory,
  getGlobalReconciliation as adGetGlobalReconciliation,
} from './server/adService';
import {
  createOrder as adCreateOrder,
  listAllOrders as adListAllOrders,
  getOrder as adGetOrder,
  updateOrderStatus as adUpdateOrderStatus,
  assignCreator as adAssignCreator,
  submitDraft as adSubmitDraft,
  addOrderMessage as adAddOrderMessage,
  listOrderMessages as adListOrderMessages,
  reviewOrder as adReviewOrder,
  deleteOrder as adDeleteOrder,
  linkOrderToCreative as adLinkOrderToCreative,
  type CreateCreativeOrderInput,
  type SubmitDraftInput,
  type ReviewOrderInput,
  type ChangeOrderStatusInput,
} from './server/adOrders';
import {
  adsAuthMiddleware,
  adsRoleMiddleware,
  adsRateLimitMiddleware,
  writeAuditLog,
  getAuditLog,
  authenticateRequest,
  authorizeRole,
  validateFileUpload,
  validateUrlNoSsrf,
} from './server/adSecurity';
import {
  createPiOrder,
  getPiOrder,
  findPiOrderByPaymentId,
  attachPaymentToOrder,
  transitionOrder,
  verifyPaymentAgainstOrder,
  extractPiPaymentMetadata,
  type PiPaymentSnapshot,
} from './server/piOrders';
import {
  adProviderRegistry,
  type ModerationInput,
  type AnalyzeInput,
  type GenerateAssetInput,
} from './server/adProviderRegistry';
import {
  getProject as adGetProject,
  listProjectsByAdvertiser as adListProjectsByAdvertiser,
  createProject as adCreateProject,
  updateProject as adUpdateProject,
  deleteProject as adDeleteProject,
  exportProject as adExportProject,
  getMedia as adGetMedia,
  listMediaByAdvertiser as adListMediaByAdvertiser,
  addMedia as adAddMedia,
  deleteMedia as adDeleteMedia,
} from './server/adCreativeStore';
import type {
  CreateCampaignInput,
  CertifyImpressionInput,
} from './server/adTypes';
import { fetchWindyWebcams } from './server/windyWebcams';
import { fetchOmmSatellites } from './server/satellitesOmm';
import { proxyOverpassQuery } from './server/overpassProxy';
import {
  createHandshake,
  confirmHandshake,
  resolveUserIdFromHeaders,
} from './server/handshakeService';
import { runGeminiAssist } from './server/aiAssist';

import { httpRequest } from "./server/httpClient";
const PI_API_BASE = 'https://api.minepi.com/v2';
const MAX_LOCAL_ENTRIES = 10000;
const LOCAL_IDEMPOTENCY_FILE = path.join(process.cwd(), '.runtime-idempotency.json');

// Rate limiting store (in-memory per server instance)
const RATE_LIMIT_WINDOW_MS = 60_000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 30; // 30 requests per minute per IP
const rateLimitStore = new Map<string, { count: number; windowStart: number }>();

function checkRateLimit(ip: string): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const record = rateLimitStore.get(ip);
  if (!record || now - record.windowStart >= RATE_LIMIT_WINDOW_MS) {
    rateLimitStore.set(ip, { count: 1, windowStart: now });
    return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS - 1, resetAt: now + RATE_LIMIT_WINDOW_MS };
  }
  if (record.count >= RATE_LIMIT_MAX_REQUESTS) {
    return { allowed: false, remaining: 0, resetAt: record.windowStart + RATE_LIMIT_WINDOW_MS };
  }
  record.count++;
  return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS - record.count, resetAt: record.windowStart + RATE_LIMIT_WINDOW_MS };
}

function createLocalFileHooks(): LocalFilePersistenceHooks {
  const store = new Map<string, string>();
  try {
    if (fs.existsSync(LOCAL_IDEMPOTENCY_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_IDEMPOTENCY_FILE, 'utf-8'));
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === 'string') store.set(k, v);
        }
      }
    }
  } catch {
    // avvio pulito se file assente/corrotto
  }

  const persist = () => {
    try {
      while (store.size > MAX_LOCAL_ENTRIES) {
        const oldest = store.keys().next().value;
        if (oldest !== undefined) store.delete(oldest);
        else break;
      }
      const tmp = `${LOCAL_IDEMPOTENCY_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(Object.fromEntries(store.entries())), 'utf-8');
      fs.renameSync(tmp, LOCAL_IDEMPOTENCY_FILE);
    } catch {
      // ignore filesystem errors in read-only runtimes
    }
  };

  return {
    hasKey: (k: string) => store.has(k),
    setKey: (k: string, v: string) => {
      store.set(k, v);
      persist();
    },
    deleteKey: (k: string) => {
      if (store.delete(k)) persist();
    },
  };
}

const localFileHooks = createLocalFileHooks();

function getServerEnv(): FirebaseTokenEnv & PiA2uEnv & WalletSyncEnv {
  return {
    PI_API_KEY: process.env.PI_API_KEY,
    PI_WALLET_SEED: process.env.PI_WALLET_SEED,
    PI_WALLET_PUBLIC_KEY: process.env.PI_WALLET_PUBLIC_KEY,
    VITE_PI_SANDBOX: process.env.VITE_PI_SANDBOX,
    FIREBASE_SERVICE_ACCOUNT_JSON: process.env.FIREBASE_SERVICE_ACCOUNT_JSON,
    FIREBASE_CLIENT_EMAIL: process.env.FIREBASE_CLIENT_EMAIL,
    FIREBASE_PRIVATE_KEY: process.env.FIREBASE_PRIVATE_KEY,
    FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID,
    FIREBASE_DATABASE_ID: process.env.FIREBASE_DATABASE_ID,
    FIREBASE_WEB_API_KEY: process.env.FIREBASE_WEB_API_KEY,
  };
}

function getConfiguredPiApiKey(): string {
  const key = (process.env.PI_API_KEY || '').trim();
  if (!key || key === 'MY_PI_API_KEY' || key === 'PLACEHOLDER') return '';
  return key;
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
    return parsed.hostname === 'tilecache.rainviewer.com' || parsed.hostname === 'api.rainviewer.com';
  } catch {
    return false;
  }
}

function resolvePiCorsOrigin(reqOrigin: string | undefined): string | null {
  const rawList = (process.env.ALLOWED_ORIGINS || '').trim();
  if (!rawList) return '*';
  const allowed = rawList.split(',').map((s) => s.trim()).filter(Boolean);
  if (allowed.length === 0) return '*';
  if (reqOrigin && allowed.includes(reqOrigin)) return reqOrigin;
  return null;
}

function extractBearerToken(req: express.Request): string {
  const auth = req.headers.authorization || '';
  if (typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  const bodyToken = req.body?.accessToken;
  return typeof bodyToken === 'string' ? bodyToken.trim() : '';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  const args = process.argv.slice(2);
  const envPort = process.env.PORT ? parseInt(process.env.PORT, 10) : NaN;
  const nginxPort = process.env.NGINX_PORT ? parseInt(process.env.NGINX_PORT, 10) : NaN;
  const defaultAppPort = process.env.DEFAULT_APP_PORT ? parseInt(process.env.DEFAULT_APP_PORT, 10) : NaN;
  let parsedPort =
    Number.isFinite(envPort) && envPort > 0 && envPort !== nginxPort
      ? envPort
      : (Number.isFinite(defaultAppPort) && defaultAppPort > 0 ? defaultAppPort : 3000);
  for (let i = 0; i < args.length; i++) {
    if ((args[i] === '--port' || args[i] === '-p') && args[i + 1]) {
      parsedPort = parseInt(args[i + 1], 10);
    }
  }
  const PORT = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 3000;

  // 1. CORS gestito per rotte pubbliche vs API /api/pi/*, /api/auth/* e /api/wallet/*
  app.use((req, res, next) => {
    const isProtectedEndpoint =
      req.path.startsWith('/api/pi/') ||
      req.path.startsWith('/api/auth/') ||
      req.path.startsWith('/api/wallet/');
    const reqOrigin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;

    if (isProtectedEndpoint) {
      const allowedOrigin = resolvePiCorsOrigin(reqOrigin);
      if (allowedOrigin) {
        res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
        if (allowedOrigin !== '*') res.setHeader('Vary', 'Origin');
      } else if (reqOrigin) {
        return res.status(403).json({ error: 'Origine non autorizzata per API protette' });
      }
    } else {
      res.setHeader('Access-Control-Allow-Origin', '*');
    }

    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, Idempotency-Key, X-Firebase-Token'
    );

    const ua = (req.headers['user-agent'] || '').toLowerCase();
    if (ua.includes('pibrowser') || ua.includes('pinetwork') || req.url === '/' || req.url.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }

    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }
    next();
  });

  // Rate limiting middleware per endpoint Pi sensibili
  app.use('/api/pi/', (req, res, next) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const { allowed, remaining, resetAt } = checkRateLimit(ip);
    
    res.setHeader('X-RateLimit-Limit', RATE_LIMIT_MAX_REQUESTS.toString());
    res.setHeader('X-RateLimit-Remaining', remaining.toString());
    res.setHeader('X-RateLimit-Reset', Math.ceil(resetAt / 1000).toString());
    
    if (!allowed) {
      console.warn(`[RATE_LIMIT] /api/pi/* blocked for IP ${ip}`);
      return res.status(429).json({
        error: 'Rate limit superato: troppe richieste. Riprovare tra 60 secondi.',
        retryAfter: Math.ceil((resetAt - Date.now()) / 1000),
      });
    }
    next();
  });

  // Validazione richieste Pi endpoints
  app.use('/api/pi/', (req, res, next) => {
    // Solo per metodi che modificano stato
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      const contentType = req.headers['content-type'] || '';
      if (!contentType.includes('application/json')) {
        return res.status(400).json({ error: 'Content-Type application/json obbligatorio' });
      }
    }
    next();
  });

  // 2. Rotta GET esplicita per /validation-key.txt (Massima Priorità Assoluta)
  const sendValidationKey = (_req: express.Request, res: express.Response) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Length', '128');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.status(200).send(process.env.PI_VALIDATION_KEY || '');
  };

  app.get('/validation-key.txt', sendValidationKey);
  app.get('/.well-known/validation-key.txt', sendValidationKey);

  app.get(['/privacy', '/privacy.html'], (_req, res) => {
    res.sendFile(path.join(process.cwd(), 'public', 'privacy.html'));
  });
  app.get(['/terms', '/terms.html'], (_req, res) => {
    res.sendFile(path.join(process.cwd(), 'public', 'terms.html'));
  });
  app.get(['/specifiche', '/specifiche_tecniche_progetto', '/specifiche_tecniche_progetto.html'], (_req, res) => {
    res.sendFile(path.join(process.cwd(), 'public', 'specifiche_tecniche_progetto.html'));
  });

  // 3. Cartelle statiche pubbliche esplicite con supporto MIME .txt
  const publicDir = path.join(process.cwd(), 'public');
  const distDir = path.join(process.cwd(), 'dist');

  if (fs.existsSync(publicDir)) {
    app.use(express.static(publicDir, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.txt')) {
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        }
      },
    }));
  }

  // OpenAPI / Swagger UI (optional, requires yamljs + swagger-ui-express)
  if (yaml && swaggerUi) {
    const openApiSpec = yaml.load(path.join(process.cwd(), 'openapi.yaml'));
    app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec, {
      customCss: '.swagger-ui .topbar { display: none }',
      customSiteTitle: 'HAVE2WANT PLUS API Docs',
    }));
    app.get('/api/openapi.yaml', (_req, res) => {
      res.setHeader('Content-Type', 'application/x-yaml');
      res.send(fs.readFileSync(path.join(process.cwd(), 'openapi.yaml'), 'utf-8'));
    });
  }

  // Health check
  app.get('/api/health', (_req, res) => {
    const apiKey = getConfiguredPiApiKey();
    const env = getServerEnv();
    const a2uReadiness = getA2uSigningReadiness(env);
    res.json({
      status: 'ok',
      validationKeyAvailable: true,
      piApiConfigured: Boolean(apiKey),
      piMode: apiKey ? 'live_pi_api' : 'structured_fallback',
      firebaseCustomAuthConfigured: hasFirebaseServiceAccount(env),
      idempotencyScope: resolveIdempotencyScope(env),
      a2uHorizonSigningConfigured: a2uReadiness.ready,
    });
  });

  // Bridge Pi Network -> Firebase Auth Custom Token (/api/auth/firebase-token)
  app.post('/api/auth/firebase-token', async (req, res) => {
    const accessToken = extractBearerToken(req);
    if (!accessToken) {
      return res.status(401).json({
        success: false,
        error: 'accessToken Pi Pioneer obbligatorio.',
      });
    }

    const env = getServerEnv();
    const serviceAccount = resolveFirebaseServiceAccount(env);
    if (!serviceAccount) {
      return res.status(503).json({
        success: false,
        configured: false,
        error:
          'FIREBASE_SERVICE_ACCOUNT non configurata sul server: impossibile emettere Firebase Custom Token.',
      });
    }

    try {
      const meRes = await httpRequest(`${PI_API_BASE}/me`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${accessToken}` },
        redirect: 'error',
      });
      if (!meRes.ok) {
        return res.status(401).json({
          success: false,
          error: 'Token Pi Pioneer non valido o scaduto (/v2/me).',
        });
      }
      const meData: any = await meRes.json().catch(() => ({}));
      if (!meData?.uid) {
        return res.status(401).json({
          success: false,
          error: 'Risposta /v2/me priva di uid valido.',
        });
      }

      const firebaseUid = normalizePiFirebaseUid(meData.uid);
      const customToken = await mintFirebaseCustomToken(serviceAccount, firebaseUid, {
        piUid: String(meData.uid),
        piUsername: String(meData.username || '@pioneer'),
        provider: 'pi_network',
      });

      return res.status(200).json({
        success: true,
        customToken,
        firebaseUid,
        piUid: meData.uid,
        username: meData.username || '@pioneer',
      });
    } catch (err: any) {
      return res.status(502).json({
        success: false,
        error: err?.message || 'Errore verifica sessione Pi/Firebase',
      });
    }
  });

  // RainViewer CORS Proxy (/api/weather/rainviewer & /api/weather/rainviewer/tile)
  let rainViewerJsonCache: { data: any; timestamp: number } | null = null;
  app.get('/api/weather/rainviewer', async (_req, res) => {
    try {
      const now = Date.now();
      if (rainViewerJsonCache && now - rainViewerJsonCache.timestamp < 2 * 60 * 1000) {
        return res.status(200).json(rainViewerJsonCache.data);
      }
      const upstream = await httpRequest('https://api.rainviewer.com/public/weather-maps.json', {
        redirect: 'error',
      });
      if (!upstream.ok) {
        return res.status(upstream.status).json({ error: `RainViewer HTTP ${upstream.status}` });
      }
      const data = await upstream.json();
      rainViewerJsonCache = { data, timestamp: now };
      res.setHeader('Cache-Control', 'public, max-age=120');
      return res.status(200).json(data);
    } catch (err: any) {
      return res.status(502).json({ error: err?.message || 'Errore proxy RainViewer' });
    }
  });

  app.get('/api/weather/rainviewer/tile', async (req, res) => {
    try {
      const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
      const rawPath = typeof req.query.path === 'string' ? req.query.path : '';
      let targetUrl = rawUrl;
      if (!targetUrl && rawPath) {
        const cleanPath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
        targetUrl = `https://tilecache.rainviewer.com${cleanPath}`;
      }

      if (!targetUrl || !isAllowedRainViewerUrl(targetUrl)) {
        return res.status(400).json({ error: 'URL tile RainViewer non valido' });
      }

      const upstream = await httpRequest(targetUrl, { redirect: 'error' });
      if (!upstream.ok) {
        return res.status(upstream.status).end();
      }

      const contentType = upstream.headers.get('content-type') || 'image/png';
      const arrayBuf = await upstream.arrayBuffer();
      res.setHeader('Content-Type', contentType);
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cache-Control', 'public, max-age=300');
      return res.status(200).send(Buffer.from(arrayBuf));
    } catch {
      return res.status(502).end();
    }
  });

  // Webcam live Windy (proxy server-side, nessuna chiave esposta al client)
  app.get('/api/webcams', async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const radiusKm = req.query.radius !== undefined ? Number(req.query.radius) : 50;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res.status(400).json({
        configured: false,
        source: 'windy',
        webcams: [],
        message: 'Parametri lat e lng obbligatori per /api/webcams.',
      });
    }
    const result = await fetchWindyWebcams(
      { WINDY_WEBCAMS_API_KEY: process.env.WINDY_WEBCAMS_API_KEY },
      { lat, lng, radiusKm, lang: typeof req.query.lang === 'string' ? req.query.lang : 'en' }
    );
    if (result.cacheSeconds > 0) res.setHeader('Cache-Control', `public, max-age=${result.cacheSeconds}`);
    return res.status(result.status).json(result.body);
  });

  app.get('/api/webcams/nearby', async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const radiusKm = req.query.radius !== undefined ? Number(req.query.radius) : 50;
    const result = await fetchWindyWebcams(
      { WINDY_WEBCAMS_API_KEY: process.env.WINDY_WEBCAMS_API_KEY },
      { lat, lng, radiusKm, lang: typeof req.query.lang === 'string' ? req.query.lang : 'en' }
    );
    if (result.cacheSeconds > 0) res.setHeader('Cache-Control', `public, max-age=${result.cacheSeconds}`);
    return res.status(result.status).json(result.body);
  });

  // Satelliti OMM (CelesTrak GP JSON)
  app.get('/api/satellites/omm', async (req, res) => {
    const group = typeof req.query.group === 'string' ? req.query.group : 'stations';
    const limit = req.query.limit !== undefined ? Number(req.query.limit) : 100;
    const norad = typeof req.query.norad === 'string' ? req.query.norad : undefined;
    const result = await fetchOmmSatellites(group, limit, globalThis.fetch, norad);
    if (result.cacheSeconds > 0) res.setHeader('Cache-Control', `public, max-age=${result.cacheSeconds}`);
    return res.status(result.status).json(result.body);
  });

  // Overpass OSM (solo query read-only)
  app.post('/api/osm/overpass', async (req, res) => {
    const query = typeof req.body?.query === 'string'
      ? req.body.query
      : typeof req.body?.data === 'string'
        ? req.body.data
        : '';
    const result = await proxyOverpassQuery(query);
    if (result.cacheSeconds > 0) res.setHeader('Cache-Control', `public, max-age=${result.cacheSeconds}`);
    return res.status(result.status).json(result.body);
  });

  // AI assist (Gemini -> Groq -> Workers AI -> fallback locale)
  app.post('/api/ai/assist', async (req, res) => {
    const result = await runGeminiAssist(
      {
        GEMINI_API_KEY: process.env.GEMINI_API_KEY,
        GEMINI_MODEL: process.env.GEMINI_MODEL,
        GROQ_API_KEY: process.env.GROQ_API_KEY,
        GROQ_MODEL: process.env.GROQ_MODEL,
      },
      {
        prompt: req.body?.prompt,
        system: req.body?.system,
        imageBase64: req.body?.imageBase64,
        mimeType: req.body?.mimeType,
        targetSection: req.body?.targetSection,
        temperature: req.body?.temperature,
      }
    );
    return res.status(result.status).json(result.body);
  });

  // Rete Pi del backend: PI_NETWORK prevale su VITE_PI_SANDBOX. Nessun default implicito.
  const resolveServerPiNetwork = (): 'testnet' | 'mainnet' | null => {
    const network = String(process.env.PI_NETWORK || '').toLowerCase();
    if (network === 'testnet' || network === 'mainnet') return network;
    const sandbox = String(process.env.VITE_PI_SANDBOX || '').toLowerCase();
    if (sandbox === 'true') return 'testnet';
    if (sandbox === 'false') return 'mainnet';
    return null;
  };
  const resolveServerPiSandbox = (): boolean => resolveServerPiNetwork() === 'testnet';

  // Pi Network SDK Backend Config
  app.get('/api/pi/config', (_req, res) => {
    const apiKey = getConfiguredPiApiKey();
    const env = getServerEnv();
    const a2uReadiness = getA2uSigningReadiness(env);
    const network = resolveServerPiNetwork();
    const sandbox = network === 'testnet';
    res.json({
      sandbox,
      network: network ?? 'unconfigured',
      horizonUrl:
        network === 'testnet'
          ? 'https://api.testnet.minepi.com'
          : network === 'mainnet'
            ? 'https://api.mainnet.minepi.com'
            : null,
      requireVerifiedWallet: String(process.env.PI_REQUIRE_VERIFIED_WALLET || '').toLowerCase() === 'true',
      serverConfigured: Boolean(apiKey),
      mode: apiKey ? 'live_pi_api' : 'structured_fallback',
      a2uHorizonSigningConfigured: a2uReadiness.ready,
      firebaseCustomAuthConfigured: hasFirebaseServiceAccount(env),
      idempotencyScope: resolveIdempotencyScope(env),
    });
  });

  // SEC_12 — Creazione ordine lato server: l'importo viene congelato qui
  app.post('/api/pi/orders', adsAuthMiddleware, async (req, res) => {
    try {
      const auth = (req as any).adAuth as { userId?: string } | undefined;
      if (!auth?.userId) {
        return res.status(401).json({ success: false, error: 'Identità Pi non verificata', code: 'UNAUTHENTICATED' });
      }
      const { amountPi, metadata, idempotencyKey } = (req.body ?? {}) as {
        amountPi?: number | string;
        metadata?: Record<string, unknown>;
        idempotencyKey?: string;
      };
      const { order, duplicate } = createPiOrder({
        userId: auth.userId,
        amountPi: amountPi as number,
        metadata,
        idempotencyKey: String(idempotencyKey || ''),
      });
      return res.status(duplicate ? 200 : 201).json({ success: true, order, duplicate });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Ordine non creato' });
    }
  });

  // Pi Network Payment Server-Side Approval (/api/pi/approve)
  app.post('/api/pi/approve', async (req, res) => {
    const rawPaymentId = req.body?.paymentId;
    if (!isValidPiIdentifier(rawPaymentId)) {
      return res.status(400).json({ approved: false, error: 'paymentId mancante o non valido' });
    }
    const paymentId = rawPaymentId.trim();
    const env = getServerEnv();

    // Audit log: approvazione richiesta
    console.info(`[AUDIT] /api/pi/approve requested`, { paymentId, ip: req.ip, ua: req.get('user-agent') });

    if (await hasIdempotencyLock(`complete_pay:${paymentId}`, env, localFileHooks)) {
      console.warn(`[AUDIT] /api/pi/approve duplicate blocked`, { paymentId });
      return res.status(409).json({
        approved: false,
        duplicate: true,
        paymentId,
        error: 'Pagamento già completato: approvazione duplicata bloccata.',
      });
    }

    const apiKey = getConfiguredPiApiKey();
    if (!apiKey) {
      console.error(`[AUDIT] /api/pi/approve FAIL-CLOSED: PI_API_KEY not configured`);
      return res.status(503).json({
        approved: false,
        paymentId,
        mode: 'unconfigured',
        error: 'PI_API_KEY non configurata: approvazione server-side non disponibile. Configurare PI_API_KEY per operazioni reali.',
      });
    }

    try {
      // SEC_12 — il chiamante deve essere l'utente Pi verificato
      const caller = await authenticateRequest(req);
      if (!caller.authenticated || !caller.userId) {
        return res.status(401).json({ approved: false, paymentId, error: 'Identità Pi non verificata' });
      }

      // SEC_12 — recupera il pagamento da Pi: nessun dato del client è prova
      const paymentRes = await httpRequest(`${PI_API_BASE}/payments/${encodeURIComponent(paymentId)}`, {
        method: 'GET',
        headers: { Authorization: `Key ${apiKey}` },
        redirect: 'error',
      });
      if (!paymentRes.ok) {
        return res.status(404).json({ approved: false, paymentId, error: 'Pagamento non trovato su Pi Network' });
      }
      const paymentBody = await paymentRes.json().catch(() => ({}));
      const paymentSnapshot = (paymentBody?.payment ?? paymentBody) as PiPaymentSnapshot;
      const paymentMeta = extractPiPaymentMetadata(paymentSnapshot?.metadata);
      const orderId = String(paymentMeta?.orderId || '');
      const order = orderId ? getPiOrder(orderId) : null;
      if (!order) {
        return res.status(409).json({ approved: false, paymentId, error: 'Pagamento non associato a un ordine valido' });
      }
      if (order.userId !== caller.userId) {
        return res.status(403).json({ approved: false, paymentId, error: 'Ordine appartenente a un altro utente' });
      }
      const integrity = verifyPaymentAgainstOrder(order, paymentSnapshot);
      if (!integrity.ok) {
        return res.status(409).json({ approved: false, paymentId, error: integrity.error });
      }

      const upstream = await httpRequest(`${PI_API_BASE}/payments/${encodeURIComponent(paymentId)}/approve`, {
        method: 'POST',
        headers: {
          Authorization: `Key ${apiKey}`,
          'Content-Type': 'application/json',
        },
        redirect: 'error',
      });
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        console.error(`[AUDIT] /api/pi/approve upstream error`, { paymentId, status: upstream.status, data });
        return res.status(upstream.status).json({
          approved: false,
          paymentId,
          mode: 'live_pi_api',
          error: data?.message || `Pi API HTTP ${upstream.status}`,
          details: data,
        });
      }
      if (data?.status?.cancelled || data?.status?.user_cancelled) {
        console.warn(`[AUDIT] /api/pi/approve payment cancelled on Pi`, { paymentId });
        return res.status(409).json({
          approved: false,
          paymentId,
          mode: 'live_pi_api',
          error: 'Pagamento annullato su Pi Network.',
        });
      }
      console.info(`[AUDIT] /api/pi/approve SUCCESS`, { paymentId, data });

      // L'associazione avviene solo dopo l'approvazione Pi: un tentativo fallito
      // non blocca l'ordine su un paymentId mai approvato.
      attachPaymentToOrder(order.orderId, paymentId);
      transitionOrder(order.orderId, 'approved');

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

      return res.status(200).json({
        approved: true,
        paymentId,
        mode: 'live_pi_api',
        payment: data,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      console.error(`[AUDIT] /api/pi/approve exception`, { paymentId, error: err?.message });
      return res.status(502).json({
        approved: false,
        paymentId,
        mode: 'live_pi_api',
        error: err?.message || 'Errore connessione server Pi Network',
      });
    }
  });

  // Pi Network Payment Server-Side Completion (/api/pi/complete)
  app.post('/api/pi/complete', async (req, res) => {
    const rawPaymentId = req.body?.paymentId;
    const rawTxid = req.body?.txid;
    if (!isValidPiIdentifier(rawPaymentId) || !isValidPiIdentifier(rawTxid)) {
      return res.status(400).json({ completed: false, error: 'paymentId e txid obbligatori e validi' });
    }
    const paymentId = rawPaymentId.trim();
    const txid = rawTxid.trim();
    const env = getServerEnv();

    // Audit log: completamento richiesto
    console.info(`[AUDIT] /api/pi/complete requested`, { paymentId, txid, ip: req.ip, ua: req.get('user-agent') });

    const payLockKey = `complete_pay:${paymentId}`;
    const txLockKey = `complete_txid:${txid}`;

    const payClaim = await acquireIdempotencyLock(payLockKey, txid, env, localFileHooks);
    if (!payClaim.acquired) {
      console.warn(`[AUDIT] /api/pi/complete duplicate payment blocked`, { paymentId, txid });
      return res.status(409).json({
        completed: false,
        duplicate: true,
        paymentId,
        txid,
        idempotencyScope: payClaim.scope,
        error: 'Pagamento già completato o in elaborazione: operazione duplicata bloccata.',
      });
    }

    const txClaim = await acquireIdempotencyLock(txLockKey, paymentId, env, localFileHooks);
    if (!txClaim.acquired) {
      await releaseIdempotencyLock(payLockKey, env, localFileHooks);
      console.warn(`[AUDIT] /api/pi/complete duplicate txid blocked`, { paymentId, txid });
      return res.status(409).json({
        completed: false,
        duplicate: true,
        paymentId,
        txid,
        idempotencyScope: txClaim.scope,
        error: 'txid già utilizzato: operazione duplicata bloccata.',
      });
    }

    const apiKey = getConfiguredPiApiKey();
    if (!apiKey) {
      await releaseIdempotencyLock(payLockKey, env, localFileHooks);
      await releaseIdempotencyLock(txLockKey, env, localFileHooks);
      console.error(`[AUDIT] /api/pi/complete FAIL-CLOSED: PI_API_KEY not configured`);
      return res.status(503).json({
        completed: false,
        paymentId,
        txid,
        mode: 'unconfigured',
        error: 'PI_API_KEY non configurata: completamento server-side non disponibile. Configurare PI_API_KEY per operazioni reali.',
      });
    }

    // SEC_12 — identità verificata e ordine in stato approvato
    const completeCaller = await authenticateRequest(req);
    if (!completeCaller.authenticated || !completeCaller.userId) {
      await releaseIdempotencyLock(payLockKey, env, localFileHooks);
      await releaseIdempotencyLock(txLockKey, env, localFileHooks);
      return res.status(401).json({ completed: false, paymentId, txid, error: 'Identità Pi non verificata' });
    }
    const completeOrder = findPiOrderByPaymentId(paymentId);
    if (!completeOrder) {
      await releaseIdempotencyLock(payLockKey, env, localFileHooks);
      await releaseIdempotencyLock(txLockKey, env, localFileHooks);
      return res.status(409).json({ completed: false, paymentId, txid, error: 'Pagamento non associato a un ordine valido' });
    }
    if (completeOrder.userId !== completeCaller.userId) {
      await releaseIdempotencyLock(payLockKey, env, localFileHooks);
      await releaseIdempotencyLock(txLockKey, env, localFileHooks);
      return res.status(403).json({ completed: false, paymentId, txid, error: 'Ordine appartenente a un altro utente' });
    }
    if (completeOrder.status !== 'approved') {
      await releaseIdempotencyLock(payLockKey, env, localFileHooks);
      await releaseIdempotencyLock(txLockKey, env, localFileHooks);
      return res.status(409).json({
        completed: false,
        paymentId,
        txid,
        error: `Ordine non approvato (${completeOrder.status})`,
      });
    }

    try {
      const upstream = await httpRequest(`${PI_API_BASE}/payments/${encodeURIComponent(paymentId)}/complete`, {
        method: 'POST',
        headers: {
          Authorization: `Key ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ txid }),
        redirect: 'error',
      });
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        await releaseIdempotencyLock(payLockKey, env, localFileHooks);
        await releaseIdempotencyLock(txLockKey, env, localFileHooks);
        console.error(`[AUDIT] /api/pi/complete upstream error`, { paymentId, txid, status: upstream.status, data });
        return res.status(upstream.status).json({
          completed: false,
          paymentId,
          txid,
          mode: 'live_pi_api',
          error: data?.message || `Pi API HTTP ${upstream.status}`,
          details: data,
        });
      }
      if (data?.status?.cancelled || data?.status?.user_cancelled) {
        await releaseIdempotencyLock(payLockKey, env, localFileHooks);
        await releaseIdempotencyLock(txLockKey, env, localFileHooks);
        console.warn(`[AUDIT] /api/pi/complete payment cancelled on Pi`, { paymentId, txid });
        return res.status(409).json({
          completed: false,
          paymentId,
          txid,
          mode: 'live_pi_api',
          error: 'Pagamento annullato su Pi Network.',
        });
      }
      console.info(`[AUDIT] /api/pi/complete SUCCESS`, { paymentId, txid, data });

      transitionOrder(completeOrder.orderId, 'completed', { txid });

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

      return res.status(200).json({
        completed: true,
        paymentId,
        txid,
        mode: 'live_pi_api',
        idempotencyScope: payClaim.scope,
        payment: data,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      await releaseIdempotencyLock(payLockKey, env, localFileHooks);
      await releaseIdempotencyLock(txLockKey, env, localFileHooks);
      console.error(`[AUDIT] /api/pi/complete exception`, { paymentId, txid, error: err?.message });
      return res.status(502).json({
        completed: false,
        paymentId,
        txid,
        mode: 'live_pi_api',
        error: err?.message || 'Errore completamento pagamento Pi Network',
      });
    }
  });

  // Pi Network App-to-User (A2U) Withdrawal Endpoint (/api/pi/withdraw)
  app.post('/api/pi/withdraw', async (req, res) => {
    const { requestedPi, walletAddress, pioneerUsername, uid } = req.body || {};
    const amountNum = Number(requestedPi);
    if (!Number.isFinite(amountNum) || amountNum <= 0.01 || amountNum > 100) {
      return res.status(400).json({
        success: false,
        error: 'Importo non valido: deve superare la fee di rete (0.01 π) e non superare 100.00 π per operazione.',
      });
    }
    if (!walletAddress || typeof walletAddress !== 'string' || walletAddress.trim().length < 6 || walletAddress.trim().length > 128) {
      return res.status(400).json({
        success: false,
        error: 'Indirizzo Pi Wallet o Username Pioneer non valido (minimo 6 caratteri).',
      });
    }
    const destinationAddress = walletAddress.trim();
    if (destinationAddress.startsWith('G') && destinationAddress.length >= 40 && !isValidPiWalletAddress(destinationAddress)) {
      return res.status(400).json({
        success: false,
        error: 'Indirizzo wallet Pi non valido (checksum StrKey errato).',
      });
    }
    const walletVerified = req.body?.walletVerified === true;
    if (String(process.env.PI_REQUIRE_VERIFIED_WALLET || '').toLowerCase() === 'true' && !walletVerified) {
      return res.status(403).json({
        success: false,
        code: 'WALLET_NOT_VERIFIED',
        error: 'Wallet non verificato: accedi dal Pi Browser per autorizzare l\'indirizzo di accredito.',
      });
    }

    const rawIdempotencyKey =
      (typeof req.headers['idempotency-key'] === 'string' && req.headers['idempotency-key']) ||
      (typeof req.body?.idempotencyKey === 'string' && req.body.idempotencyKey) ||
      '';
    const idempotencyKey = rawIdempotencyKey.trim();
    const env = getServerEnv();
    const feeDeducted = 0.01;
    const netPiSent = Number((amountNum - feeDeducted).toFixed(4));
    const apiKey = getConfiguredPiApiKey();

    if (apiKey) {
      if (!isValidPiIdentifier(uid)) {
        return res.status(401).json({
          success: false,
          mode: 'live_pi_api',
          error: 'uid e accessToken Pi Pioneer obbligatori quando PI_API_KEY è configurata.',
        });
      }
      const accessToken = extractBearerToken(req);
      if (!accessToken) {
        return res.status(401).json({
          success: false,
          mode: 'live_pi_api',
          error: 'accessToken Pi Pioneer obbligatorio per autorizzare prelievi A2U.',
        });
      }

      try {
        const meRes = await httpRequest(`${PI_API_BASE}/me`, {
          method: 'GET',
          headers: { Authorization: `Bearer ${accessToken}` },
          redirect: 'error',
        });
        if (!meRes.ok) {
          return res.status(401).json({
            success: false,
            mode: 'live_pi_api',
            error: 'Sessione Pi Pioneer non valida o scaduta (/v2/me).',
          });
        }
        const meData: any = await meRes.json().catch(() => ({}));
        if (!meData?.uid || meData.uid !== uid) {
          return res.status(403).json({
            success: false,
            mode: 'live_pi_api',
            error: 'Corrispondenza uid Pi Pioneer non valida.',
          });
        }

        if (!idempotencyKey) {
          return res.status(400).json({
            success: false,
            mode: 'live_pi_api',
            error: 'Header Idempotency-Key obbligatorio per autorizzare prelievi A2U.',
          });
        }

        const lockKey = `withdraw:${idempotencyKey}`;
        const claim = await acquireIdempotencyLock(lockKey, walletAddress.trim(), env, localFileHooks);
        const acquiredScope = claim.scope;
        if (!claim.acquired) {
          return res.status(409).json({
            success: false,
            duplicate: true,
            idempotencyScope: claim.scope,
            error: 'Richiesta di prelievo duplicata (Idempotency-Key già processata).',
          });
        }

        const releaseLock = async () => {
          await releaseIdempotencyLock(lockKey, env, localFileHooks);
        };

        // Rete esplicita obbligatoria prima di qualsiasi movimento reale
        const declaredNetwork = resolveServerPiNetwork();
        if (!declaredNetwork) {
          await releaseLock();
          return res.status(503).json({
            success: false,
            mode: 'live_pi_api',
            code: 'PI_NETWORK_UNCONFIGURED',
            error:
              'Rete Pi non dichiarata: imposta PI_NETWORK ("testnet" o "mainnet") prima di eseguire prelievi reali.',
          });
        }

        // Senza ledger Firestore il saldo non è verificabile: nessun accredito reale.
        if (!hasFirebaseServiceAccount(env)) {
          await releaseLock();
          return res.status(503).json({
            success: false,
            mode: 'live_pi_api',
            code: 'BALANCE_LEDGER_UNAVAILABLE',
            error:
              'Verifica saldo lato server non disponibile (Firebase Service Account assente): prelievo non eseguito.',
          });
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
            return res.status(reserve.status || 400).json({
              success: false,
              mode: 'live_pi_api',
              error: reserve.reason || 'Saldo punti Firestore insufficiente per il prelievo.',
            });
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

        return res.status(payoutResult.status).json({
          ...payoutResult.body,
          status: resolveA2uStatusFromPayout(payoutResult),
          idempotencyScope: acquiredScope,
        });
      } catch (err: any) {
        if (idempotencyKey) {
          await releaseIdempotencyLock(`withdraw:${idempotencyKey}`, env, localFileHooks);
        }
        return res.status(502).json({
          success: false,
          mode: 'live_pi_api',
          error: err?.message || 'Errore rete Pi Platform API durante prelievo A2U',
        });
      }
    }

    if (process.env.NODE_ENV === 'production') {
      console.error(`[AUDIT] /api/pi/withdraw FAIL-CLOSED production: PI_API_KEY not configured`);
      return res.status(503).json({
        success: false,
        mode: 'unconfigured',
        error: 'PI_API_KEY non configurata in produzione: prelievi A2U sospesi.',
      });
    }

    // In sviluppo/senza PI_API_KEY: rifiuta esplicitamente invece di simulare successo
    console.warn(`[AUDIT] /api/pi/withdraw REJECTED: PI_API_KEY not configured (dev mode)`);
    return res.status(501).json({
      success: false,
      mode: 'unconfigured',
      error: 'PI_API_KEY non configurata: prelievi A2U reali non disponibili. Configurare PI_API_KEY e PI_WALLET_SEED per operazioni reali.',
    });
  });

  // Sincronizzazione server-side autenticata punti wallet su Cloud Firestore (/api/wallet/points)
  // Riconciliazione A2U: ritenta SOLO il complete di un prelievo già on-chain
  app.post('/api/pi/a2u/reconcile', async (req, res) => {
    const apiKey = getConfiguredPiApiKey();
    if (!apiKey) {
      return res.status(503).json({
        success: false,
        mode: 'unconfigured',
        error: 'PI_API_KEY non configurata: riconciliazione A2U non disponibile.',
      });
    }
    const paymentId = typeof req.body?.paymentId === 'string' ? req.body.paymentId.trim() : '';
    if (!isValidPiIdentifier(paymentId)) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_PAYMENT_ID',
        error: 'paymentId non valido.',
      });
    }
    const accessToken = extractBearerToken(req);
    if (!accessToken) {
      return res.status(401).json({
        success: false,
        error: 'accessToken Pi Pioneer obbligatorio per la riconciliazione.',
      });
    }
    let uid = '';
    try {
      const meRes = await httpRequest(`${PI_API_BASE}/me`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${accessToken}` },
        redirect: 'error',
      });
      if (!meRes.ok) {
        return res.status(401).json({ success: false, error: 'Sessione Pi non valida.' });
      }
      const meData: any = await meRes.json().catch(() => ({}));
      uid = String(meData?.uid || '');
    } catch (err: any) {
      return res.status(502).json({ success: false, error: err?.message || 'Errore verifica identità Pi' });
    }
    if (!uid) {
      return res.status(401).json({ success: false, error: 'Identità Pi priva di uid.' });
    }
    const result = await reconcileA2uWithdrawal({
      apiKey,
      paymentId,
      uid,
      env: getServerEnv() as Record<string, any>,
    });
    return res.status(result.status).json(result.body);
  });

  app.post('/api/wallet/points', async (req, res) => {
    try {
      const body = req.body || {};
      const firebaseIdToken =
        (typeof req.headers['x-firebase-token'] === 'string' && req.headers['x-firebase-token']) ||
        (typeof body.firebaseIdToken === 'string' ? body.firebaseIdToken : '');
      const piAccessToken = extractBearerToken(req) || (typeof body.piAccessToken === 'string' ? body.piAccessToken : '');

      const result = await executeServerWalletPointsSync({
        payload: {
          ...body,
          firebaseIdToken,
          piAccessToken,
        },
        env: getServerEnv(),
      });
      return res.status(result.status).json(result.body);
    } catch (err: any) {
      return res.status(502).json({
        success: false,
        synced: false,
        error: err?.message || 'Errore sincronizzazione punti wallet Firestore',
      });
    }
  });

  // 3b. Endpoint Testnet Flat DB & Upload anche in produzione (/api/testnet/query, /api/testnet/publish, /uploads)
  if (!fs.existsSync(TESTNET_UPLOADS_DIR)) {
    fs.mkdirSync(TESTNET_UPLOADS_DIR, { recursive: true });
  }
  app.use('/uploads', express.static(TESTNET_UPLOADS_DIR));

  app.get('/api/testnet/query', (req, res) => {
    try {
      const hasFilters = req.query?.lat || req.query?.lng || req.query?.q || req.query?.category;
      if (hasFilters) {
        const data = queryTestnetProducts({
          user_lat: req.query.lat,
          user_lng: req.query.lng,
          q: req.query.q,
          category: req.query.category,
        });
        return res.status(200).json({ success: true, data });
      }
      const data = loadTestnetFlatDb();
      return res.status(200).json({ success: true, data });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Errore lettura flat_database.json' });
    }
  });

  app.post('/api/testnet/query', (req, res) => {
    try {
      const payload = queryTestnetProducts({
        user_lat: req.body?.user_lat,
        user_lng: req.body?.user_lng,
        q: req.body?.q,
        category: req.body?.category,
      });
      return res.status(200).json(payload);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Errore query testnet' });
    }
  });

  app.post(
    '/api/testnet/publish',
    express.raw({ type: 'multipart/form-data', limit: '6mb' }),
    (req, res) => {
      try {
        const contentType = String(req.headers['content-type'] || '');
        const input =
          contentType.includes('multipart/form-data') && Buffer.isBuffer(req.body)
            ? parseMultipartTestnetBody(req.body, contentType)
            : req.body || {};
        const result = publishTestnetRecord(input);
        return res.status(200).json(result);
      } catch (err: any) {
        const msg = err?.message || 'Errore publish testnet';
        const statusCode = /estensione|mime|dimensione|payload/i.test(msg) ? 400 : 500;
        return res.status(statusCode).json({ success: false, error: msg });
      }
    }
  );

  // ==================== CHAT API ====================
  // Crea o recupera chat P2P tra due utenti
  app.post('/api/chats', async (req, res) => {
    const piAccessToken = extractBearerToken(req) || (typeof req.body?.piAccessToken === 'string' ? req.body.piAccessToken : '');
    const { participant2Uid, listingId } = req.body || {};
    
    if (!piAccessToken) {
      return res.status(401).json({ success: false, error: 'Token Pi Pioneer obbligatorio' });
    }
    if (!participant2Uid || !isValidPiIdentifier(participant2Uid)) {
      return res.status(400).json({ success: false, error: 'participant2Uid mancante o non valido' });
    }

    const env = getServerEnv();
    const sa = resolveFirebaseServiceAccount(env);
    if (!sa) {
      return res.status(503).json({ success: false, error: 'FIREBASE_SERVICE_ACCOUNT non configurato' });
    }

    try {
      // Verifica identità caller via Pi
      const meRes = await httpRequest(`${PI_API_BASE}/me`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${piAccessToken}` },
        redirect: 'error',
      });
      if (!meRes.ok) {
        return res.status(401).json({ success: false, error: 'Token Pi non valido' });
      }
      const meData: any = await meRes.json().catch(() => ({}));
      const callerUid = meData?.uid;
      if (!callerUid || callerUid === participant2Uid) {
        return res.status(400).json({ success: false, error: 'Utenti non validi' });
      }

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      // Chat ID deterministico (ordinato lessicograficamente)
      const chatId = [callerUid, participant2Uid].sort().join('_');
      const chatDocUrl = `${baseUrl}/chats/${encodeURIComponent(chatId)}`;

      // Controlla se chat esiste già
      const existingRes = await httpRequest(chatDocUrl, {
        method: 'GET',
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (existingRes.ok) {
        const existing = await existingRes.json();
        return res.status(200).json({ success: true, chatId, existing: true, chat: existing.fields });
      }

      // Crea nuova chat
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

      const createRes = await httpRequest(`${baseUrl}/chats?documentId=${encodeURIComponent(chatId)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: fieldsPayload }),
        redirect: 'error',
      });

      if (!createRes.ok) {
        const err = await createRes.text().catch(() => '');
        return res.status(500).json({ success: false, error: `Errore creazione chat: ${err}` });
      }

      return res.status(201).json({ success: true, chatId, existing: false });
    } catch (err: any) {
      return res.status(502).json({ success: false, error: err?.message || 'Errore creazione chat' });
    }
  });

  // Lista chat dell'utente
  app.get('/api/chats', async (req, res) => {
    const piAccessToken = extractBearerToken(req) || (typeof req.query?.piAccessToken === 'string' ? req.query.piAccessToken : '');
    if (!piAccessToken) {
      return res.status(401).json({ success: false, error: 'Token Pi Pioneer obbligatorio' });
    }

    const env = getServerEnv();
    const sa = resolveFirebaseServiceAccount(env);
    if (!sa) {
      return res.status(503).json({ success: false, error: 'FIREBASE_SERVICE_ACCOUNT non configurato' });
    }

    try {
      const meRes = await httpRequest(`${PI_API_BASE}/me`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${piAccessToken}` },
        redirect: 'error',
      });
      if (!meRes.ok) {
        return res.status(401).json({ success: false, error: 'Token Pi non valido' });
      }
      const meData: any = await meRes.json().catch(() => ({}));
      const uid = meData?.uid;
      if (!uid) {
        return res.status(401).json({ success: false, error: 'UID non valido' });
      }

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      // Query chat dove l'utente è participant1Uid O participant2Uid
      // Firestore non supporta OR nativo, facciamo due query
      const url1 = `${baseUrl}/chats?where=participant1Uid==${encodeURIComponent(uid)}&orderBy=lastMessageAt desc`;
      const url2 = `${baseUrl}/chats?where=participant2Uid==${encodeURIComponent(uid)}&orderBy=lastMessageAt desc`;

      const [res1, res2] = await Promise.all([
        httpRequest(url1, { headers: { Authorization: `Bearer ${accessToken}` } }),
        httpRequest(url2, { headers: { Authorization: `Bearer ${accessToken}` } }),
      ]);

      const [data1, data2] = await Promise.all([res1.json().catch(() => ({})), res2.json().catch(() => ({}))]);
      const chats1 = data1?.documents || [];
      const chats2 = data2?.documents || [];
      const allChats = [...chats1, ...chats2].map(doc => ({ id: doc.name.split('/').pop(), ...doc.fields }));

      return res.status(200).json({ success: true, chats: allChats });
    } catch (err: any) {
      return res.status(502).json({ success: false, error: err?.message || 'Errore recupero chat' });
    }
  });

  // Messaggi in una chat
  app.get('/api/chats/:chatId/messages', async (req, res) => {
    const piAccessToken = extractBearerToken(req) || (typeof req.query?.piAccessToken === 'string' ? req.query.piAccessToken : '');
    const { chatId } = req.params;
    
    if (!piAccessToken || !chatId) {
      return res.status(400).json({ success: false, error: 'Parametri mancanti' });
    }

    const env = getServerEnv();
    const sa = resolveFirebaseServiceAccount(env);
    if (!sa) {
      return res.status(503).json({ success: false, error: 'FIREBASE_SERVICE_ACCOUNT non configurato' });
    }

    try {
      const meRes = await httpRequest(`${PI_API_BASE}/me`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${piAccessToken}` },
        redirect: 'error',
      });
      if (!meRes.ok) {
        return res.status(401).json({ success: false, error: 'Token Pi non valido' });
      }
      const meData: any = await meRes.json().catch(() => ({}));
      const uid = meData?.uid;
      if (!uid) {
        return res.status(401).json({ success: false, error: 'UID non valido' });
      }

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      // Verifica che l'utente sia partecipante della chat
      const chatRes = await httpRequest(`${baseUrl}/chats/${encodeURIComponent(chatId)}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!chatRes.ok) {
        return res.status(404).json({ success: false, error: 'Chat non trovata' });
      }
      const chat = await chatRes.json();
      const p1 = chat.fields?.participant1Uid?.stringValue;
      const p2 = chat.fields?.participant2Uid?.stringValue;
      if (p1 !== uid && p2 !== uid) {
        return res.status(403).json({ success: false, error: 'Accesso negato' });
      }

      // Recupera messaggi
      const msgRes = await httpRequest(`${baseUrl}/chats/${encodeURIComponent(chatId)}/messages?orderBy=timestamp desc`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!msgRes.ok) {
        return res.status(200).json({ success: true, messages: [] });
      }
      const msgData = await msgRes.json();
      const messages = (msgData.documents || []).map(doc => ({ id: doc.name.split('/').pop(), ...doc.fields }));

      return res.status(200).json({ success: true, messages });
    } catch (err: any) {
      return res.status(502).json({ success: false, error: err?.message || 'Errore recupero messaggi' });
    }
  });

  // Invia messaggio in chat
  app.post('/api/chats/:chatId/messages', async (req, res) => {
    const piAccessToken = extractBearerToken(req) || (typeof req.body?.piAccessToken === 'string' ? req.body.piAccessToken : '');
    const { chatId } = req.params;
    const { content, type = 'text', voiceNoteUrl, voiceDurationSec } = req.body || {};
    
    if (!piAccessToken || !chatId || !content) {
      return res.status(400).json({ success: false, error: 'Parametri mancanti' });
    }

    const env = getServerEnv();
    const sa = resolveFirebaseServiceAccount(env);
    if (!sa) {
      return res.status(503).json({ success: false, error: 'FIREBASE_SERVICE_ACCOUNT non configurato' });
    }

    try {
      const meRes = await httpRequest(`${PI_API_BASE}/me`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${piAccessToken}` },
        redirect: 'error',
      });
      if (!meRes.ok) {
        return res.status(401).json({ success: false, error: 'Token Pi non valido' });
      }
      const meData: any = await meRes.json().catch(() => ({}));
      const uid = meData?.uid;
      if (!uid) {
        return res.status(401).json({ success: false, error: 'UID non valido' });
      }

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      // Verifica partecipante
      const chatRes = await httpRequest(`${baseUrl}/chats/${encodeURIComponent(chatId)}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!chatRes.ok) {
        return res.status(404).json({ success: false, error: 'Chat non trovata' });
      }
      const chat = await chatRes.json();
      const p1 = chat.fields?.participant1Uid?.stringValue;
      const p2 = chat.fields?.participant2Uid?.stringValue;
      if (p1 !== uid && p2 !== uid) {
        return res.status(403).json({ success: false, error: 'Accesso negato' });
      }

      const messageId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const now = new Date().toISOString();
      
      const msgFields = {
        id: { stringValue: messageId },
        chatId: { stringValue: chatId },
        senderUid: { stringValue: uid },
        content: { stringValue: content },
        type: { stringValue: type },
        timestamp: { timestampValue: now },
        ...(voiceNoteUrl ? { voiceNoteUrl: { stringValue: voiceNoteUrl } } : {}),
        ...(voiceDurationSec ? { voiceDurationSec: { integerValue: String(voiceDurationSec) } } : {}),
      };

      const msgRes = await httpRequest(`${baseUrl}/chats/${encodeURIComponent(chatId)}/messages?documentId=${encodeURIComponent(messageId)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: msgFields }),
        redirect: 'error',
      });

      if (!msgRes.ok) {
        return res.status(500).json({ success: false, error: 'Errore invio messaggio' });
      }

      // Aggiorna lastMessageAt e preview nella chat
      try {
        await httpRequest(`${baseUrl}/chats/${encodeURIComponent(chatId)}`, {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fields: {
              lastMessageAt: { timestampValue: now },
              lastMessagePreview: { stringValue: content.slice(0, 200) },
            },
          }),
        });
      } catch {
        // Non bloccante: il messaggio è stato inviato
      }

      return res.status(201).json({ success: true, messageId });
    } catch (err: any) {
      return res.status(502).json({ success: false, error: err?.message || 'Errore invio messaggio' });
    }
  });

  // ==================== WEBRTC SIGNALING API ====================
  // Crea chiamata WebRTC
  app.post('/api/calls', async (req, res) => {
    const piAccessToken = extractBearerToken(req) || (typeof req.body?.piAccessToken === 'string' ? req.body.piAccessToken : '');
    const { calleeUid, listingId } = req.body || {};
    
    if (!piAccessToken) {
      return res.status(401).json({ success: false, error: 'Token Pi Pioneer obbligatorio' });
    }
    if (!calleeUid || !isValidPiIdentifier(calleeUid)) {
      return res.status(400).json({ success: false, error: 'calleeUid mancante o non valido' });
    }

    const env = getServerEnv();
    const sa = resolveFirebaseServiceAccount(env);
    if (!sa) {
      return res.status(503).json({ success: false, error: 'FIREBASE_SERVICE_ACCOUNT non configurato' });
    }

    try {
      const meRes = await httpRequest(`${PI_API_BASE}/me`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${piAccessToken}` },
        redirect: 'error',
      });
      if (!meRes.ok) {
        return res.status(401).json({ success: false, error: 'Token Pi non valido' });
      }
      const meData: any = await meRes.json().catch(() => ({}));
      const callerUid = meData?.uid;
      if (!callerUid || callerUid === calleeUid) {
        return res.status(400).json({ success: false, error: 'Utenti non validi' });
      }

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      const callId = `call_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const now = new Date().toISOString();
      
      const fieldsPayload = {
        id: { stringValue: callId },
        callerUid: { stringValue: callerUid },
        calleeUid: { stringValue: calleeUid },
        status: { stringValue: 'ringing' },
        createdAt: { timestampValue: now },
        ...(listingId ? { listingId: { stringValue: listingId } } : {}),
      };

      const createRes = await httpRequest(`${baseUrl}/calls?documentId=${encodeURIComponent(callId)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: fieldsPayload }),
        redirect: 'error',
      });

      if (!createRes.ok) {
        return res.status(500).json({ success: false, error: 'Errore creazione chiamata' });
      }

      return res.status(201).json({ success: true, callId });
    } catch (err: any) {
      return res.status(502).json({ success: false, error: err?.message || 'Errore creazione chiamata' });
    }
  });

  // Signaling (offer, answer, ice-candidate)
  app.post('/api/calls/:callId/signal', async (req, res) => {
    const piAccessToken = extractBearerToken(req) || (typeof req.body?.piAccessToken === 'string' ? req.body.piAccessToken : '');
    const { callId } = req.params;
    const { type, payload } = req.body || {};
    
    if (!piAccessToken || !callId || !type || !payload) {
      return res.status(400).json({ success: false, error: 'Parametri mancanti' });
    }
    if (!['offer', 'answer', 'ice-candidate'].includes(type)) {
      return res.status(400).json({ success: false, error: 'Type non valido' });
    }

    const env = getServerEnv();
    const sa = resolveFirebaseServiceAccount(env);
    if (!sa) {
      return res.status(503).json({ success: false, error: 'FIREBASE_SERVICE_ACCOUNT non configurato' });
    }

    try {
      const meRes = await httpRequest(`${PI_API_BASE}/me`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${piAccessToken}` },
        redirect: 'error',
      });
      if (!meRes.ok) {
        return res.status(401).json({ success: false, error: 'Token Pi non valido' });
      }
      const meData: any = await meRes.json().catch(() => ({}));
      const uid = meData?.uid;
      if (!uid) {
        return res.status(401).json({ success: false, error: 'UID non valido' });
      }

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      // Verifica partecipante
      const callRes = await httpRequest(`${baseUrl}/calls/${encodeURIComponent(callId)}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!callRes.ok) {
        return res.status(404).json({ success: false, error: 'Chiamata non trovata' });
      }
      const call = await callRes.json();
      const caller = call.fields?.callerUid?.stringValue;
      const callee = call.fields?.calleeUid?.stringValue;
      if (caller !== uid && callee !== uid) {
        return res.status(403).json({ success: false, error: 'Accesso negato' });
      }

      const signalId = `sig_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const now = new Date().toISOString();
      
      const signalFields = {
        id: { stringValue: signalId },
        callId: { stringValue: callId },
        senderUid: { stringValue: uid },
        type: { stringValue: type },
        payload: { mapValue: { fields: Object.fromEntries(Object.entries(payload).map(([k, v]) => [k, { stringValue: String(v) }])) } },
        timestamp: { timestampValue: now },
      };

      const signalRes = await httpRequest(`${baseUrl}/calls/${encodeURIComponent(callId)}/signaling?documentId=${encodeURIComponent(signalId)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: signalFields }),
        redirect: 'error',
      });

      if (!signalRes.ok) {
        return res.status(500).json({ success: false, error: 'Errore invio signaling' });
      }

      return res.status(201).json({ success: true, signalId });
    } catch (err: any) {
      return res.status(502).json({ success: false, error: err?.message || 'Errore signaling' });
    }
  });

  // Recupera signaling messages per una chiamata
  app.get('/api/calls/:callId/signaling', async (req, res) => {
    const piAccessToken = extractBearerToken(req) || (typeof req.query?.piAccessToken === 'string' ? req.query.piAccessToken : '');
    const { callId } = req.params;
    
    if (!piAccessToken || !callId) {
      return res.status(400).json({ success: false, error: 'Parametri mancanti' });
    }

    const env = getServerEnv();
    const sa = resolveFirebaseServiceAccount(env);
    if (!sa) {
      return res.status(503).json({ success: false, error: 'FIREBASE_SERVICE_ACCOUNT non configurato' });
    }

    try {
      const meRes = await httpRequest(`${PI_API_BASE}/me`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${piAccessToken}` },
        redirect: 'error',
      });
      if (!meRes.ok) {
        return res.status(401).json({ success: false, error: 'Token Pi non valido' });
      }
      const meData: any = await meRes.json().catch(() => ({}));
      const uid = meData?.uid;
      if (!uid) {
        return res.status(401).json({ success: false, error: 'UID non valido' });
      }

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      // Verifica partecipante
      const callRes = await httpRequest(`${baseUrl}/calls/${encodeURIComponent(callId)}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!callRes.ok) {
        return res.status(404).json({ success: false, error: 'Chiamata non trovata' });
      }
      const call = await callRes.json();
      const caller = call.fields?.callerUid?.stringValue;
      const callee = call.fields?.calleeUid?.stringValue;
      if (caller !== uid && callee !== uid) {
        return res.status(403).json({ success: false, error: 'Accesso negato' });
      }

      const sigRes = await httpRequest(`${baseUrl}/calls/${encodeURIComponent(callId)}/signaling?orderBy=timestamp`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!sigRes.ok) {
        return res.status(200).json({ success: true, signals: [] });
      }
      const sigData = await sigRes.json();
      const signals = (sigData.documents || []).map(doc => ({ id: doc.name.split('/').pop(), ...doc.fields }));

      return res.status(200).json({ success: true, signals });
    } catch (err: any) {
      return res.status(502).json({ success: false, error: err?.message || 'Errore recupero signaling' });
    }
  });

  // Aggiorna stato chiamata
  app.patch('/api/calls/:callId', async (req, res) => {
    const piAccessToken = extractBearerToken(req) || (typeof req.body?.piAccessToken === 'string' ? req.body.piAccessToken : '');
    const { callId } = req.params;
    const { status, durationSec } = req.body || {};
    
    if (!piAccessToken || !callId || !status) {
      return res.status(400).json({ success: false, error: 'Parametri mancanti' });
    }
    if (!['ringing', 'connected', 'ended', 'rejected', 'missed'].includes(status)) {
      return res.status(400).json({ success: false, error: 'Status non valido' });
    }

    const env = getServerEnv();
    const sa = resolveFirebaseServiceAccount(env);
    if (!sa) {
      return res.status(503).json({ success: false, error: 'FIREBASE_SERVICE_ACCOUNT non configurato' });
    }

    try {
      const meRes = await httpRequest(`${PI_API_BASE}/me`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${piAccessToken}` },
        redirect: 'error',
      });
      if (!meRes.ok) {
        return res.status(401).json({ success: false, error: 'Token Pi non valido' });
      }
      const meData: any = await meRes.json().catch(() => ({}));
      const uid = meData?.uid;
      if (!uid) {
        return res.status(401).json({ success: false, error: 'UID non valido' });
      }

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      // Verifica partecipante
      const callRes = await httpRequest(`${baseUrl}/calls/${encodeURIComponent(callId)}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!callRes.ok) {
        return res.status(404).json({ success: false, error: 'Chiamata non trovata' });
      }
      const call = await callRes.json();
      const caller = call.fields?.callerUid?.stringValue;
      const callee = call.fields?.calleeUid?.stringValue;
      if (caller !== uid && callee !== uid) {
        return res.status(403).json({ success: false, error: 'Accesso negato' });
      }

      const now = new Date().toISOString();
      const updateFields: any = { status: { stringValue: status } };
      if (status === 'ended' || status === 'rejected') {
        updateFields.endedAt = { timestampValue: now };
        if (durationSec) updateFields.durationSec = { integerValue: String(durationSec) };
      }

      const updateRes = await httpRequest(`${baseUrl}/calls/${encodeURIComponent(callId)}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: updateFields }),
      });

      if (!updateRes.ok) {
        return res.status(500).json({ success: false, error: 'Errore aggiornamento chiamata' });
      }

      return res.status(200).json({ success: true });
    } catch (err: any) {
      return res.status(502).json({ success: false, error: err?.message || 'Errore aggiornamento chiamata' });
    }
  });

  // ==================== SALVAVATUTTO GUIDES API ====================
  // Crea guida
  app.post('/api/guides', async (req, res) => {
    const piAccessToken = extractBearerToken(req) || (typeof req.body?.piAccessToken === 'string' ? req.body.piAccessToken : '');
    const { title, category, content, steps, tags, author, readTimeMin } = req.body || {};
    
    if (!piAccessToken) {
      return res.status(401).json({ success: false, error: 'Token Pi Pioneer obbligatorio' });
    }
    if (!title || !content || !steps || !Array.isArray(steps) || steps.length === 0) {
      return res.status(400).json({ success: false, error: 'Campi obbligatori mancanti' });
    }

    const env = getServerEnv();
    const sa = resolveFirebaseServiceAccount(env);
    if (!sa) {
      return res.status(503).json({ success: false, error: 'FIREBASE_SERVICE_ACCOUNT non configurato' });
    }

    try {
      const meRes = await httpRequest(`${PI_API_BASE}/me`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${piAccessToken}` },
        redirect: 'error',
      });
      if (!meRes.ok) {
        return res.status(401).json({ success: false, error: 'Token Pi non valido' });
      }
      const meData: any = await meRes.json().catch(() => ({}));
      const uid = meData?.uid;
      if (!uid) {
        return res.status(401).json({ success: false, error: 'UID non valido' });
      }

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      const guideId = `salv-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const now = new Date().toISOString();
      
      const fieldsPayload = {
        id: { stringValue: guideId },
        authorUid: { stringValue: uid },
        title: { stringValue: title },
        category: { stringValue: category || 'Generale' },
        content: { stringValue: content },
        steps: { arrayValue: { values: steps.map(s => ({ stringValue: s })) } },
        tags: { arrayValue: { values: (tags || []).map(t => ({ stringValue: t })) } },
        author: { stringValue: author || meData?.username || 'Autore Locale' },
        upvotes: { integerValue: '1' },
        readTimeMin: { integerValue: String(readTimeMin || Math.max(2, Math.round(content.length / 100))) },
        lastUpdated: { stringValue: now },
      };

      const createRes = await httpRequest(`${baseUrl}/guides?documentId=${encodeURIComponent(guideId)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: fieldsPayload }),
        redirect: 'error',
      });

      if (!createRes.ok) {
        return res.status(500).json({ success: false, error: 'Errore creazione guida' });
      }

      return res.status(201).json({ success: true, guideId });
    } catch (err: any) {
      return res.status(502).json({ success: false, error: err?.message || 'Errore creazione guida' });
    }
  });

  // Lista guide (pubblica)
  app.get('/api/guides', async (req, res) => {
    const env = getServerEnv();
    const sa = resolveFirebaseServiceAccount(env);
    if (!sa) {
      return res.status(503).json({ success: false, error: 'FIREBASE_SERVICE_ACCOUNT non configurato' });
    }

    try {
      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      const res1 = await httpRequest(`${baseUrl}/guides?orderBy=lastUpdated desc&limit=50`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res1.ok) {
        return res.status(500).json({ success: false, error: 'Errore recupero guide' });
      }
      const data = await res1.json();
      const guides = (data.documents || []).map(doc => ({ id: doc.name.split('/').pop(), ...doc.fields }));

      return res.status(200).json({ success: true, guides });
    } catch (err: any) {
      return res.status(502).json({ success: false, error: err?.message || 'Errore recupero guide' });
    }
  });

  // Upvote guida
  app.post('/api/guides/:guideId/upvote', async (req, res) => {
    const piAccessToken = extractBearerToken(req) || (typeof req.body?.piAccessToken === 'string' ? req.body.piAccessToken : '');
    const { guideId } = req.params;
    
    if (!piAccessToken || !guideId) {
      return res.status(400).json({ success: false, error: 'Parametri mancanti' });
    }

    const env = getServerEnv();
    const sa = resolveFirebaseServiceAccount(env);
    if (!sa) {
      return res.status(503).json({ success: false, error: 'FIREBASE_SERVICE_ACCOUNT non configurato' });
    }

    try {
      const meRes = await httpRequest(`${PI_API_BASE}/me`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${piAccessToken}` },
        redirect: 'error',
      });
      if (!meRes.ok) {
        return res.status(401).json({ success: false, error: 'Token Pi non valido' });
      }
      const meData: any = await meRes.json().catch(() => ({}));
      const uid = meData?.uid;
      if (!uid) {
        return res.status(401).json({ success: false, error: 'UID non valido' });
      }

      const accessToken = await getGoogleDatastoreAccessToken(sa);
      const baseUrl = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/${encodeURIComponent(sa.database_id || 'ai-studio-have2want-09f05358-8731-443d-8237-790b65e889fa')}/documents`;

      // Controlla se l'utente è l'autore (non può votare la propria)
      const guideRes = await httpRequest(`${baseUrl}/guides/${encodeURIComponent(guideId)}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!guideRes.ok) {
        return res.status(404).json({ success: false, error: 'Guida non trovata' });
      }
      const guide = await guideRes.json();
      if (guide.fields?.authorUid?.stringValue === uid) {
        return res.status(403).json({ success: false, error: 'Non puoi votare la tua guida' });
      }

      // Atomic increment via FieldValue.increment non supportato in REST, usiamo transazione logica
      // Per semplicità: leggi, incrementa, scrivi (con retry su conflitto)
      for (let attempt = 0; attempt < 3; attempt++) {
        const getRes = await httpRequest(`${baseUrl}/guides/${encodeURIComponent(guideId)}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (!getRes.ok) return res.status(500).json({ success: false, error: 'Errore lettura guida' });
        
        const existing = await getRes.json();
        const currentUpvotes = Number(existing.fields?.upvotes?.integerValue || '1');
        const updateTime = existing.updateTime;
        
        const patchRes = await httpRequest(`${baseUrl}/guides/${encodeURIComponent(guideId)}?currentDocument.updateTime=${encodeURIComponent(updateTime)}`, {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fields: { upvotes: { integerValue: String(currentUpvotes + 1) } }
          }),
        });
        
        if (patchRes.ok) {
          return res.status(200).json({ success: true, upvotes: currentUpvotes + 1 });
        }
        if (patchRes.status !== 409 && patchRes.status !== 412) {
          return res.status(500).json({ success: false, error: 'Errore upvote' });
        }
      }

      return res.status(409).json({ success: false, error: 'Conflitto upvote, riprova' });
    } catch (err: any) {
      return res.status(502).json({ success: false, error: err?.message || 'Errore upvote' });
    }
  });

  // === Rotte sistema pubblicitario HAVE2WANT ADS (Punti 4-8) ===

  // POST /api/campaigns — crea campagna pubblicitaria completa (idempotente)
  // Stretta di Mano — proposta e conferma
  app.post('/api/handshakes/propose', async (req, res) => {
    const authUserId = resolveUserIdFromHeaders(req.headers);
    const fromUserId = authUserId || String(req.body?.fromUserId || '').trim();
    const toUserId = String(req.body?.toUserId || '').trim();
    if (!fromUserId) {
      return res.status(401).json({ success: false, error: 'Autenticazione richiesta.' });
    }
    const result = await createHandshake(
      {
        UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL,
        UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN,
      },
      {
        listingId: req.body?.listingId,
        fromUserId,
        toUserId,
        message: req.body?.message,
      }
    );
    if (result.error) return res.status(result.status).json({ success: false, error: result.error });
    return res.status(result.status).json({ success: true, duplicate: Boolean(result.duplicate), handshake: result.record });
  });

  app.post('/api/handshakes/confirm', async (req, res) => {
    const authUserId = resolveUserIdFromHeaders(req.headers);
    const userId = authUserId || String(req.body?.userId || '').trim();
    if (!userId) {
      return res.status(401).json({ success: false, error: 'Autenticazione richiesta.' });
    }
    const result = await confirmHandshake(
      {
        UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL,
        UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN,
      },
      { handshakeId: req.body?.handshakeId, userId }
    );
    if (result.error) return res.status(result.status).json({ success: false, error: result.error });
    return res.status(result.status).json({ success: true, handshake: result.record });
  });

  app.post('/api/campaigns', adsAuthMiddleware, async (req, res) => {
    try {
      const body = req.body as CreateCampaignInput;
      const auth = (req as any).adAuth as { userId?: string; role?: string } | undefined;
      if (!auth?.userId) {
        return res.status(401).json({ success: false, error: 'Identità non verificata' });
      }
      if (!body || !body.title || !body.budgetTotal || !body.costPerImpression) {
        return res.status(400).json({ success: false, error: 'Campi obbligatori mancanti: title, budgetTotal, costPerImpression' });
      }
      // L'inserzionista è l'identità verificata; solo la piattaforma può agire per conto terzi.
      const advertiserId = auth.role === 'platform' && body.advertiserId ? body.advertiserId : auth.userId;
      const { campaign, duplicate, pricing } = await adCreateCampaign({ ...body, advertiserId });
      return res.status(duplicate ? 200 : 201).json({
        success: true,
        duplicate,
        campaign,
        pricing,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Errore creazione campagna' });
    }
  });

  // GET /api/ads/campaigns — lista tutte le campagne (incluse draft/pausate)
  app.get('/api/ads/campaigns', adsAuthMiddleware, async (_req, res) => {
    try {
      const campaigns = require('./server/adStore').listAllCampaigns();
      return res.json({ success: true, campaigns, count: campaigns.length });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Errore lista campagne' });
    }
  });

  // POST /api/ads/campaigns/:id/toggle — attiva o sospende una campagna
  app.post('/api/ads/campaigns/:id/toggle', adsAuthMiddleware, async (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body as { status?: 'active' | 'paused' };
      if (!status || !['active', 'paused'].includes(status)) {
        return res.status(400).json({ success: false, error: 'Parametro "status" obbligatorio (active o paused)' });
      }
      const { campaign, error } = await adToggleCampaign(id, status);
      if (error) {
        return res.status(404).json({ success: false, error });
      }
      return res.json({ success: true, campaign });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Errore toggle campagna' });
    }
  });

  // GET /api/feed/ads — feed pubblicitario (campagne attive con creatività, rotazione, limiti)
  app.get('/api/feed/ads', async (_req, res) => {
    try {
      const userId = (_req.query.userId as string) || undefined;
      const result = await adGetAdFeed(userId);
      return res.json({
        success: true,
        ads: result.items,
        count: result.items.length,
        rateLimited: result.rateLimited,
        remaining: result.remaining,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Errore feed pubblicitario' });
    }
  });

  // POST /api/ads/session/token — genera token di sessione firmato monouso
  app.post('/api/ads/session/token', adsAuthMiddleware, async (req, res) => {
    try {
      const { campaignId, ttlMs } = req.body as {
        campaignId?: string;
        ttlMs?: number;
      };
      const auth = (req as any).adAuth as { userId?: string } | undefined;
      // SEC_04 — il proprietario della sessione è l'identità verificata
      const userId = auth?.userId;
      if (!userId || !campaignId) {
        return res.status(400).json({ success: false, error: 'Campi obbligatori: campaignId (identità verificata richiesta)' });
      }
      const token = adCreateSessionToken({ userId, campaignId, ttlMs });
      return res.json({ success: true, token });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Errore creazione token sessione' });
    }
  });

  // POST /api/ads/session/verify — verifica token di sessione firmato
  app.post('/api/ads/session/verify', adsAuthMiddleware, async (req, res) => {
    try {
      const { token, signature } = req.body as { token?: string; signature?: string };
      if (!token || !signature) {
        return res.status(400).json({ success: false, error: 'Campi obbligatori: token, signature' });
      }
      const result = adVerifySessionTokenFull(token, signature);
      return res.json({ success: result.valid, ...result });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Errore verifica token' });
    }
  });

  // POST /api/impressions/certify — certifica un'impressione (atomica con contabilità)
  app.post('/api/impressions/certify', adsAuthMiddleware, async (req, res) => {
    try {
      const body = req.body as CertifyImpressionInput;
      if (!body || !body.campaignId || !body.sessionToken || !body.sessionSignature || !body.idempotencyKey || !body.nonce) {
        return res.status(400).json({ success: false, error: 'Campi obbligatori mancanti: campaignId, sessionToken, sessionSignature, nonce, idempotencyKey' });
      }
      const auth = (req as any).adAuth as { userId?: string } | undefined;
      if (!auth?.userId) {
        return res.status(401).json({ success: false, error: 'Identità non verificata', code: 'UNAUTHENTICATED' });
      }
      // SEC_04 — l'identità dell'impressione è quella verificata, mai quella inviata dal client
      const result = await adCertifyImpression({ ...body, userId: auth.userId });
      if (result.error) {
        return res.status(400).json({ success: false, error: result.error, duplicate: result.duplicate, rateLimited: result.rateLimited });
      }
      return res.status(result.duplicate ? 200 : 201).json({
        success: true,
        duplicate: result.duplicate,
        impression: result.impression,
        reward: result.reward,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Errore certificazione impressione' });
    }
  });

  // POST /api/uploads/presign — presign upload file creativo (storage locale/testnet)
  app.post('/api/uploads/presign', adsAuthMiddleware, async (req, res) => {
    try {
      const body = req.body as { fileName: string; contentType: string; maxSizeBytes?: number };
      if (!body || !body.fileName || !body.contentType) {
        return res.status(400).json({ success: false, error: 'Campi obbligatori: fileName, contentType' });
      }
      const presign = adGetPresignUpload(body);
      return res.json({ success: true, ...presign });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Errore presign upload' });
    }
  });

  // POST /api/ads/creatives — registra una creatività già caricata
  app.post('/api/ads/creatives', adsAuthMiddleware, async (req, res) => {
    try {
      const body = req.body;
      if (!body || !body.type || !body.campaignId) {
        return res.status(400).json({ success: false, error: 'Campi obbligatori: campaignId, type' });
      }
      const creative = await adAddCreative(body.campaignId, body);
      return res.status(201).json({ success: true, creative });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Errore creazione creatività' });
    }
  });

  // POST /api/ads/creatives/:id/review — approva o rifiuta una creatività
  app.post('/api/ads/creatives/:id/review', adsAuthMiddleware, async (req, res) => {
    try {
      const { id } = req.params;
      const auth = (req as any).adAuth;
      const roleCheck = authorizeRole(auth, ['platform']);
      if (!roleCheck.allowed) {
        return res.status(403).json({ success: false, error: roleCheck.error });
      }
      const { approved, rejectionReason } = req.body as { approved?: boolean; rejectionReason?: string };
      if (typeof approved !== 'boolean') {
        return res.status(400).json({ success: false, error: 'Parametro "approved" obbligatorio (boolean)' });
      }
      const creative = await adReviewCreative(id, approved, rejectionReason);
      if (!creative) {
        return res.status(404).json({ success: false, error: 'Creatività non trovata' });
      }
      return res.json({ success: true, creative });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Errore revisione creatività' });
    }
  });

  // POST /api/ads/campaigns/:id/refund — rimborso storno contabile
  app.post('/api/ads/campaigns/:id/refund', adsAuthMiddleware, async (req, res) => {
    try {
      const { id } = req.params;
      const roleCheck = authorizeRole((req as any).adAuth, ['platform']);
      if (!roleCheck.allowed) {
        return res.status(403).json({ success: false, error: roleCheck.error });
      }
      const { amount, idempotencyKey } = req.body as { amount?: number; idempotencyKey?: string };
      if (!amount || !idempotencyKey) {
        return res.status(400).json({ success: false, error: 'Campi obbligatori: amount, idempotencyKey' });
      }
      const result = adRefundCampaign({ campaignId: id, amount, idempotencyKey });
      if (!result.ok) {
        return res.status(400).json({ success: false, error: result.error, duplicate: result.duplicate });
      }
      return res.json({ success: true, duplicate: result.duplicate, entry: result.entry });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Errore rimborso campagna' });
    }
  });

  // POST /api/ads/rewards/:id/reverse — storno reward accreditato
  app.post('/api/ads/rewards/:id/reverse', adsAuthMiddleware, async (req, res) => {
    try {
      const { id } = req.params;
      const roleCheck = authorizeRole((req as any).adAuth, ['platform']);
      if (!roleCheck.allowed) {
        return res.status(403).json({ success: false, error: roleCheck.error });
      }
      const { idempotencyKey } = req.body as { idempotencyKey?: string };
      if (!idempotencyKey) {
        return res.status(400).json({ success: false, error: 'Campo obbligatorio: idempotencyKey' });
      }
      const result = adReverseRewardAction({ rewardId: id, idempotencyKey });
      if (!result.ok) {
        return res.status(400).json({ success: false, error: result.error, duplicate: result.duplicate });
      }
      return res.json({ success: true, duplicate: result.duplicate, entry: result.entry });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Errore storno reward' });
    }
  });

  // GET /api/ads/stats/:campaignId — statistiche campagna con riconciliazione contabile
  app.get('/api/ads/stats/:campaignId', adsAuthMiddleware, async (req, res) => {
    try {
      const { campaignId } = req.params;
      const stats = adGetCampaignStats(campaignId);
      if (!stats.campaign) {
        return res.status(404).json({ success: false, error: 'Campagna non trovata' });
      }
      const auth = (req as any).adAuth as { userId?: string; role?: string } | undefined;
      if (auth?.role !== 'platform' && stats.campaign.advertiserId !== auth?.userId) {
        return res.status(403).json({ success: false, error: 'Campagna di un altro inserzionista' });
      }
      return res.json({ success: true, stats });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Errore statistiche campagna' });
    }
  });

  // GET /api/ads/history/:userId — storico movimenti utente (reward, ledger, impressioni)
  app.get('/api/ads/history/:userId', adsAuthMiddleware, async (req, res) => {
    try {
      const { userId } = req.params;
      const auth = (req as any).adAuth as { userId?: string; role?: string } | undefined;
      if (auth?.role !== 'platform' && String(userId).trim().toLowerCase() !== String(auth?.userId || '').toLowerCase()) {
        return res.status(403).json({ success: false, error: 'Storico di un altro utente' });
      }
      const history = adGetUserAdHistory(userId);
      return res.json({ success: true, history });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Errore storico utente' });
    }
  });

  // GET /api/ads/reconciliation — report riconciliazione contabile globale
  app.get('/api/ads/reconciliation', adsAuthMiddleware, async (req, res) => {
    try {
      const roleCheck = authorizeRole((req as any).adAuth, ['platform']);
      if (!roleCheck.allowed) {
        return res.status(403).json({ success: false, error: roleCheck.error });
      }
      const report = adGetGlobalReconciliation();
      return res.json({ success: true, report });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Errore riconciliazione' });
    }
  });

  // POST /execute — endpoint execute generico (compatibility layer)
  app.post('/execute', async (req, res) => {
    try {
      const { action, payload } = req.body as { action?: string; payload?: Record<string, unknown> };
      if (!action) {
        return res.status(400).json({ success: false, error: 'Parametro "action" obbligatorio' });
      }
      switch (action) {
        case 'campaign_stats': {
          const stats = adGetCampaignStats(String(payload?.campaignId || ''));
          return res.json({ success: true, action, stats });
        }
        case 'global_reconciliation': {
          const report = adGetGlobalReconciliation();
          return res.json({ success: true, action, report });
        }
        default:
          return res.status(400).json({ success: false, error: `Azione non supportata: ${action}` });
      }
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Errore execute' });
    }
  });

  // === Rotte ordini creativi e servizi creativi (Punto 9) ===
  // Tutte protette da autenticazione, autorizzazione per ruolo e rate limiting.

  // POST /api/ads/orders — crea ordine creativo (banner o video)
  app.post(
    '/api/ads/orders',
    adsAuthMiddleware,
    adsRateLimitMiddleware,
    adsRoleMiddleware(['advertiser', 'creator', 'platform']),
    async (req, res) => {
      try {
        const auth = (req as any).adAuth;
        const body = req.body as CreateCreativeOrderInput;
        if (!body || !body.title || !body.type) {
          return res.status(400).json({
            success: false,
            error: 'Campi obbligatori: title, type (banner o video)',
            code: 'VALIDATION_ERROR',
          });
        }
        if (!['banner', 'video'].includes(body.type)) {
          return res.status(400).json({
            success: false,
            error: 'type deve essere "banner" o "video"',
            code: 'VALIDATION_ERROR',
          });
        }
        // L'advertiser è l'utente autenticato se non specificato diversamente
        const advertiserId = body.advertiserId || auth.userId;
        const order = adCreateOrder({
          ...body,
          advertiserId,
          advertiserUsername: body.advertiserUsername,
        });
        writeAuditLog({
          action: 'ads_order_create',
          userId: auth.userId,
          role: auth.role,
          ip: req.ip,
          path: req.path,
          method: req.method,
          status: 201,
          success: true,
          details: { orderId: order.id, type: order.type },
        });
        return res.status(201).json({ success: true, order });
      } catch (err: any) {
        writeAuditLog({
          action: 'ads_order_create_fail',
          userId: (req as any).adAuth?.userId,
          ip: req.ip,
          path: req.path,
          method: req.method,
          status: 500,
          success: false,
          error: err?.message || 'Errore creazione ordine',
        });
        return res.status(500).json({ success: false, error: err?.message || 'Errore creazione ordine' });
      }
    }
  );

  // GET /api/ads/orders — lista ordini (filtri opzionali: advertiserId, creatorId, status)
  app.get(
    '/api/ads/orders',
    adsAuthMiddleware,
    adsRateLimitMiddleware,
    adsRoleMiddleware(['advertiser', 'creator', 'platform', 'user']),
    async (req, res) => {
      try {
        const auth = (req as any).adAuth;
        const { advertiserId, creatorId, status } = req.query as {
          advertiserId?: string;
          creatorId?: string;
          status?: string;
        };
        let orders = adListAllOrders();
        if (advertiserId) {
          orders = orders.filter((o) => o.advertiserId === advertiserId);
        }
        if (creatorId) {
          orders = orders.filter((o) => o.creatorId === creatorId);
        }
        if (status) {
          orders = orders.filter((o) => o.status === status);
        }
        // Un utente normale vede solo i propri ordini (come advertiser)
        if (auth.role === 'user' && !advertiserId) {
          orders = orders.filter((o) => o.advertiserId === auth.userId);
        }
        return res.json({ success: true, orders, count: orders.length });
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || 'Errore lista ordini' });
      }
    }
  );

  // GET /api/ads/orders/:id — dettaglio ordine
  app.get(
    '/api/ads/orders/:id',
    adsAuthMiddleware,
    adsRateLimitMiddleware,
    adsRoleMiddleware(['advertiser', 'creator', 'platform', 'user']),
    async (req, res) => {
      try {
        const { id } = req.params;
        const order = adGetOrder(id);
        if (!order) {
          return res.status(404).json({ success: false, error: 'Ordine non trovato' });
        }
        const auth = (req as any).adAuth;
        // Un utente può vedere solo i propri ordini (salvo platform)
        if (auth.role === 'user' && order.advertiserId !== auth.userId && auth.role !== 'platform') {
          return res.status(403).json({ success: false, error: 'Accesso negato a questo ordine' });
        }
        return res.json({ success: true, order });
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || 'Errore dettaglio ordine' });
      }
    }
  );

  // POST /api/ads/orders/:id/assign — assegna un creator all'ordine
  app.post(
    '/api/ads/orders/:id/assign',
    adsAuthMiddleware,
    adsRateLimitMiddleware,
    adsRoleMiddleware(['advertiser', 'platform']),
    async (req, res) => {
      try {
        const { id } = req.params;
        const { creatorId, creatorUsername } = req.body as { creatorId?: string; creatorUsername?: string };
        if (!creatorId) {
          return res.status(400).json({ success: false, error: 'Campo obbligatorio: creatorId' });
        }
        const order = adGetOrder(id);
        if (!order) {
          return res.status(404).json({ success: false, error: 'Ordine non trovato' });
        }
        const auth = (req as any).adAuth;
        if (auth.role !== 'platform' && order.advertiserId !== auth.userId) {
          return res.status(403).json({ success: false, error: 'Accesso negato a questo ordine' });
        }
        const updated = adAssignCreator(id, creatorId, creatorUsername);
        return res.json({ success: true, order: updated });
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || 'Errore assegnazione creator' });
      }
    }
  );

  // POST /api/ads/orders/:id/draft — invia bozza/file per un ordine creativo
  app.post(
    '/api/ads/orders/:id/draft',
    adsAuthMiddleware,
    adsRateLimitMiddleware,
    adsRoleMiddleware(['advertiser', 'creator', 'platform']),
    async (req, res) => {
      try {
        const { id } = req.params;
        const auth = (req as any).adAuth;
        const body = req.body as SubmitDraftInput;
        if (!body || !body.fileKey || !body.fileUrl || !body.fileName || !body.mimeType) {
          return res.status(400).json({
            success: false,
            error: 'Campi obbligatori: fileKey, fileUrl, fileName, mimeType',
            code: 'VALIDATION_ERROR',
          });
        }
        // Validazione MIME e dimensione (sicurezza punto 12)
        const fileValidation = validateFileUpload({
          fileName: body.fileName,
          mimeType: body.mimeType,
          sizeBytes: body.sizeBytes,
        });
        if (!fileValidation.valid) {
          return res.status(400).json({ success: false, error: fileValidation.error, code: 'VALIDATION_ERROR' });
        }
        // Protezione SSRF sull'URL del file
        const urlCheck = validateUrlNoSsrf(body.fileUrl);
        if (!urlCheck.safe) {
          return res.status(400).json({ success: false, error: urlCheck.error, code: 'SSRF_BLOCKED' });
        }

        const result = adSubmitDraft(id, {
          ...body,
          uploadedBy: auth.userId,
        });
        if (!result.order) {
          return res.status(404).json({ success: false, error: result.error || 'Ordine non trovato' });
        }
        writeAuditLog({
          action: 'ads_order_draft',
          userId: auth.userId,
          role: auth.role,
          ip: req.ip,
          path: req.path,
          method: req.method,
          status: 200,
          success: true,
          details: { orderId: id, fileId: result.file?.id },
        });
        return res.json({ success: true, order: result.order, file: result.file });
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || 'Errore invio bozza' });
      }
    }
  );

  // POST /api/ads/orders/:id/review — approva, richiede revisione o rifiuta un ordine
  app.post(
    '/api/ads/orders/:id/review',
    adsAuthMiddleware,
    adsRateLimitMiddleware,
    adsRoleMiddleware(['advertiser', 'creator', 'platform']),
    async (req, res) => {
      try {
        const { id } = req.params;
        const auth = (req as any).adAuth;
        const body = req.body as ReviewOrderInput;
        if (!body || !body.action) {
          return res.status(400).json({
            success: false,
            error: 'Campo obbligatorio: action (approve, request_revision, reject)',
            code: 'VALIDATION_ERROR',
          });
        }
        if (!['approve', 'request_revision', 'reject'].includes(body.action)) {
          return res.status(400).json({
            success: false,
            error: 'action deve essere approve, request_revision o reject',
            code: 'VALIDATION_ERROR',
          });
        }
        const result = adReviewOrder(id, {
          ...body,
          reviewerId: auth.userId,
          reviewerRole: auth.role,
        });
        if (!result.order) {
          return res.status(404).json({ success: false, error: result.error || 'Ordine non trovato' });
        }
        writeAuditLog({
          action: `ads_order_review_${body.action}`,
          userId: auth.userId,
          role: auth.role,
          ip: req.ip,
          path: req.path,
          method: req.method,
          status: 200,
          success: true,
          details: { orderId: id, notes: body.notes },
        });
        return res.json({ success: true, order: result.order });
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || 'Errore revisione ordine' });
      }
    }
  );

  // POST /api/ads/orders/:id/status — cambio stato ordine
  app.post(
    '/api/ads/orders/:id/status',
    adsAuthMiddleware,
    adsRateLimitMiddleware,
    adsRoleMiddleware(['advertiser', 'creator', 'platform']),
    async (req, res) => {
      try {
        const { id } = req.params;
        const auth = (req as any).adAuth;
        const body = req.body as ChangeOrderStatusInput;
        if (!body || !body.status) {
          return res.status(400).json({
            success: false,
            error: 'Campo obbligatorio: status',
            code: 'VALIDATION_ERROR',
          });
        }
        const validStatuses = [
          'requested', 'in_production', 'draft_submitted', 'revision_requested',
          'approved', 'rejected', 'completed', 'cancelled',
        ];
        if (!validStatuses.includes(body.status)) {
          return res.status(400).json({
            success: false,
            error: `status non valido. Valori ammessi: ${validStatuses.join(', ')}`,
            code: 'VALIDATION_ERROR',
          });
        }
        const order = adUpdateOrderStatus(id, body.status, auth.userId, body.reason);
        if (!order) {
          return res.status(404).json({ success: false, error: 'Ordine non trovato' });
        }
        writeAuditLog({
          action: 'ads_order_status_change',
          userId: auth.userId,
          role: auth.role,
          ip: req.ip,
          path: req.path,
          method: req.method,
          status: 200,
          success: true,
          details: { orderId: id, newStatus: body.status, reason: body.reason },
        });
        return res.json({ success: true, order });
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || 'Errore cambio stato ordine' });
      }
    }
  );

  // GET /api/ads/orders/:id/messages — storico messaggi di un ordine
  app.get(
    '/api/ads/orders/:id/messages',
    adsAuthMiddleware,
    adsRateLimitMiddleware,
    adsRoleMiddleware(['advertiser', 'creator', 'platform', 'user']),
    async (req, res) => {
      try {
        const { id } = req.params;
        const order = adGetOrder(id);
        if (!order) {
          return res.status(404).json({ success: false, error: 'Ordine non trovato' });
        }
        const auth = (req as any).adAuth;
        if (auth.role === 'user' && order.advertiserId !== auth.userId) {
          return res.status(403).json({ success: false, error: 'Accesso negato' });
        }
        const messages = adListOrderMessages(id);
        return res.json({ success: true, messages, count: messages.length });
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || 'Errore storico messaggi' });
      }
    }
  );

  // POST /api/ads/orders/:id/messages — invia messaggio in un ordine
  app.post(
    '/api/ads/orders/:id/messages',
    adsAuthMiddleware,
    adsRateLimitMiddleware,
    adsRoleMiddleware(['advertiser', 'creator', 'platform']),
    async (req, res) => {
      try {
        const { id } = req.params;
        const auth = (req as any).adAuth;
        const { content, fileId } = req.body as { content?: string; fileId?: string };
        if (!content || typeof content !== 'string') {
          return res.status(400).json({
            success: false,
            error: 'Campo obbligatorio: content',
            code: 'VALIDATION_ERROR',
          });
        }
        const message = adAddOrderMessage(id, auth.userId, auth.role, content, fileId);
        if (!message) {
          return res.status(404).json({ success: false, error: 'Ordine non trovato' });
        }
        writeAuditLog({
          action: 'ads_order_message',
          userId: auth.userId,
          role: auth.role,
          ip: req.ip,
          path: req.path,
          method: req.method,
          status: 201,
          success: true,
          details: { orderId: id, messageId: message.id },
        });
        return res.status(201).json({ success: true, message });
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || 'Errore invio messaggio' });
      }
    }
  );

  // POST /api/ads/orders/:id/link-creative — collega ordine approvato a creatività pubblicitaria
  app.post(
    '/api/ads/orders/:id/link-creative',
    adsAuthMiddleware,
    adsRateLimitMiddleware,
    adsRoleMiddleware(['advertiser', 'creator', 'platform']),
    async (req, res) => {
      try {
        const { id } = req.params;
        const { creativeId } = req.body as { creativeId?: string };
        if (!creativeId) {
          return res.status(400).json({
            success: false,
            error: 'Campo obbligatorio: creativeId',
            code: 'VALIDATION_ERROR',
          });
        }
        const result = adLinkOrderToCreative(id, creativeId);
        if (!result.order) {
          return res.status(400).json({ success: false, error: result.error || 'Ordine non trovato' });
        }
        writeAuditLog({
          action: 'ads_order_link_creative',
          userId: (req as any).adAuth?.userId,
          ip: req.ip,
          path: req.path,
          method: req.method,
          status: 200,
          success: true,
          details: { orderId: id, creativeId },
        });
        return res.json({ success: true, order: result.order, creative: result.creative });
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || 'Errore collegamento creatività' });
      }
    }
  );

  // DELETE /api/ads/orders/:id — elimina un ordine (solo platform o proprietario)
  app.delete(
    '/api/ads/orders/:id',
    adsAuthMiddleware,
    adsRateLimitMiddleware,
    adsRoleMiddleware(['advertiser', 'creator', 'platform']),
    async (req, res) => {
      try {
        const { id } = req.params;
        const auth = (req as any).adAuth;
        const order = adGetOrder(id);
        if (!order) {
          return res.status(404).json({ success: false, error: 'Ordine non trovato' });
        }
        // Solo platform può eliminare qualsiasi ordine; advertiser/creator solo i propri
        if (auth.role !== 'platform' && order.advertiserId !== auth.userId) {
          return res.status(403).json({ success: false, error: 'Accesso negato' });
        }
        const deleted = adDeleteOrder(id);
        if (!deleted) {
          return res.status(404).json({ success: false, error: 'Ordine non trovato' });
        }
        writeAuditLog({
          action: 'ads_order_delete',
          userId: auth.userId,
          role: auth.role,
          ip: req.ip,
          path: req.path,
          method: req.method,
          status: 200,
          success: true,
          details: { orderId: id },
        });
        return res.json({ success: true });
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || 'Errore eliminazione ordine' });
      }
    }
  );

  // === Rotte audit log (Punto 10/12) ===
  // GET /api/ads/audit — recupera le voci di audit log (solo platform)
  app.get(
    '/api/ads/audit',
    adsAuthMiddleware,
    adsRateLimitMiddleware,
    adsRoleMiddleware(['platform']),
    async (_req, res) => {
      try {
        const limit = parseInt((_req.query.limit as string) || '100', 10);
        const entries = getAuditLog(limit);
        return res.json({ success: true, audit: entries, count: entries.length });
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || 'Errore lettura audit log' });
      }
    }
  );

  // === Rotte Provider Registry (Punti 3, 11, 14) ===
  // AdCreative 1.0 retrocompatibile: layer parallelo, non tocca le rotte esistenti.

  // GET /api/ads/providers — lista provider registrati e disponibili
  app.get(
    '/api/ads/providers',
    adsAuthMiddleware,
    adsRateLimitMiddleware,
    adsRoleMiddleware(['advertiser', 'creator', 'platform', 'user']),
    async (_req, res) => {
      try {
        const providers = adProviderRegistry.getAdapters().map((a) => ({
          name: a.name,
          priority: a.priority,
          available: a.isAvailable(),
        }));
        return res.json({ success: true, providers, count: providers.length });
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || 'Errore lista provider' });
      }
    }
  );

  // GET /api/ads/provider/health — health-check di tutti i provider
  app.get(
    '/api/ads/provider/health',
    adsAuthMiddleware,
    adsRateLimitMiddleware,
    adsRoleMiddleware(['advertiser', 'creator', 'platform', 'user']),
    async (_req, res) => {
      try {
        const health = await adProviderRegistry.healthCheckAll();
        return res.json({ success: true, health, count: health.length });
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || 'Errore health-check provider' });
      }
    }
  );

  // POST /api/ads/provider/moderate — moderazione creatività con failover
  app.post(
    '/api/ads/provider/moderate',
    adsAuthMiddleware,
    adsRateLimitMiddleware,
    adsRoleMiddleware(['advertiser', 'creator', 'platform']),
    async (req, res) => {
      try {
        const auth = (req as any).adAuth;
        const body = req.body as ModerationInput & { idempotencyKey?: string };
        if (!body || typeof body.text !== 'string') {
          return res.status(400).json({ success: false, error: 'Campo obbligatorio: text', code: 'VALIDATION_ERROR' });
        }
        const result = await adProviderRegistry.moderateWithFailover({ text: body.text, creativeId: body.creativeId });
        writeAuditLog({
          action: 'ads_provider_moderate',
          userId: auth.userId,
          role: auth.role,
          ip: req.ip,
          path: req.path,
          method: req.method,
          status: 200,
          success: true,
          details: { provider: result.provider, allowed: result.allowed, score: result.score },
        });
        return res.json({ success: true, moderation: result });
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || 'Errore moderazione provider' });
      }
    }
  );

  // POST /api/ads/provider/analyze — analisi metadati/OCR testuale con failover
  app.post(
    '/api/ads/provider/analyze',
    adsAuthMiddleware,
    adsRateLimitMiddleware,
    adsRoleMiddleware(['advertiser', 'creator', 'platform']),
    async (req, res) => {
      try {
        const auth = (req as any).adAuth;
        const body = req.body as AnalyzeInput & { idempotencyKey?: string };
        if (!body || (!body.text && !body.imageDataUrl)) {
          return res.status(400).json({
            success: false,
            error: 'Campo obbligatorio: text o imageDataUrl',
            code: 'VALIDATION_ERROR',
          });
        }
        const result = await adProviderRegistry.analyzeWithFailover({
          text: body.text,
          imageDataUrl: body.imageDataUrl,
          creativeId: body.creativeId,
        });
        writeAuditLog({
          action: 'ads_provider_analyze',
          userId: auth.userId,
          role: auth.role,
          ip: req.ip,
          path: req.path,
          method: req.method,
          status: 200,
          success: true,
          details: { provider: result.provider, brandSafety: result.brandSafety },
        });
        return res.json({ success: true, analysis: result });
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || 'Errore analisi provider' });
      }
    }
  );

  // POST /api/ads/provider/generate-asset — generazione asset con failover
  app.post(
    '/api/ads/provider/generate-asset',
    adsAuthMiddleware,
    adsRateLimitMiddleware,
    adsRoleMiddleware(['advertiser', 'creator', 'platform']),
    async (req, res) => {
      try {
        const auth = (req as any).adAuth;
        const body = req.body as GenerateAssetInput & { idempotencyKey?: string };
        if (!body || !body.title) {
          return res.status(400).json({ success: false, error: 'Campo obbligatorio: title', code: 'VALIDATION_ERROR' });
        }
        if (!['banner', 'video'].includes(body.type)) {
          return res.status(400).json({ success: false, error: 'type deve essere banner o video', code: 'VALIDATION_ERROR' });
        }
        // Protezione SSRF su logoUrl/fileUrl se presenti
        if (body.logoUrl) {
          const logoCheck = validateUrlNoSsrf(body.logoUrl);
          if (!logoCheck.safe) {
            return res.status(400).json({ success: false, error: logoCheck.error, code: 'SSRF_BLOCKED' });
          }
        }
        if (body.fileUrl) {
          const fileCheck = validateUrlNoSsrf(body.fileUrl);
          if (!fileCheck.safe) {
            return res.status(400).json({ success: false, error: fileCheck.error, code: 'SSRF_BLOCKED' });
          }
        }
        const result = await adProviderRegistry.generateAssetWithFailover({
          type: body.type,
          title: body.title,
          cta: body.cta,
          width: body.width,
          height: body.height,
          logoUrl: body.logoUrl,
          fileUrl: body.fileUrl,
        });
        writeAuditLog({
          action: 'ads_provider_generate_asset',
          userId: auth.userId,
          role: auth.role,
          ip: req.ip,
          path: req.path,
          method: req.method,
          status: 200,
          success: true,
          details: { provider: result.provider, type: result.mimeType },
        });
        return res.json({ success: true, asset: result });
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || 'Errore generazione asset provider' });
      }
    }
  );

  // === Rotte Creative Studio / Progetti e Media (Punto 1) ===

  // GET /api/ads/creative/projects — lista progetti dell'advertiser autenticato
  app.get(
    '/api/ads/creative/projects',
    adsAuthMiddleware,
    adsRateLimitMiddleware,
    adsRoleMiddleware(['advertiser', 'creator', 'platform', 'user']),
    async (req, res) => {
      try {
        const auth = (req as any).adAuth;
        const advertiserId = (req.query.advertiserId as string) || auth.userId;
        const projects = adListProjectsByAdvertiser(advertiserId);
        return res.json({ success: true, projects, count: projects.length });
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || 'Errore lista progetti' });
      }
    }
  );

  // POST /api/ads/creative/projects — crea progetto creativo
  app.post(
    '/api/ads/creative/projects',
    adsAuthMiddleware,
    adsRateLimitMiddleware,
    adsRoleMiddleware(['advertiser', 'creator', 'platform']),
    async (req, res) => {
      try {
        const auth = (req as any).adAuth;
        const body = req.body as {
          name: string;
          type: 'banner' | 'video';
          canvasState: Record<string, unknown>;
          width: number;
          height: number;
          format?: string;
        };
        if (!body || !body.name || !body.type || !body.canvasState) {
          return res.status(400).json({
            success: false,
            error: 'Campi obbligatori: name, type, canvasState',
            code: 'VALIDATION_ERROR',
          });
        }
        if (!['banner', 'video'].includes(body.type)) {
          return res.status(400).json({ success: false, error: 'type deve essere banner o video', code: 'VALIDATION_ERROR' });
        }
        if (!Number.isFinite(body.width) || !Number.isFinite(body.height) || body.width <= 0 || body.height <= 0) {
          return res.status(400).json({ success: false, error: 'width e height devono essere numeri positivi', code: 'VALIDATION_ERROR' });
        }
        const project = adCreateProject({
          advertiserId: auth.userId,
          advertiserUsername: (auth as any).username,
          name: body.name,
          type: body.type,
          canvasState: body.canvasState,
          width: body.width,
          height: body.height,
          format: body.format,
        });
        writeAuditLog({
          action: 'ads_creative_project_create',
          userId: auth.userId,
          role: auth.role,
          ip: req.ip,
          path: req.path,
          method: req.method,
          status: 201,
          success: true,
          details: { projectId: project.id, type: project.type },
        });
        return res.status(201).json({ success: true, project });
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || 'Errore creazione progetto' });
      }
    }
  );

  // GET /api/ads/creative/projects/:id — dettaglio progetto
  app.get(
    '/api/ads/creative/projects/:id',
    adsAuthMiddleware,
    adsRateLimitMiddleware,
    adsRoleMiddleware(['advertiser', 'creator', 'platform', 'user']),
    async (req, res) => {
      try {
        const { id } = req.params;
        const project = adGetProject(id);
        if (!project) {
          return res.status(404).json({ success: false, error: 'Progetto non trovato' });
        }
        const auth = (req as any).adAuth;
        if (auth.role !== 'platform' && project.advertiserId !== auth.userId) {
          return res.status(403).json({ success: false, error: 'Accesso negato a questo progetto' });
        }
        return res.json({ success: true, project });
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || 'Errore dettaglio progetto' });
      }
    }
  );

  // PUT /api/ads/creative/projects/:id — aggiorna progetto
  app.put(
    '/api/ads/creative/projects/:id',
    adsAuthMiddleware,
    adsRateLimitMiddleware,
    adsRoleMiddleware(['advertiser', 'creator', 'platform']),
    async (req, res) => {
      try {
        const { id } = req.params;
        const auth = (req as any).adAuth;
        const project = adGetProject(id);
        if (!project) {
          return res.status(404).json({ success: false, error: 'Progetto non trovato' });
        }
        if (auth.role !== 'platform' && project.advertiserId !== auth.userId) {
          return res.status(403).json({ success: false, error: 'Accesso negato a questo progetto' });
        }
        const body = req.body as Partial<{
          name: string;
          canvasState: Record<string, unknown>;
          width: number;
          height: number;
          format: string;
          status: 'draft' | 'exported' | 'submitted';
          exportedUrl: string;
          mimeType: string;
          campaignId: string;
          orderId: string;
        }>;
        const updated = adUpdateProject(id, body);
        if (!updated) {
          return res.status(404).json({ success: false, error: 'Progetto non trovato' });
        }
        writeAuditLog({
          action: 'ads_creative_project_update',
          userId: auth.userId,
          role: auth.role,
          ip: req.ip,
          path: req.path,
          method: req.method,
          status: 200,
          success: true,
          details: { projectId: id },
        });
        return res.json({ success: true, project: updated });
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || 'Errore aggiornamento progetto' });
      }
    }
  );

  // DELETE /api/ads/creative/projects/:id — elimina progetto
  app.delete(
    '/api/ads/creative/projects/:id',
    adsAuthMiddleware,
    adsRateLimitMiddleware,
    adsRoleMiddleware(['advertiser', 'creator', 'platform']),
    async (req, res) => {
      try {
        const { id } = req.params;
        const auth = (req as any).adAuth;
        const project = adGetProject(id);
        if (!project) {
          return res.status(404).json({ success: false, error: 'Progetto non trovato' });
        }
        if (auth.role !== 'platform' && project.advertiserId !== auth.userId) {
          return res.status(403).json({ success: false, error: 'Accesso negato a questo progetto' });
        }
        const deleted = adDeleteProject(id);
        if (!deleted) {
          return res.status(404).json({ success: false, error: 'Progetto non trovato' });
        }
        writeAuditLog({
          action: 'ads_creative_project_delete',
          userId: auth.userId,
          role: auth.role,
          ip: req.ip,
          path: req.path,
          method: req.method,
          status: 200,
          success: true,
          details: { projectId: id },
        });
        return res.json({ success: true });
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || 'Errore eliminazione progetto' });
      }
    }
  );

  // POST /api/ads/creative/projects/:id/export — segna progetto come esportato
  app.post(
    '/api/ads/creative/projects/:id/export',
    adsAuthMiddleware,
    adsRateLimitMiddleware,
    adsRoleMiddleware(['advertiser', 'creator', 'platform']),
    async (req, res) => {
      try {
        const { id } = req.params;
        const auth = (req as any).adAuth;
        const { exportedUrl, mimeType } = req.body as { exportedUrl?: string; mimeType?: string };
        if (!exportedUrl || !mimeType) {
          return res.status(400).json({ success: false, error: 'Campi obbligatori: exportedUrl, mimeType', code: 'VALIDATION_ERROR' });
        }
        const project = adGetProject(id);
        if (!project) {
          return res.status(404).json({ success: false, error: 'Progetto non trovato' });
        }
        if (auth.role !== 'platform' && project.advertiserId !== auth.userId) {
          return res.status(403).json({ success: false, error: 'Accesso negato a questo progetto' });
        }
        const updated = adExportProject(id, exportedUrl, mimeType);
        if (!updated) {
          return res.status(404).json({ success: false, error: 'Progetto non trovato' });
        }
        return res.json({ success: true, project: updated });
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || 'Errore esportazione progetto' });
      }
    }
  );

  // GET /api/ads/creative/media — lista libreria media dell'advertiser
  app.get(
    '/api/ads/creative/media',
    adsAuthMiddleware,
    adsRateLimitMiddleware,
    adsRoleMiddleware(['advertiser', 'creator', 'platform', 'user']),
    async (req, res) => {
      try {
        const auth = (req as any).adAuth;
        const advertiserId = (req.query.advertiserId as string) || auth.userId;
        const media = adListMediaByAdvertiser(advertiserId);
        return res.json({ success: true, media, count: media.length });
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || 'Errore lista media' });
      }
    }
  );

  // POST /api/ads/creative/media — aggiunge un elemento alla libreria media
  app.post(
    '/api/ads/creative/media',
    adsAuthMiddleware,
    adsRateLimitMiddleware,
    adsRoleMiddleware(['advertiser', 'creator', 'platform']),
    async (req, res) => {
      try {
        const auth = (req as any).adAuth;
        const body = req.body as {
          fileKey: string;
          fileUrl: string;
          fileName: string;
          mimeType: string;
          sizeBytes: number;
          tags?: string[];
        };
        if (!body || !body.fileKey || !body.fileUrl || !body.fileName || !body.mimeType) {
          return res.status(400).json({
            success: false,
            error: 'Campi obbligatori: fileKey, fileUrl, fileName, mimeType',
            code: 'VALIDATION_ERROR',
          });
        }
        const fileValidation = validateFileUpload({
          fileName: body.fileName,
          mimeType: body.mimeType,
          sizeBytes: body.sizeBytes,
        });
        if (!fileValidation.valid) {
          return res.status(400).json({ success: false, error: fileValidation.error, code: 'VALIDATION_ERROR' });
        }
        const urlCheck = validateUrlNoSsrf(body.fileUrl);
        if (!urlCheck.safe) {
          return res.status(400).json({ success: false, error: urlCheck.error, code: 'SSRF_BLOCKED' });
        }
        const media = adAddMedia({
          advertiserId: auth.userId,
          fileKey: body.fileKey,
          fileUrl: body.fileUrl,
          fileName: body.fileName,
          mimeType: body.mimeType,
          sizeBytes: body.sizeBytes,
          tags: body.tags,
        });
        writeAuditLog({
          action: 'ads_creative_media_add',
          userId: auth.userId,
          role: auth.role,
          ip: req.ip,
          path: req.path,
          method: req.method,
          status: 201,
          success: true,
          details: { mediaId: media.id, mimeType: media.mimeType },
        });
        return res.status(201).json({ success: true, media });
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || 'Errore aggiunta media' });
      }
    }
  );

  // DELETE /api/ads/creative/media/:id — elimina elemento media
  app.delete(
    '/api/ads/creative/media/:id',
    adsAuthMiddleware,
    adsRateLimitMiddleware,
    adsRoleMiddleware(['advertiser', 'creator', 'platform']),
    async (req, res) => {
      try {
        const { id } = req.params;
        const auth = (req as any).adAuth;
        const media = adGetMedia(id);
        if (!media) {
          return res.status(404).json({ success: false, error: 'Media non trovato' });
        }
        if (auth.role !== 'platform' && media.advertiserId !== auth.userId) {
          return res.status(403).json({ success: false, error: 'Accesso negato a questo media' });
        }
        const deleted = adDeleteMedia(id);
        if (!deleted) {
          return res.status(404).json({ success: false, error: 'Media non trovato' });
        }
        writeAuditLog({
          action: 'ads_creative_media_delete',
          userId: auth.userId,
          role: auth.role,
          ip: req.ip,
          path: req.path,
          method: req.method,
          status: 200,
          success: true,
          details: { mediaId: id },
        });
        return res.json({ success: true });
      } catch (err: any) {
        return res.status(500).json({ success: false, error: err?.message || 'Errore eliminazione media' });
      }
    }
  );

  // 4. Integrazione Vite (dev) o Dist (produzione)
  const isRunningCompiledServer = Boolean(process.argv[1] && process.argv[1].endsWith('server.cjs'));
  const hasBuiltDist = fs.existsSync(path.join(distDir, 'index.html'));
  const isProd = process.env.NODE_ENV === 'production' || (isRunningCompiledServer && hasBuiltDist);

  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.txt')) {
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        }
      },
    }));

    app.get('*', (req, res) => {
      const cleanPath = req.path.replace(/\/$/, '');
      if (cleanPath === '/validation-key.txt' || req.url.includes('validation-key.txt')) {
        return sendValidationKey(req, res);
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
  });

  server.on('error', (err: any) => {
    if (err.code === 'EADDRINUSE') {
      console.warn(`Port ${PORT} already in use, exiting for supervisor restart...`);
      process.exit(1);
    } else {
      console.error('Server error:', err);
      process.exit(1);
    }
  });

  process.on('SIGTERM', () => {
    server.close(() => process.exit(0));
  });
  process.on('SIGINT', () => {
    server.close(() => process.exit(0));
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
