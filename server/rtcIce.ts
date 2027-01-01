// Un solo posto in cui si decide quali relay WebRTC offrire al browser.
// Lo usano sia il server di sviluppo (server.ts) sia il Worker di produzione
// (worker.ts): le due rotte non possono piu' divergere.

export interface RtcIceServer {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export interface RtcIceEnv {
  TURN_URL?: string;
  TURN_USERNAME?: string;
  TURN_CREDENTIAL?: string;
}

export interface RtcIceConfig {
  turnConfigured: boolean;
  iceServers: RtcIceServer[];
}

export const PUBLIC_STUN_URLS: readonly string[] = [
  'stun:stun.l.google.com:19302',
  'stun:stun1.l.google.com:19302',
  'stun:stun2.l.google.com:19302',
];

export function buildIceConfig(env: RtcIceEnv = {}): RtcIceConfig {
  const turnUrls = String(env.TURN_URL || '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
  const username = String(env.TURN_USERNAME || '').trim();
  const credential = String(env.TURN_CREDENTIAL || '').trim();
  const turnConfigured = turnUrls.length > 0 && Boolean(username) && Boolean(credential);

  const iceServers: RtcIceServer[] = [{ urls: [...PUBLIC_STUN_URLS] }];
  if (turnConfigured) {
    iceServers.push({ urls: turnUrls, username, credential });
  }
  return { turnConfigured, iceServers };
}
