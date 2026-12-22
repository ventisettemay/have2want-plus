import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const src = readFileSync(resolve(__dirname, '../src/components/have2want/InvertedTPages.tsx'), 'utf8');
const listings = readFileSync(resolve(__dirname, '../src/components/have2want/ExternalListings.tsx'), 'utf8');

describe('Market Esterni: apertura interna', () => {
  it('mostra il market esterno dentro un iframe della pagina', () => {
    expect(src).toMatch(/<iframe[\s\S]{0,200}src=\{toSafeExternalUrl\(pendingExternalTarget\.url\)/);
    expect(src).toContain('Aperto dentro HAVE2WANT PLUS');
  });

  it('tiene il pulsante di riserva per i siti che bloccano la vista interna', () => {
    expect(src).toContain('Apri nel browser');
  });

  it('anche le schede di ExternalListings passano alla vista interna', () => {
    expect(listings).toContain('onOpenExternal');
    expect(src).toContain('onOpenExternal={(url, storeName) => setPendingExternalTarget');
  });
});
