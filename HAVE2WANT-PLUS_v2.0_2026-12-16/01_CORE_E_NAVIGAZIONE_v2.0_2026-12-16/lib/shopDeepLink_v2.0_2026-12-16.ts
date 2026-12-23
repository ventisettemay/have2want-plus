// Apertura diretta del negozio dall'esterno (QR e pagina pubblica):
// HAVE2WANT PLUS riceve /?negozio=<shopId> e apre la Vetrina PIN su quel negozio.

export const SHOP_DEEPLINK_PARAM = 'negozio';
const SHOP_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

export function parseShopDeepLink(search: string): string {
  const raw = String(search || '').replace(/^\?/, '');
  if (!raw) return '';
  const params = new URLSearchParams(raw);
  const value = (params.get(SHOP_DEEPLINK_PARAM) || '').trim();
  return SHOP_ID_PATTERN.test(value) ? value : '';
}

export function stripShopDeepLinkParam(search: string): string {
  const raw = String(search || '').replace(/^\?/, '');
  if (!raw) return '';
  const params = new URLSearchParams(raw);
  params.delete(SHOP_DEEPLINK_PARAM);
  const next = params.toString();
  return next ? `?${next}` : '';
}

export function readShopDeepLinkId(): string {
  if (typeof window === 'undefined') return '';
  return parseShopDeepLink(window.location.search);
}

// Il parametro viene rimosso dopo l'apertura: ricaricare la pagina non deve
// riportare l'utente a forza sulla scheda del negozio.
export function clearShopDeepLinkParam(): void {
  if (typeof window === 'undefined' || !window.history?.replaceState) return;
  const next = stripShopDeepLinkParam(window.location.search);
  const url = `${window.location.pathname}${next}${window.location.hash}`;
  try {
    window.history.replaceState(null, '', url);
  } catch {
    /* nessuna azione: l'URL resta com'è */
  }
}
