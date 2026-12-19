const RAINVIEWER_HOSTS = new Set(['tilecache.rainviewer.com', 'api.rainviewer.com']);
const RAINVIEWER_TILE_PATH = /^\/v2\/radar\/[A-Za-z0-9._/-]+\.png$/;

export const RAINVIEWER_TIMEOUT_MS = 8000;

export function isAllowedRainViewerUrl(rawUrl: string, options: { tileOnly?: boolean } = {}): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    // Solo porta di default o 443: nessun altro servizio sull'host puo' essere raggiunto.
    if (parsed.port !== '' && parsed.port !== '443') return false;
    const hostname = parsed.hostname.toLowerCase();
    if (!RAINVIEWER_HOSTS.has(hostname)) return false;
    if (parsed.pathname.includes('..')) return false;
    if (options.tileOnly) {
      if (hostname !== 'tilecache.rainviewer.com') return false;
      if (!RAINVIEWER_TILE_PATH.test(parsed.pathname)) return false;
    }
    return true;
  } catch {
    return false;
  }
}
