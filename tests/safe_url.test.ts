import { describe, it, expect } from 'vitest';
import { toSafeExternalUrl, isSafeExternalUrl } from '../src/lib/safeUrl';

describe('toSafeExternalUrl', () => {
  it('accetta http e https', () => {
    expect(toSafeExternalUrl('https://example.com/path?a=1')).toBe('https://example.com/path?a=1');
    expect(toSafeExternalUrl('http://example.com')).toBe('http://example.com/');
  });

  it('accetta i percorsi interni', () => {
    expect(toSafeExternalUrl('/market/item/1')).toBe('/market/item/1');
  });

  it('accetta mailto e tel', () => {
    expect(toSafeExternalUrl('mailto:info@example.com')).toBe('mailto:info@example.com');
    expect(toSafeExternalUrl('tel:+391234567')).toBe('tel:+391234567');
  });

  it('blocca gli schemi pericolosi', () => {
    expect(toSafeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(toSafeExternalUrl('JaVaScRiPt:alert(1)')).toBeNull();
    expect(toSafeExternalUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(toSafeExternalUrl('vbscript:msgbox(1)')).toBeNull();
    expect(toSafeExternalUrl('file:///etc/passwd')).toBeNull();
  });

  it('blocca gli URL relativi al protocollo', () => {
    expect(toSafeExternalUrl('//evil.example.com')).toBeNull();
  });

  it('blocca le credenziali nell URL', () => {
    expect(toSafeExternalUrl('https://user:pass@example.com')).toBeNull();
  });

  it('rifiuta valori non stringa o vuoti', () => {
    expect(toSafeExternalUrl(undefined)).toBeNull();
    expect(toSafeExternalUrl(null)).toBeNull();
    expect(toSafeExternalUrl(42)).toBeNull();
    expect(toSafeExternalUrl('   ')).toBeNull();
    expect(toSafeExternalUrl('non un url')).toBeNull();
  });

  it('isSafeExternalUrl riassume il risultato', () => {
    expect(isSafeExternalUrl('https://example.com')).toBe(true);
    expect(isSafeExternalUrl('javascript:alert(1)')).toBe(false);
  });
});
