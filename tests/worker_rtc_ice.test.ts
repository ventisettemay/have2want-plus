import { describe, it, expect } from 'vitest';
import { handleWorkerRequest } from '../worker';

const BASE = 'https://urbano3d.example';

async function chiediIce(env: Record<string, unknown>) {
  const res = await handleWorkerRequest(new Request(`${BASE}/api/rtc/ice`), env as never);
  return { res, body: (await res.json()) as any };
}

describe('Worker: relay WebRTC /api/rtc/ice', () => {
  it('senza credenziali TURN risponde con soli STUN pubblici', async () => {
    const { res, body } = await chiediIce({});

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toContain('no-store');
    expect(body.success).toBe(true);
    expect(body.turnConfigured).toBe(false);
    expect(body.iceServers).toHaveLength(1);
    expect(body.iceServers[0].urls).toEqual([
      'stun:stun.l.google.com:19302',
      'stun:stun1.l.google.com:19302',
      'stun:stun2.l.google.com:19302',
    ]);
    expect(body.iceServers[0].username).toBeUndefined();
    expect(body.iceServers[0].credential).toBeUndefined();
    expect(JSON.stringify(body)).not.toContain('openrelayproject');
  });

  it('con TURN configurato aggiunge il relay e le sue credenziali', async () => {
    const { body } = await chiediIce({
      TURN_URL: 'turn:turn.example:3478?transport=udp, turn:turn.example:3478?transport=tcp',
      TURN_USERNAME: 'utente-prova',
      TURN_CREDENTIAL: 'credenziale-prova',
    });

    expect(body.turnConfigured).toBe(true);
    expect(body.iceServers).toHaveLength(2);
    expect(body.iceServers[1]).toEqual({
      urls: ['turn:turn.example:3478?transport=udp', 'turn:turn.example:3478?transport=tcp'],
      username: 'utente-prova',
      credential: 'credenziale-prova',
    });
  });

  it('una configurazione TURN parziale resta spenta: niente relay a meta', async () => {
    const { body } = await chiediIce({
      TURN_URL: 'turn:turn.example:3478',
      TURN_USERNAME: 'utente-prova',
    });

    expect(body.turnConfigured).toBe(false);
    expect(body.iceServers).toHaveLength(1);
  });

  it('le credenziali TURN non finiscono mai nel bundle del client', async () => {
    const sorgente = await import('node:fs').then((fs) =>
      fs.readFileSync('src/lib/turnService.ts', 'utf8')
    );

    expect(sorgente).toContain('/api/rtc/ice');
    expect(sorgente).not.toContain('openrelayproject');
    expect(sorgente).not.toMatch(/credential:\s*'/);
  });
});
