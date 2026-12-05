import { vaultGet, vaultSet, vaultRemove } from '@/lib/vaultStorage';
// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// ============================================================================
// channelTracking.ts — Tracciamento multicanale (?ch=tg1,tg2,wa1,wa2,wechat)
// - Salva automaticamente il canale di arrivo.
// - Passa il canale come subId allo stesso account partner ufficiale.
// - Ponte Pi Browser: apre le operazioni in Pi (π) direttamente in Pi Browser.
// ============================================================================

export const ARRIVAL_CHANNELS = ['tg1', 'tg2', 'wa1', 'wa2', 'wechat'] as const;
export type ArrivalChannel = (typeof ARRIVAL_CHANNELS)[number];

const STORAGE_PREF_NAME = 'h2w_arrival_channel';
const DEFAULT_CHANNEL: ArrivalChannel = 'tg1';

export function isPiBrowser(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = typeof navigator !== 'undefined' ? (navigator.userAgent || '') : '';
  const isPiUa = /PiBrowser|PiNetwork/i.test(ua);
  return Boolean((window as any).Pi || isPiUa);
}

/** Normalizza un valore grezzo in un canale valido, altrimenti null. */
export function normalizeChannel(raw: string | null | undefined): ArrivalChannel | null {
  if (!raw) return null;
  const v = String(raw).trim().toLowerCase();
  return (ARRIVAL_CHANNELS as readonly string[]).includes(v) ? (v as ArrivalChannel) : null;
}

/**
 * Cattura il canale di arrivo dalla query string (?ch=...) e lo persiste.
 * Ritorna il canale valido trovato, altrimenti null.
 */
export function captureArrivalChannel(search?: string): ArrivalChannel | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(search ?? window.location.search);
    const ch = normalizeChannel(params.get('ch'));
    if (ch) {
      vaultSet(STORAGE_PREF_NAME, ch);
      return ch;
    }
  } catch {
    // ignore
  }
  return null;
}

/** Legge il canale di arrivo persistito (default tg1). */
export function getArrivalChannel(): ArrivalChannel {
  if (typeof window === 'undefined') return DEFAULT_CHANNEL;
  try {
    const stored = normalizeChannel(vaultGet(STORAGE_PREF_NAME));
    return stored ?? DEFAULT_CHANNEL;
  } catch {
    return DEFAULT_CHANNEL;
  }
}

/** subId da allegare ai link partner (canale di arrivo). */
export function getSubId(): ArrivalChannel {
  return getArrivalChannel();
}

export function channelLabel(ch: ArrivalChannel): string {
  switch (ch) {
    case 'tg1': return 'Telegram 1';
    case 'tg2': return 'Telegram 2';
    case 'wa1': return 'WhatsApp 1';
    case 'wa2': return 'WhatsApp 2';
    case 'wechat': return 'WeChat';
    default: return ch;
  }
}

/**
 * Ponte Pi Browser: dato un percorso/URL dell'app, restituisce l'URL da aprire
 * in Pi Browser. Se siamo già in Pi Browser ritorna l'URL corrente.
 */
export function buildPiBrowserBridgeUrl(pathOrUrl?: string): string {
  const target = pathOrUrl || (typeof window !== 'undefined' ? window.location.href : '');
  if (isPiBrowser()) return target;
  // Deep link generico Pi Browser (host ufficiale). In produzione usare il proprio scheme.
  return `https://sandbox.minepi.com/app/have2want-plus-zc2j`;
}

/** Apre il target in Pi Browser (o segnala se già dentro). */
export function openInPiBrowser(pathOrUrl?: string): void {
  if (typeof window === 'undefined') return;
  const url = buildPiBrowserBridgeUrl(pathOrUrl);
  if (isPiBrowser()) {
    window.location.href = url;
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}