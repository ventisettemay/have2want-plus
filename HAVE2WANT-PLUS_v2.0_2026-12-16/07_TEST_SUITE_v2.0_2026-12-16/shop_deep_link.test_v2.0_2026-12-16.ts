import { describe, it, expect } from 'vitest';
import {
  parseShopDeepLink,
  stripShopDeepLinkParam,
} from '../src/lib/shopDeepLink';

describe('Deep link negozio da QR', () => {
  it('legge un identificativo valido', () => {
    expect(parseShopDeepLink('?negozio=biz_123')).toBe('biz_123');
    expect(parseShopDeepLink('?v=2&negozio=biz_123')).toBe('biz_123');
    expect(parseShopDeepLink('negozio=biz-123')).toBe('biz-123');
  });

  it('ignora valori assenti o pericolosi', () => {
    expect(parseShopDeepLink('')).toBe('');
    expect(parseShopDeepLink('?altro=1')).toBe('');
    expect(parseShopDeepLink('?negozio=')).toBe('');
    expect(parseShopDeepLink('?negozio=../../etc/passwd')).toBe('');
    expect(parseShopDeepLink('?negozio=<script>alert(1)</script>')).toBe('');
  });

  it('rimuove il parametro lasciando gli altri', () => {
    expect(stripShopDeepLinkParam('?negozio=biz_1')).toBe('');
    expect(stripShopDeepLinkParam('?v=2&negozio=biz_1')).toBe('?v=2');
    expect(stripShopDeepLinkParam('')).toBe('');
  });
});
