import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

function read(rel: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), rel), 'utf-8');
}

describe('Valuta mostrata all\'utente: mai USD, sempre π + valuta locale', () => {
  it('PriceLockCheckout non espone USD', () => {
    const src = read('src/components/have2want/PriceLockCheckout.tsx');
    expect(src).not.toMatch(/USD/);
  });

  it('PriceLockCheckout mostra l\'importo in π e l\'equivalente locale', () => {
    const src = read('src/components/have2want/PriceLockCheckout.tsx');
    expect(src).toContain('{lock.amountPi} π');
    expect(src).toContain('formatLocalEquivalent');
  });

  it('Vetrina Km 0 mostra π affiancato dalla valuta locale', () => {
    const src = read('src/components/have2want/VetrinaKmZero.tsx');
    expect(src).toContain('localEquivalentLabel');
    expect(src).toContain('π');
    expect(src).not.toMatch(/USD/);
  });

  it('Bacheca Lavoro mostra π affiancato dalla valuta locale e nessun prezzo fisso nel testo', () => {
    const src = read('src/components/have2want/BachecaLavoroP2P.tsx');
    expect(src).toContain('localEquivalentLabel');
    expect(src).not.toContain('20π/10π');
    expect(src).not.toMatch(/USD/);
  });
});
