import { describe, it, expect } from 'vitest';
import { buildIceConfig, PUBLIC_STUN_URLS } from '../server/rtcIce';
import { mergeIceServers, GOOGLE_PUBLIC_STUN_SERVERS, PUBLIC_FALLBACK_STUN_SERVERS } from '../src/lib/freeServicesConfig';

describe('Relay WebRTC: una sola regola per server, Worker e client', () => {
  it('senza TURN la configurazione contiene solo i tre STUN pubblici', () => {
    const config = buildIceConfig({});

    expect(config.turnConfigured).toBe(false);
    expect(config.iceServers).toEqual([{ urls: [...PUBLIC_STUN_URLS] }]);
    expect(JSON.stringify(config)).not.toContain('credential');
  });

  it('con TURN completo aggiunge un secondo blocco con le credenziali', () => {
    const config = buildIceConfig({
      TURN_URL: 'turn:a.example:3478, turn:b.example:3478',
      TURN_USERNAME: 'utente',
      TURN_CREDENTIAL: 'segreto',
    });

    expect(config.turnConfigured).toBe(true);
    expect(config.iceServers).toHaveLength(2);
    expect(config.iceServers[1]).toEqual({
      urls: ['turn:a.example:3478', 'turn:b.example:3478'],
      username: 'utente',
      credential: 'segreto',
    });
  });

  it('una configurazione TURN incompleta resta spenta', () => {
    expect(buildIceConfig({ TURN_URL: 'turn:a.example:3478', TURN_USERNAME: 'utente' }).turnConfigured).toBe(false);
    expect(buildIceConfig({ TURN_URL: 'turn:a.example:3478', TURN_CREDENTIAL: 'segreto' }).turnConfigured).toBe(false);
    expect(buildIceConfig({ TURN_USERNAME: 'utente', TURN_CREDENTIAL: 'segreto' }).turnConfigured).toBe(false);
  });

  it('i doppioni STUN vengono rimossi prima di arrivare a RTCPeerConnection', () => {
    const doppioni = [...GOOGLE_PUBLIC_STUN_SERVERS, ...GOOGLE_PUBLIC_STUN_SERVERS];
    const uniti = mergeIceServers(doppioni, GOOGLE_PUBLIC_STUN_SERVERS);

    expect(uniti).toHaveLength(GOOGLE_PUBLIC_STUN_SERVERS.length);
  });

  it('il relay con credenziali non viene confuso con uno STUN omonimo', () => {
    const uniti = mergeIceServers(
      [{ urls: 'turn:relay.example:3478' }],
      [{ urls: 'turn:relay.example:3478', username: 'utente', credential: 'segreto' }]
    );

    expect(uniti).toHaveLength(2);
    expect(uniti[1].credential).toBe('segreto');
  });

  it('STUN di ripiego e STUN Google convivono senza duplicati', () => {
    const uniti = mergeIceServers(GOOGLE_PUBLIC_STUN_SERVERS, PUBLIC_FALLBACK_STUN_SERVERS, GOOGLE_PUBLIC_STUN_SERVERS);

    expect(uniti).toHaveLength(GOOGLE_PUBLIC_STUN_SERVERS.length + PUBLIC_FALLBACK_STUN_SERVERS.length);
  });
});
