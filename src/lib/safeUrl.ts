const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);

/**
 * Restituisce l'URL solo se e' apribile in sicurezza da un link.
 * Blocca javascript:, data:, vbscript: e gli URL relativi al protocollo (//host).
 */
export function toSafeExternalUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const value = raw.trim();
  if (!value) return null;

  if (value.startsWith('/') && !value.startsWith('//')) return value;

  const lower = value.toLowerCase();
  if (lower.startsWith('mailto:') || lower.startsWith('tel:')) return value;

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return null;
  }

  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) return null;
  if (!parsed.hostname) return null;
  if (parsed.username || parsed.password) return null;
  return parsed.href;
}

export function isSafeExternalUrl(raw: unknown): boolean {
  return toSafeExternalUrl(raw) !== null;
}
