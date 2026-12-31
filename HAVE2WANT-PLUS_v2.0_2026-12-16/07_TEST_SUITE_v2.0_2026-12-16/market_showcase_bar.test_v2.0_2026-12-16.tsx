import React from 'react';
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import ShowcaseAutoBar from '../src/components/have2want/ShowcaseAutoBar';

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf-8');

const items = [
  { id: 'a', label: 'Annunci (12)', onSelect: () => undefined, active: true, accent: 'amber' as const },
  { id: 'b', label: 'Catalogo', onSelect: () => undefined, accent: 'emerald' as const },
];

describe('Barra comandi Market', () => {
  it('chiusa mostra solo la maniglia con i comandi richiudibili', () => {
    const html = renderToStaticMarkup(
      React.createElement(ShowcaseAutoBar, { items, visible: false, onReveal: () => undefined, ariaLabel: 'Comandi Market' })
    );
    expect(html).toContain('Comandi Market');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('Annunci (12)');
  });

  it('aperta mostra ogni voce con il proprio nome e stato attivo', () => {
    const html = renderToStaticMarkup(
      React.createElement(ShowcaseAutoBar, { items, visible: true, onReveal: () => undefined, onHide: () => undefined, ariaLabel: 'Comandi Market' })
    );
    expect(html).toContain('Annunci (12)');
    expect(html).toContain('Catalogo');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('Nascondi');
  });

  it('il Market la monta aperta, con le cinque sezioni e gli id storici', () => {
    const src = read('src/components/have2want/GlobalMarketplaceView.tsx');

    expect(src).toContain('const [isBarVisible, setIsBarVisible] = useState(true);');
    expect(src).toContain('ariaLabel="Comandi Market"');
    for (const id of ["id: 'annunci'", "id: 'catalogo'", "id: 'baratto'", "id: 'comparatore'", "id: 'lavoro'"]) {
      expect(src).toContain(id);
    }
    expect(src).toContain("buttonId: 'btn-market-tab-annunci'");
    expect(src).toContain("buttonId: 'btn-market-tab-comparator'");
  });
});
