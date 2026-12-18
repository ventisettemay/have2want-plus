import { describe, it, expect } from 'vitest';
import {
  INTEGRATION_KEYS,
  buildIntegrationsStatus,
  isApiPath,
} from '../server/integrationsStatus';
import { handleWorkerRequest } from '../worker';

const FULL_ENV = {
  WINDY_WEBCAMS_API_KEY: 'windy-secret-value',
  UPSTASH_REDIS_REST_URL: 'https://upstash.example',
  UPSTASH_REDIS_REST_TOKEN: 'upstash-token-value',
  TURSO_DATABASE_URL: 'libsql://turso.example',
  TURSO_AUTH_TOKEN: 'turso-token-value',
  POSTHOG_API_KEY: 'phc_posthog_key_value',
  POSTHOG_HOST: 'us.i.posthog.com',
  TOMTOM_API_KEY: 'tomtom-key-value',
  CF_ACCOUNT_ID: 'cf-account-value',
  CF_API_TOKEN: 'cf-token-value',
  CLOUDINARY_CLOUD_NAME: 'cloudinary-name',
  CLOUDINARY_UPLOAD_PRESET: 'cloudinary-preset',
  GROQ_API_KEY: 'gsk_groq_key_value',
} as const;

describe('integrationsStatus — buildIntegrationsStatus', () => {
  it('con env vuoto ogni chiave risulta non configurata', () => {
    const status = buildIntegrationsStatus({});
    for (const key of INTEGRATION_KEYS) {
      expect(status.integrations[key].configured).toBe(false);
    }
    expect(status.allConfigured).toBe(false);
  });

  it('con tutte le chiavi presenti ogni gruppo risulta configurato', () => {
    const status = buildIntegrationsStatus(FULL_ENV);
    expect(status.allConfigured).toBe(true);
    expect(status.groups).toEqual({
      upstash: true,
      turso: true,
      cloudinary: true,
      cloudflareAi: true,
      posthog: true,
      tomtom: true,
      windy: true,
      groq: true,
    });
  });

  it('applica trim: POSTHOG_HOST e URL con soli spazi o a capo non sono configurati', () => {
    const status = buildIntegrationsStatus({
      POSTHOG_HOST: '  \n ',
      UPSTASH_REDIS_REST_URL: '\n',
      TURSO_DATABASE_URL: '   ',
    });
    expect(status.integrations.POSTHOG_HOST.configured).toBe(false);
    expect(status.integrations.UPSTASH_REDIS_REST_URL.configured).toBe(false);
    expect(status.integrations.TURSO_DATABASE_URL.configured).toBe(false);
    expect(status.groups.posthog).toBe(false);
  });

  it('accetta valori con a capo finale, come incollati dalla dashboard', () => {
    const status = buildIntegrationsStatus({
      POSTHOG_HOST: ' us.i.posthog.com\n',
      POSTHOG_API_KEY: 'phc_key\n',
    });
    expect(status.integrations.POSTHOG_HOST.configured).toBe(true);
    expect(status.groups.posthog).toBe(true);
  });

  it('un gruppo con una sola chiave su due non è configurato', () => {
    const status = buildIntegrationsStatus({
      UPSTASH_REDIS_REST_URL: 'https://upstash.example',
      CLOUDINARY_CLOUD_NAME: 'only-name',
    });
    expect(status.integrations.UPSTASH_REDIS_REST_URL.configured).toBe(true);
    expect(status.groups.upstash).toBe(false);
    expect(status.groups.cloudinary).toBe(false);
  });

  it('non espone mai i valori delle chiavi', () => {
    const payload = JSON.stringify(buildIntegrationsStatus(FULL_ENV));
    for (const value of Object.values(FULL_ENV)) {
      expect(payload).not.toContain(value);
    }
  });

  it('isApiPath riconosce solo /api e /api/...', () => {
    expect(isApiPath('/api')).toBe(true);
    expect(isApiPath('/api/')).toBe(true);
    expect(isApiPath('/api/integrations/status')).toBe(true);
    expect(isApiPath('/apix')).toBe(false);
    expect(isApiPath('/marketplace')).toBe(false);
    expect(isApiPath('/')).toBe(false);
  });
});

describe('Worker — /api/integrations/status', () => {
  it('restituisce 200 con soli booleani e senza valori', async () => {
    const res = await handleWorkerRequest(
      new Request('https://urbano3d.example/api/integrations/status'),
      FULL_ENV
    );
    expect(res.status).toBe(200);

    const text = await res.text();
    for (const value of Object.values(FULL_ENV)) {
      expect(text).not.toContain(value);
    }

    const body = JSON.parse(text);
    expect(body.success).toBe(true);
    expect(body.allConfigured).toBe(true);
    for (const key of INTEGRATION_KEYS) {
      expect(typeof body.integrations[key].configured).toBe('boolean');
      expect(body.integrations[key].configured).toBe(true);
    }
    for (const value of Object.values(body.groups)) {
      expect(typeof value).toBe('boolean');
    }
  });

  it('senza binding restituisce configured:false, non un errore', async () => {
    const res = await handleWorkerRequest(
      new Request('https://urbano3d.example/api/integrations/status')
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.allConfigured).toBe(false);
    expect(body.integrations.TOMTOM_API_KEY.configured).toBe(false);
  });
});

describe('Worker — rotta /api sconosciuta', () => {
  it('risponde 404 JSON invece di servire index.html', async () => {
    const res = await handleWorkerRequest(
      new Request('https://urbano3d.example/api/rotta-inesistente')
    );
    expect(res.status).toBe(404);
    expect(res.headers.get('Content-Type')).toContain('application/json');
    expect(await res.json()).toEqual({ error: 'Not found' });
  });
});
