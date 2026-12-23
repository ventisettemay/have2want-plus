import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  buildAppUrl,
  buildShopQrUrl,
  buildShopUrl,
  escapeHtml,
  fetchPublicShop,
  isValidShopId,
  renderShopPage,
  renderShopNotFoundPage,
  toPublicShop,
} from '../server/shopPublicPage';
import { handleWorkerRequest } from '../worker';

const DOC = {
  name: 'Panificio Rossi',
  category: 'panetteria',
  categoryLabel: 'Panetteria',
  city: 'Roma',
  description: 'Pane a lievitazione naturale',
  piAccepted: true,
  fiatAccepted: false,
  ownerUid: 'uid-segreto',
  phone: '3331112222',
  email: 'privato@example.com',
  walletSeed: 'seed-da-non-esporre',
};

function firestoreResponse(fields: Record<string, any>) {
  return new Response(JSON.stringify({ name: 'projects/x/databases/y/documents/shops/abc', fields }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('QR automatico esercente — pagina pubblica', () => {
  it('accetta solo identificativi negozio validi', () => {
    expect(isValidShopId('biz_123-AB')).toBe(true);
    expect(isValidShopId('')).toBe(false);
    expect(isValidShopId('a b')).toBe(false);
    expect(isValidShopId('../altro')).toBe(false);
    expect(isValidShopId('x'.repeat(129))).toBe(false);
  });

  it('costruisce gli indirizzi da un solo identificativo', () => {
    const origin = 'https://have2want-plus.ventisettemay.workers.dev/';
    expect(buildShopUrl(origin, 'biz_1')).toBe('https://have2want-plus.ventisettemay.workers.dev/negozio/biz_1');
    expect(buildShopQrUrl(origin, 'biz_1')).toBe(
      'https://have2want-plus.ventisettemay.workers.dev/api/shop/public/biz_1/qr.svg'
    );
    expect(buildAppUrl(origin, 'biz_1')).toContain('?negozio=biz_1');
  });

  it('espone solo i campi pubblicabili e nessun dato personale', () => {
    const shop = toPublicShop('biz_1', DOC);
    expect(shop).not.toBeNull();
    expect(shop!.name).toBe('Panificio Rossi');
    expect(shop!.city).toBe('Roma');
    expect(shop!.piAccepted).toBe(true);
    const serialized = JSON.stringify(shop);
    expect(serialized).not.toContain('uid-segreto');
    expect(serialized).not.toContain('3331112222');
    expect(serialized).not.toContain('privato@example.com');
    expect(serialized).not.toContain('seed-da-non-esporre');
    expect(Object.keys(shop!)).not.toContain('ownerUid');
  });

  it('mostra il contatto solo con consenso esplicito', () => {
    expect(toPublicShop('biz_1', { ...DOC, publicContact: true })!.contact).toBe('3331112222');
  });

  it('rifiuta URL non http e non trasforma testi in markup', () => {
    const shop = toPublicShop('biz_1', {
      ...DOC,
      imageUrl: 'javascript:alert(1)',
      website: 'data:text/html,<script>alert(1)</script>',
      name: '<script>alert("x")</script>',
    })!;
    expect(shop.imageUrl).toBe('');
    expect(shop.website).toBe('');
    const html = renderShopPage({
      shop,
      pageUrl: 'https://example.test/negozio/biz_1',
      qrUrl: 'https://example.test/api/shop/public/biz_1/qr.svg',
      appUrl: 'https://example.test/?negozio=biz_1',
    });
    expect(html).not.toContain('<script>alert');
    expect(html).toContain('&lt;script&gt;');
  });

  it('la pagina non contiene chiavi né identificativi interni', () => {
    const html = renderShopPage({
      shop: toPublicShop('biz_1', DOC)!,
      pageUrl: 'https://example.test/negozio/biz_1',
      qrUrl: 'https://example.test/api/shop/public/biz_1/qr.svg',
      appUrl: 'https://example.test/?negozio=biz_1',
    });
    expect(html).toContain('Panificio Rossi');
    expect(html).toContain('rel="canonical"');
    expect(html).not.toContain('AIza');
    expect(html).not.toContain('uid-segreto');
    expect(escapeHtml('a&b<c>')).toBe('a&amp;b&lt;c&gt;');
  });

  it('carica il QR dal dominio che serve la pagina', () => {
    const html = renderShopPage({
      shop: toPublicShop('biz_1', DOC)!,
      pageUrl: 'https://altro.example/negozio/biz_1',
      qrUrl: 'https://altro.example/api/shop/public/biz_1/qr.svg',
      appUrl: 'https://altro.example/?negozio=biz_1',
    });
    expect(html).toContain('src="/api/shop/public/biz_1/qr.svg"');
    expect(html).not.toContain('src="https://altro.example');
  });

  it('la pagina di errore non è indicizzabile', () => {
    expect(renderShopNotFoundPage('https://example.test/')).toContain('noindex');
  });

  it('non legge Firestore con identificativo non valido', async () => {
    const fetchImpl = vi.fn();
    const result = await fetchPublicShop({ FIREBASE_WEB_API_KEY: 'chiave-di-test' }, 'a b', fetchImpl as any);
    expect(result).toEqual({ ok: false, reason: 'invalid_id' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('fallisce chiuso senza chiave web configurata', async () => {
    const fetchImpl = vi.fn();
    const result = await fetchPublicShop({}, 'biz_1', fetchImpl as any);
    expect(result).toEqual({ ok: false, reason: 'unavailable' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('legge il documento pubblico e distingue il negozio assente', async () => {
    const okFetch = vi.fn().mockResolvedValue(
      firestoreResponse({
        name: { stringValue: 'Panificio Rossi' },
        city: { stringValue: 'Roma' },
        ownerUid: { stringValue: 'uid-segreto' },
        piAccepted: { booleanValue: true },
      })
    );
    const found = await fetchPublicShop(
      { FIREBASE_WEB_API_KEY: 'chiave-di-test', FIREBASE_PROJECT_ID: 'progetto' },
      'biz_1',
      okFetch as any
    );
    expect(found.ok).toBe(true);
    if (found.ok) {
      expect(found.shop.name).toBe('Panificio Rossi');
      expect(found.shop.piAccepted).toBe(true);
    }
    const calledUrl = String(okFetch.mock.calls[0][0]);
    expect(calledUrl).toContain('/documents/shops/biz_1');
    expect(calledUrl).toContain('key=chiave-di-test');

    const missing = await fetchPublicShop(
      { FIREBASE_WEB_API_KEY: 'chiave-di-test', FIREBASE_PROJECT_ID: 'progetto' },
      'biz_2',
      vi.fn().mockResolvedValue(new Response('{}', { status: 404 })) as any
    );
    expect(missing).toEqual({ ok: false, reason: 'not_found' });
  });
});

describe('QR automatico esercente — rotte del Worker', () => {
  const env = {
    FIREBASE_WEB_API_KEY: 'chiave-di-test',
    FIREBASE_PROJECT_ID: 'progetto',
    APP_URL: 'https://have2want-plus.ventisettemay.workers.dev',
  };

  it('serve la pagina pubblica del negozio', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        firestoreResponse({
          name: { stringValue: 'Panificio Rossi' },
          city: { stringValue: 'Roma' },
          ownerUid: { stringValue: 'uid-segreto' },
          phone: { stringValue: '3331112222' },
        })
      )
    );
    const res = await handleWorkerRequest(new Request('https://shop.example/negozio/biz_1'), env as any);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('Panificio Rossi');
    expect(html).toContain('https://have2want-plus.ventisettemay.workers.dev/negozio/biz_1');
    expect(html).not.toContain('uid-segreto');
    expect(html).not.toContain('3331112222');
    expect(html).not.toContain('chiave-di-test');
    expect(res.headers.get('Content-Security-Policy')).toContain("default-src 'none'");
  });

  it('risponde 404 su negozio inesistente e su identificativo non valido', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 404 })));
    const missing = await handleWorkerRequest(new Request('https://shop.example/negozio/biz_2'), env as any);
    expect(missing.status).toBe(404);

    const invalid = await handleWorkerRequest(new Request('https://shop.example/negozio/a%20b'), env as any);
    expect(invalid.status).toBe(404);
  });

  it('espone i dati pubblici in JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(firestoreResponse({ name: { stringValue: 'Panificio Rossi' } }))
    );
    const res = await handleWorkerRequest(new Request('https://shop.example/api/shop/public/biz_1'), env as any);
    expect(res.status).toBe(200);
    const payload = await res.json();
    expect(payload.success).toBe(true);
    expect(payload.shop.name).toBe('Panificio Rossi');
    expect(payload.pageUrl).toBe('https://have2want-plus.ventisettemay.workers.dev/negozio/biz_1');
    expect(payload.qrUrl).toContain('/qr.svg');
  });

  it('genera il QR in SVG senza toccare Firestore', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const res = await handleWorkerRequest(
      new Request('https://shop.example/api/shop/public/biz_1/qr.svg'),
      env as any
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('image/svg+xml');
    const svg = await res.text();
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('viewBox');
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
