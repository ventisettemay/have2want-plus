// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// ============================================================================
// chatApi.ts — Client chat reale (Firestore via Worker/server /api/chats).
// Usa buildApiUrl + Bearer token Pi (getCurrentPiAccessToken) e decodifica i
// campi Firestore (stringValue / timestampValue / integerValue ...).
// ============================================================================
import { buildApiUrl } from './apiConfig';
import { getCurrentPiAccessToken } from './piSdkService';

import { httpRequest } from '@/lib/httpClient';
export interface ChatSummary {
  id: string;
  participant1Uid?: string;
  participant2Uid?: string;
  listingId?: string;
  lastMessagePreview?: string;
  lastMessageAt?: string;
  createdAt?: string;
  unreadCount?: number;
  [key: string]: any;
}

export interface ChatMessage {
  id: string;
  chatId?: string;
  senderUid: string;
  content: string;
  type: 'text' | 'voice' | 'image' | string;
  timestamp: string;
  voiceNoteUrl?: string;
  voiceDurationSec?: number;
  [key: string]: any;
}

/** Decodifica un valore campo Firestore REST in valore JS. */
function decodeValue(v: any): any {
  if (v == null) return undefined;
  if (typeof v !== 'object') return v;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('nullValue' in v) return null;
  if ('referenceValue' in v) return v.referenceValue;
  if ('arrayValue' in v) {
    const arr = v.arrayValue?.values;
    return Array.isArray(arr) ? arr.map(decodeValue) : [];
  }
  if ('mapValue' in v) return decodeFirestoreFields(v.mapValue?.fields);
  return v;
}

/** Decodifica un oggetto di campi Firestore. */
export function decodeFirestoreFields(fields: Record<string, any> | undefined): Record<string, any> {
  if (!fields) return {};
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeValue(v);
  }
  return out;
}

function authHeaders(): Record<string, string> {
  const token = getCurrentPiAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function hasToken(): boolean {
  return Boolean(getCurrentPiAccessToken());
}

/** Lista le chat dell'utente corrente. */
export async function listChats(): Promise<ChatSummary[]> {
  if (!hasToken()) return [];
  try {
    const res = await httpRequest(buildApiUrl('/api/chats'), {
      method: 'GET',
      headers: authHeaders(),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) return [];
    const chats = Array.isArray(data.chats) ? data.chats : [];
    return chats.map((c: any) => ({
      ...decodeFirestoreFields(c.fields || c),
      id: c.id || c.name?.split('/').pop(),
    }));
  } catch {
    return [];
  }
}

/** Crea (o apre) una chat con un altro UID Pi. */
export async function createChat(
  participant2Uid: string,
  listingId?: string
): Promise<{ success: boolean; chatId?: string; existing?: boolean; error?: string }> {
  if (!hasToken()) return { success: false, error: 'Token Pi assente' };
  if (!participant2Uid) return { success: false, error: 'participant2Uid mancante' };
  try {
    const res = await httpRequest(buildApiUrl('/api/chats'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ participant2Uid, listingId }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.success === false) {
      return { success: false, error: data?.error || `HTTP ${res.status}` };
    }
    return { success: true, chatId: data.chatId, existing: data.existing };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Errore rete' };
  }
}

/** Lista i messaggi di una chat. */
export async function listMessages(chatId: string): Promise<ChatMessage[]> {
  if (!hasToken() || !chatId) return [];
  try {
    const res = await httpRequest(buildApiUrl(`/api/chats/${encodeURIComponent(chatId)}/messages`), {
      method: 'GET',
      headers: authHeaders(),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) return [];
    const messages = Array.isArray(data.messages) ? data.messages : [];
    return messages
      .map((m: any) => {
        const decoded = decodeFirestoreFields(m.fields || m);
        return {
          ...decoded,
          id: m.id || decoded.id,
          senderUid: decoded.senderUid || '',
          content: decoded.content || '',
          type: decoded.type || 'text',
          timestamp: decoded.timestamp || decoded.createdAt || new Date().toISOString(),
        } as ChatMessage;
      })
      .sort((a: any, b: any) => String(a.timestamp).localeCompare(String(b.timestamp)));
  } catch {
    return [];
  }
}

/** Invia un messaggio (testo o vocale con URL già persistito). */
export async function sendChatMessage(
  chatId: string,
  content: string,
  opts?: { type?: 'text' | 'voice' | 'image'; voiceNoteUrl?: string; voiceDurationSec?: number }
): Promise<{ success: boolean; message?: ChatMessage; error?: string }> {
  if (!hasToken()) return { success: false, error: 'Token Pi assente' };
  if (!chatId || !content?.trim()) return { success: false, error: 'Contenuto mancante' };
  try {
    const res = await httpRequest(buildApiUrl(`/api/chats/${encodeURIComponent(chatId)}/messages`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({
        content,
        type: opts?.type || 'text',
        voiceNoteUrl: opts?.voiceNoteUrl,
        voiceDurationSec: opts?.voiceDurationSec,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.success === false) {
      return { success: false, error: data?.error || `HTTP ${res.status}` };
    }
    return {
      success: true,
      message: data.message
        ? ({
            ...decodeFirestoreFields(data.message.fields || data.message),
            id: data.message.id,
            senderUid: data.message.senderUid || '',
            content,
            type: opts?.type || 'text',
            timestamp: new Date().toISOString(),
          } as ChatMessage)
        : undefined,
    };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Errore rete' };
  }
}