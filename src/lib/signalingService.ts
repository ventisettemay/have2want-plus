// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
/**
 * Client centralizzato per il signaling WebRTC.
 * Riutilizza gli endpoint backend esistenti (/api/calls, /api/calls/:callId/signal).
 */
import { buildApiUrl } from './apiConfig';
import { getDynamicIceServers } from './turnService';
import { getCurrentPiAccessToken, setCurrentPiAccessToken } from './piSdkService';

import { httpRequest } from '@/lib/httpClient';
export type SignalType = 'offer' | 'answer' | 'ice-candidate';

export interface SignalPayload {
  type: 'offer' | 'answer' | 'ice-candidate';
  payload: RTCSessionDescriptionInit | RTCIceCandidateInit | any;
}

export interface CreateCallRequest {
  calleeUid: string;
  listingId?: string;
}

export interface CreateCallResponse {
  success: boolean;
  callId: string;
  error?: string;
}

export interface SignalRequest {
  callId: string;
  type: SignalType;
  payload: any;
}

export interface SignalResponse {
  success: boolean;
  signalId?: string;
  error?: string;
}

export interface GetSignalsResponse {
  success: boolean;
  signals: Array<{
    id: string;
    callId: string;
    senderUid: string;
    type: SignalType;
    payload: any;
    timestamp: string;
  }>;
  error?: string;
}

export interface UpdateCallStatusRequest {
  callId: string;
  status: 'ringing' | 'connected' | 'ended' | 'rejected' | 'missed';
  durationSec?: number;
}

export interface CallStatusResponse {
  success: boolean;
  error?: string;
}

/**
 * Crea una nuova chiamata WebRTC.
 */
export async function createCall(
  piAccessToken: string,
  calleeUid: string,
  listingId?: string
): Promise<CreateCallResponse> {
  let res: Response;
  try {
    res = await httpRequest(buildApiUrl('/api/calls'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${piAccessToken}`,
      },
      body: JSON.stringify({ calleeUid, listingId }),
    });
  } catch (err: any) {
    return { success: false, callId: '', error: err?.message || 'Errore di rete' };
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { success: false, callId: '', error: data?.error || `HTTP ${res.status}` };
  }
  return data;
}

/**
 * Invia un segnale di signaling (offer, answer, ice-candidate).
 */
export async function sendSignal(
  piAccessToken: string,
  callId: string,
  type: 'offer' | 'answer' | 'ice-candidate',
  payload: any
): Promise<SignalResponse> {
  let res: Response;
  try {
    res = await httpRequest(buildApiUrl(`/api/calls/${encodeURIComponent(callId)}/signal`), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${piAccessToken}`,
      },
      body: JSON.stringify({ type, payload }),
    });
  } catch (err: any) {
    return { success: false, error: err?.message || 'Errore di rete' };
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { success: false, error: data?.error || `HTTP ${res.status}` };
  }
  return { success: true, signalId: data.signalId };
}

/**
 * Recupera i messaggi di signaling per una chiamata (polling).
 */
export async function getSignals(
  piAccessToken: string,
  callId: string
): Promise<GetSignalsResponse> {
  let res: Response;
  try {
    res = await httpRequest(buildApiUrl(`/api/calls/${encodeURIComponent(callId)}/signaling`), {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${piAccessToken}`,
      },
    });
  } catch (err: any) {
    return { success: false, signals: [], error: err?.message || 'Errore di rete' };
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { success: false, signals: [], error: data?.error || `HTTP ${res.status}` };
  }
  return data;
}

/**
 * Aggiorna lo stato di una chiamata.
 */
export async function updateCallStatus(
  piAccessToken: string,
  callId: string,
  status: 'ringing' | 'connected' | 'ended' | 'rejected' | 'missed',
  durationSec?: number
): Promise<CallStatusResponse> {
  let res: Response;
  try {
    res = await httpRequest(buildApiUrl(`/api/calls/${encodeURIComponent(callId)}`), {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${piAccessToken}`,
      },
      body: JSON.stringify({ status, durationSec }),
    });
  } catch (err: any) {
    return { success: false, error: err?.message || 'Errore di rete' };
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { success: false, error: data?.error || `HTTP ${res.status}` };
  }
  return { success: true };
}

/**
 * Helper per ottenere il token Pi dalla sessione unificata (piSdkService).
 */
export function getPiAccessToken(): string | null {
  return getCurrentPiAccessToken();
}

/**
 * Imposta il token Pi nella sessione unificata (piSdkService).
 */
export function setPiAccessToken(token: string): void {
  setCurrentPiAccessToken(token);
}

/**
 * Rimuove il token Pi dalla sessione unificata.
 */
export function clearPiAccessToken(): void {
  setCurrentPiAccessToken(null);
}
