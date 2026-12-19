export interface SecurityHeaderResponse {
  setHeader(name: string, value: string): unknown;
}

const BASE_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=(self), payment=(self)',
  'X-DNS-Prefetch-Control': 'off',
};

export function applySecurityHeaders(
  res: SecurityHeaderResponse,
  { isHttps }: { isHttps: boolean }
): void {
  for (const [name, value] of Object.entries(BASE_HEADERS)) {
    res.setHeader(name, value);
  }
  if (isHttps) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
}

export function requestIsHttps({
  secure,
  forwardedProto,
}: {
  secure?: boolean;
  forwardedProto?: string | string[];
}): boolean {
  if (secure) return true;
  const raw = Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto;
  if (typeof raw !== 'string') return false;
  return raw.split(',')[0].trim().toLowerCase() === 'https';
}
