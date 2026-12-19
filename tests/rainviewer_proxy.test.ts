import { describe, it, expect } from 'vitest';
import { isAllowedRainViewerUrl, RAINVIEWER_TIMEOUT_MS } from '../server/rainViewerProxy';

const VALID_TILE =
  'https://tilecache.rainviewer.com/v2/radar/1734500000/256/3/2/3/2/1_1.png';

describe('isAllowedRainViewerUrl', () => {
  it('accetta un tile radar valido', () => {
    expect(isAllowedRainViewerUrl(VALID_TILE, { tileOnly: true })).toBe(true);
  });

  it('accetta la porta 443 esplicita', () => {
    expect(
      isAllowedRainViewerUrl(
        'https://tilecache.rainviewer.com:443/v2/radar/1/256/1/1/1/2/1_1.png',
        { tileOnly: true }
      )
    ).toBe(true);
  });

  it('rifiuta porte diverse da 443', () => {
    expect(
      isAllowedRainViewerUrl('https://tilecache.rainviewer.com:8443/v2/radar/1/256/1/1/1/2/1_1.png', {
        tileOnly: true,
      })
    ).toBe(false);
  });

  it('rifiuta host diversi anche se simili', () => {
    expect(
      isAllowedRainViewerUrl('https://tilecache.rainviewer.com.evil.test/v2/radar/1/a.png', {
        tileOnly: true,
      })
    ).toBe(false);
  });

  it('rifiuta path fuori da /v2/radar/*.png', () => {
    expect(
      isAllowedRainViewerUrl('https://tilecache.rainviewer.com/admin/config.json', { tileOnly: true })
    ).toBe(false);
    expect(
      isAllowedRainViewerUrl('https://tilecache.rainviewer.com/v2/radar/1/a.jpg', { tileOnly: true })
    ).toBe(false);
  });

  it('rifiuta il traversal del path', () => {
    expect(
      isAllowedRainViewerUrl('https://tilecache.rainviewer.com/v2/radar/../../etc/passwd.png', {
        tileOnly: true,
      })
    ).toBe(false);
  });

  it('rifiuta http, credenziali e protocolli non web', () => {
    expect(isAllowedRainViewerUrl('http://tilecache.rainviewer.com/v2/radar/1/a.png', { tileOnly: true })).toBe(false);
    expect(
      isAllowedRainViewerUrl('https://user:pass@tilecache.rainviewer.com/v2/radar/1/a.png', { tileOnly: true })
    ).toBe(false);
    expect(isAllowedRainViewerUrl('file:///etc/passwd', { tileOnly: true })).toBe(false);
    expect(isAllowedRainViewerUrl('non-un-url', { tileOnly: true })).toBe(false);
  });

  it('in modalita tileOnly rifiuta api.rainviewer.com', () => {
    expect(isAllowedRainViewerUrl('https://api.rainviewer.com/public/weather-maps.json', { tileOnly: true })).toBe(false);
    expect(isAllowedRainViewerUrl('https://api.rainviewer.com/public/weather-maps.json')).toBe(true);
  });

  it('espone un timeout di 8 secondi', () => {
    expect(RAINVIEWER_TIMEOUT_MS).toBe(8000);
  });
});
