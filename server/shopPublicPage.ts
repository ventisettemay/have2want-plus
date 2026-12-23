// Pagina web pubblica del negozio, generata dal Worker.
// Regole: solo campi espressamente pubblicabili, nessuna chiave nel documento
// servito al visitatore, nessun dato personale senza consenso esplicito.

import appletConfig from '../firebase-applet-config.json';

const SHOP_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const MAX_NAME = 200;
const MAX_TEXT = 400;
const MAX_DESCRIPTION = 1200;
const MAX_URL = 500;
const FETCH_TIMEOUT_MS = 5000;

export interface ShopPageEnv {
  FIREBASE_PROJECT_ID?: string;
  FIREBASE_FIRESTORE_DATABASE_ID?: string;
  FIREBASE_WEB_API_KEY?: string;
  VITE_FIREBASE_API_KEY?: string;
}

export interface PublicShop {
  id: string;
  name: string;
  category: string;
  categoryLabel: string;
  city: string;
  region: string;
  description: string;
  imageUrl: string;
  hours: string;
  website: string;
  badge: string;
  contact: string;
  piAccepted: boolean;
  fiatAccepted: boolean;
}

export type PublicShopResult =
  | { ok: true; shop: PublicShop }
  | { ok: false; reason: 'invalid_id' | 'not_found' | 'unavailable' | 'error' };

export function isValidShopId(shopId: string): boolean {
  return SHOP_ID_PATTERN.test(String(shopId ?? ''));
}

export function buildShopUrl(origin: string, shopId: string): string {
  return `${String(origin).replace(/\/+$/, '')}/negozio/${encodeURIComponent(shopId)}`;
}

export function buildShopQrUrl(origin: string, shopId: string): string {
  return `${String(origin).replace(/\/+$/, '')}/api/shop/public/${encodeURIComponent(shopId)}/qr.svg`;
}

export function buildAppUrl(origin: string, shopId?: string): string {
  const base = String(origin).replace(/\/+$/, '');
  return shopId ? `${base}/?negozio=${encodeURIComponent(shopId)}` : `${base}/`;
}

function asText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, maxLength);
}

function asHttpUrl(value: unknown, maxLength: number = MAX_URL): string {
  const raw = asText(value, maxLength);
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

function asFlag(value: unknown): boolean {
  return value === true || value === 'true';
}

// Proiezione pubblica: elenco chiuso. Tutto ciò che non è qui non esce dal server.
export function toPublicShop(shopId: string, doc: Record<string, unknown> | null): PublicShop | null {
  if (!doc || typeof doc !== 'object') return null;
  const name = asText(doc.name, MAX_NAME);
  if (!name) return null;
  const publicContact = asFlag(doc.publicContact);
  return {
    id: shopId,
    name,
    category: asText(doc.category, MAX_TEXT),
    categoryLabel: asText(doc.categoryLabel, MAX_TEXT),
    city: asText(doc.city, MAX_TEXT),
    region: asText(doc.region, MAX_TEXT),
    description: asText(doc.description, MAX_DESCRIPTION),
    imageUrl: asHttpUrl(doc.imageUrl),
    hours: asText(doc.hours, MAX_TEXT),
    website: asHttpUrl(doc.website),
    badge: asText(doc.badge, 80),
    contact: publicContact ? asText(doc.phone, 60) : '',
    piAccepted: asFlag(doc.piAccepted),
    fiatAccepted: asFlag(doc.fiatAccepted),
  };
}

function fromFirestoreValue(value: any): unknown {
  if (!value || typeof value !== 'object') return null;
  if ('stringValue' in value) return value.stringValue;
  if ('booleanValue' in value) return value.booleanValue;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return Number(value.doubleValue);
  if ('timestampValue' in value) return value.timestampValue;
  if ('nullValue' in value) return null;
  if ('arrayValue' in value) {
    const values = value.arrayValue?.values;
    return Array.isArray(values) ? values.map(fromFirestoreValue) : [];
  }
  if ('mapValue' in value) {
    const fields = value.mapValue?.fields;
    return fields && typeof fields === 'object' ? fromFirestoreDocument(fields) : {};
  }
  return null;
}

function fromFirestoreDocument(fields: Record<string, any>): Record<string, unknown> {
  const doc: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields || {})) {
    doc[key] = fromFirestoreValue(value);
  }
  return doc;
}

function resolveFirestore(env: ShopPageEnv) {
  const projectId = String(env.FIREBASE_PROJECT_ID || appletConfig.projectId || '').trim();
  const databaseId = String(
    env.FIREBASE_FIRESTORE_DATABASE_ID || appletConfig.firestoreDatabaseId || '(default)'
  ).trim();
  const apiKey = String(env.FIREBASE_WEB_API_KEY || env.VITE_FIREBASE_API_KEY || '').trim();
  return { projectId, databaseId, apiKey };
}

export async function fetchPublicShop(
  env: ShopPageEnv,
  shopId: string,
  fetchImpl: typeof fetch = fetch
): Promise<PublicShopResult> {
  if (!isValidShopId(shopId)) return { ok: false, reason: 'invalid_id' };
  const { projectId, databaseId, apiKey } = resolveFirestore(env);
  if (!projectId || !apiKey) return { ok: false, reason: 'unavailable' };

  const url =
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}` +
    `/databases/${encodeURIComponent(databaseId)}/documents/shops/${encodeURIComponent(shopId)}` +
    `?key=${encodeURIComponent(apiKey)}`;

  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: 'GET',
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch {
    return { ok: false, reason: 'error' };
  }

  if (response.status === 404) return { ok: false, reason: 'not_found' };
  if (!response.ok) return { ok: false, reason: 'error' };

  let payload: any;
  try {
    payload = await response.json();
  } catch {
    return { ok: false, reason: 'error' };
  }

  const shop = toPublicShop(shopId, fromFirestoreDocument(payload?.fields));
  return shop ? { ok: true, shop } : { ok: false, reason: 'not_found' };
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function pageShell(title: string, metaDescription: string, canonical: string, body: string, imageUrl = ''): string {
  const ogImage = imageUrl ? `<meta property="og:image" content="${escapeHtml(imageUrl)}" />` : '';
  return `<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(metaDescription)}" />
<link rel="canonical" href="${escapeHtml(canonical)}" />
<meta property="og:type" content="website" />
<meta property="og:title" content="${escapeHtml(title)}" />
<meta property="og:description" content="${escapeHtml(metaDescription)}" />
<meta property="og:url" content="${escapeHtml(canonical)}" />
${ogImage}
<style>
:root { color-scheme: dark; }
* { box-sizing: border-box; }
body { margin: 0; background: #060606; color: #f4f4f5; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; line-height: 1.5; }
main { max-width: 680px; margin: 0 auto; padding: 20px 16px 48px; }
.cover { width: 100%; max-height: 260px; object-fit: cover; border-radius: 16px; display: block; margin-bottom: 16px; }
h1 { font-size: 24px; font-weight: 900; margin: 0 0 4px; }
.tag { display: inline-block; padding: 4px 10px; border-radius: 999px; background: #0f2f1c; color: #00ff66; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: .04em; margin-right: 6px; }
.meta { color: #a1a1aa; font-size: 13px; margin: 8px 0 0; }
p { font-size: 15px; color: #e4e4e7; }
.row { display: flex; flex-wrap: wrap; gap: 8px 20px; margin: 16px 0; font-size: 13px; color: #d4d4d8; }
.label { display: block; font-size: 10px; text-transform: uppercase; letter-spacing: .06em; color: #71717a; font-weight: 800; }
.qr { background: #0b0b0b; border: 1px solid #18181b; border-radius: 16px; padding: 16px; text-align: center; margin: 20px 0; }
.qr img { width: 200px; height: 200px; background: #fff; border-radius: 8px; }
.cta { display: block; text-align: center; background: #00ff66; color: #04140a; font-weight: 900; text-decoration: none; padding: 14px 18px; border-radius: 14px; margin-top: 8px; }
.link { color: #00ff66; word-break: break-all; }
footer { margin-top: 28px; font-size: 12px; color: #71717a; text-align: center; }
</style>
</head>
<body>
<main>
${body}
<footer>Pagina pubblica di HAVE2WANT PLUS</footer>
</main>
</body>
</html>`;
}

export interface ShopPageInput {
  shop: PublicShop;
  pageUrl: string;
  qrUrl: string;
  appUrl: string;
}

// L'immagine QR resta same-origin: così la CSP `img-src 'self'` vale anche
// quando APP_URL punta a un dominio diverso da quello che serve la pagina.
function toSameOriginPath(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return url;
  }
}

export function renderShopPage({ shop, pageUrl, qrUrl, appUrl }: ShopPageInput): string {
  const qrSrc = toSameOriginPath(qrUrl);
  const categoryLabel = shop.categoryLabel || shop.category;
  const location = [shop.city, shop.region].filter(Boolean).join(', ');
  const payments = [
    shop.piAccepted ? '<span class="tag">Accetta π</span>' : '',
    shop.fiatAccepted ? '<span class="tag">Accetta valuta</span>' : '',
  ].join('');
  const cover = shop.imageUrl
    ? `<img class="cover" src="${escapeHtml(shop.imageUrl)}" alt="${escapeHtml(shop.name)}" referrerpolicy="no-referrer" />`
    : '';
  const website = shop.website
    ? `<div><span class="label">Sito</span><a class="link" href="${escapeHtml(shop.website)}" rel="noopener noreferrer nofollow">${escapeHtml(shop.website)}</a></div>`
    : '';
  const contact = shop.contact
    ? `<div><span class="label">Contatto</span><span>${escapeHtml(shop.contact)}</span></div>`
    : '';
  const hours = shop.hours ? `<div><span class="label">Orari</span><span>${escapeHtml(shop.hours)}</span></div>` : '';
  const description = shop.description ? `<p>${escapeHtml(shop.description)}</p>` : '';

  const body = `${cover}
<div>${payments}</div>
<h1>${escapeHtml(shop.name)}</h1>
<p class="meta">${escapeHtml([shop.badge, categoryLabel, location].filter(Boolean).join(' · ') || 'Esercente HAVE2WANT')}</p>
${description}
<div class="row">${location ? `<div><span class="label">Territorio</span><span>${escapeHtml(location)}</span></div>` : ''}${hours}${website}${contact}</div>
<div class="qr">
<img src="${escapeHtml(qrSrc)}" alt="Codice QR di ${escapeHtml(shop.name)}" width="200" height="200" />
<div class="meta">Inquadra per tornare qui</div>
</div>
<a class="cta" href="${escapeHtml(appUrl)}">Apri HAVE2WANT PLUS</a>`;

  const metaDescription = asText(
    `${shop.name}${categoryLabel ? ` · ${categoryLabel}` : ''}${location ? ` · ${location}` : ''}`,
    160
  );
  return pageShell(`${shop.name} · HAVE2WANT PLUS`, metaDescription, pageUrl, body, shop.imageUrl);
}

export function renderShopNotFoundPage(appUrl: string, reason: 'invalid_id' | 'not_found' | 'unavailable' | 'error' = 'not_found'): string {
  const message =
    reason === 'unavailable'
      ? 'La pagina pubblica non è disponibile in questo momento. Riprova più tardi.'
      : reason === 'invalid_id'
        ? 'Indirizzo non valido.'
        : 'Questo negozio non è disponibile.';
  const body = `<h1>Negozio non trovato</h1><p>${escapeHtml(message)}</p><a class="cta" href="${escapeHtml(appUrl)}">Apri HAVE2WANT PLUS</a>`;
  const html = pageShell('Negozio non trovato · HAVE2WANT PLUS', message, appUrl, body);
  return html.replace(
    '</head>',
    '<meta name="robots" content="noindex, nofollow" />\n</head>'
  );
}
