import { describe, it, expect } from 'vitest';
import { applySecurityHeaders, requestIsHttps } from '../server/securityHeaders';

function fakeResponse() {
  const headers: Record<string, string> = {};
  return {
    headers,
    setHeader(name: string, value: string) {
      headers[name.toLowerCase()] = value;
      return this;
    },
  };
}

describe('applySecurityHeaders', () => {
  it('imposta gli header di base', () => {
    const res = fakeResponse();
    applySecurityHeaders(res, { isHttps: false });

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(res.headers['permissions-policy']).toContain('camera=(self)');
  });

  it('aggiunge HSTS solo su HTTPS', () => {
    const plain = fakeResponse();
    applySecurityHeaders(plain, { isHttps: false });
    expect(plain.headers['strict-transport-security']).toBeUndefined();

    const secure = fakeResponse();
    applySecurityHeaders(secure, { isHttps: true });
    expect(secure.headers['strict-transport-security']).toContain('max-age=31536000');
  });
});

describe('requestIsHttps', () => {
  it('riconosce la connessione TLS diretta', () => {
    expect(requestIsHttps({ secure: true })).toBe(true);
  });

  it('legge x-forwarded-proto anche con piu valori', () => {
    expect(requestIsHttps({ forwardedProto: 'https' })).toBe(true);
    expect(requestIsHttps({ forwardedProto: 'https, http' })).toBe(true);
    expect(requestIsHttps({ forwardedProto: 'http' })).toBe(false);
  });

  it('tratta i valori assenti come non HTTPS', () => {
    expect(requestIsHttps({})).toBe(false);
  });
});
