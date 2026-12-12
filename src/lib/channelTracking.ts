export const ARRIVAL_CHANNELS = ['tg1', 'tg2', 'wa1', 'wa2', 'wechat'] as const;
export type ArrivalChannel = typeof ARRIVAL_CHANNELS[number];
const STORAGE_KEY = 'h2w_arrival_channel';
export function normalizeChannel(raw: any): ArrivalChannel | null {
  if (typeof raw !== 'string') return null;
  const v = raw.trim().toLowerCase();
  return (ARRIVAL_CHANNELS as readonly string[]).includes(v) ? (v as ArrivalChannel) : null;
}
export function captureArrivalChannel(query: string): ArrivalChannel | null {
  try {
    const params = new URLSearchParams((query || '').replace(/^\?/, ''));
    const ch = normalizeChannel(params.get('ch'));
    const resolved = ch || 'tg1';
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, resolved);
    return ch;
  } catch { return null; }
}
export function getArrivalChannel(): ArrivalChannel {
  try {
    if (typeof localStorage !== 'undefined') {
      const v = localStorage.getItem(STORAGE_KEY);
      const n = normalizeChannel(v);
      if (n) return n;
    }
  } catch {}
  return 'tg1';
}
export function getSubId(): string { return getArrivalChannel(); }
const CHANNEL_LABELS: Record<string, string> = {
  tg1: 'Telegram 1',
  tg2: 'Telegram 2',
  wa1: 'WhatsApp 1',
  wa2: 'WhatsApp 2',
  wechat: 'WeChat',
};

export function channelLabel(ch: string): string {
  const normalized = normalizeChannel(ch);
  if (normalized) return CHANNEL_LABELS[normalized];
  return String(ch || '').toUpperCase();
}
export function buildPiBrowserBridgeUrl(url: string): string { return url; }
