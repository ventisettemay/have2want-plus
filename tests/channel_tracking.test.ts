import { describe, it, expect, beforeEach } from 'vitest';
import {
  normalizeChannel,
  captureArrivalChannel,
  getArrivalChannel,
  getSubId,
  channelLabel,
  buildPiBrowserBridgeUrl,
  ARRIVAL_CHANNELS,
} from '../src/lib/channelTracking';

describe('channelTracking', () => {
  beforeEach(() => {
    try { localStorage.clear(); } catch {}
  });

  it('normalizza solo canali validi', () => {
    expect(normalizeChannel('tg1')).toBe('tg1');
    expect(normalizeChannel('WA2')).toBe('wa2');
    expect(normalizeChannel('wechat')).toBe('wechat');
    expect(normalizeChannel('foo')).toBeNull();
    expect(normalizeChannel(null)).toBeNull();
  });

  it('ARRIVAL_CHANNELS contiene i 5 canali', () => {
    expect([...ARRIVAL_CHANNELS]).toEqual(['tg1', 'tg2', 'wa1', 'wa2', 'wechat']);
  });

  it('captureArrivalChannel salva il canale dalla query', () => {
    const ch = captureArrivalChannel('?ch=wa1&utm=1');
    expect(ch).toBe('wa1');
    expect(getArrivalChannel()).toBe('wa1');
    expect(getSubId()).toBe('wa1');
  });

  it('default tg1 quando nessun canale valido', () => {
    expect(getArrivalChannel()).toBe('tg1');
    expect(getSubId()).toBe('tg1');
  });

  it('channelLabel traduce', () => {
    expect(channelLabel('wechat')).toBe('WeChat');
    expect(channelLabel('tg2')).toBe('Telegram 2');
  });

  it('buildPiBrowserBridgeUrl ritorna url app in Pi Browser', () => {
    const url = buildPiBrowserBridgeUrl('https://x.app/y');
    expect(typeof url).toBe('string');
    expect(url.length).toBeGreaterThan(0);
  });
});