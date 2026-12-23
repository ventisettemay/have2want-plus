import { describe, it, expect } from 'vitest';
import { isQrPayloadAcceptable, renderQrSvg } from '../server/shopQr';
import { buildShopUrl } from '../server/shopPublicPage';

const URL_SHOP = 'https://have2want-plus.ventisettemay.workers.dev/negozio/biz_123';

describe('QR del negozio — generazione SVG', () => {
  it('produce lo stesso QR per lo stesso indirizzo', () => {
    expect(renderQrSvg(URL_SHOP)).toBe(renderQrSvg(URL_SHOP));
  });

  it('produce QR diversi per negozi diversi', () => {
    const altro = buildShopUrl('https://have2want-plus.ventisettemay.workers.dev', 'biz_456');
    expect(renderQrSvg(URL_SHOP)).not.toBe(renderQrSvg(altro));
  });

  it('genera SVG valido e scalabile', () => {
    const svg = renderQrSvg(URL_SHOP, { title: 'Negozio biz_123' });
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain('viewBox="0 0 ');
    expect(svg).toContain('<title>Negozio biz_123</title>');
    expect(svg).toContain('<rect');
    expect(svg).not.toContain('<script');
  });

  it('non contiene dati personali, solo l indirizzo pubblico', () => {
    const svg = renderQrSvg(URL_SHOP);
    expect(svg).not.toContain('ownerUid');
    expect(svg).not.toContain('@');
  });

  it('rifiuta contenuti vuoti o troppo lunghi', () => {
    expect(() => renderQrSvg('')).toThrow();
    expect(() => renderQrSvg('x'.repeat(600))).toThrow();
    expect(isQrPayloadAcceptable(URL_SHOP)).toBe(true);
    expect(isQrPayloadAcceptable('')).toBe(false);
    expect(isQrPayloadAcceptable('x'.repeat(600))).toBe(false);
  });

  it('cambia numero di moduli con un contenuto più lungo', () => {
    const corto = renderQrSvg('https://a.test/negozio/a');
    const lungo = renderQrSvg(`https://a.test/negozio/${'a'.repeat(120)}`);
    expect(corto).not.toBe(lungo);
  });
});
