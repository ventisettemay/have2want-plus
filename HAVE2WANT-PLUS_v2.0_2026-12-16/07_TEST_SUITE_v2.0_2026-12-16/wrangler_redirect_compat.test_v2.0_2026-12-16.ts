import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const wrangler = readFileSync('wrangler.toml', 'utf8');
const worker = readFileSync('worker.ts', 'utf8');

describe('wrangler.toml — compatibilità del Worker', () => {
  it('dichiara fetch_redirect_error perché il codice usa redirect: "error"', () => {
    expect(worker).toMatch(/redirect:\s*'error'/);
    expect(wrangler).toMatch(/compatibility_flags\s*=\s*\[[^\]]*"fetch_redirect_error"/);
  });

  it('mantiene il Worker come entrypoint per le rotte /api/*', () => {
    expect(wrangler).toMatch(/main\s*=\s*"worker\.ts"/);
    expect(wrangler).toMatch(/run_worker_first\s*=\s*true/);
  });

  it('non contiene segreti in chiaro', () => {
    expect(wrangler).not.toMatch(/FIREBASE_SERVICE_ACCOUNT_JSON\s*=/);
    expect(wrangler).not.toMatch(/PI_API_KEY\s*=/);
    expect(wrangler).not.toMatch(/PRICE_LOCK_HMAC_SECRET\s*=/);
  });
});
