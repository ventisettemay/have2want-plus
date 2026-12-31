import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import PageLogo from '../src/components/have2want/PageLogo';

function render(page: any): string {
  return renderToStaticMarkup(React.createElement(PageLogo, { page }));
}

describe('Testata pagine: HAVE2WANT solo in HOME, marchi per i tre progetti', () => {
  it('HOME mostra il marchio HAVE2WANT PLUS', () => {
    const html = render('home');
    expect(html).toContain('HAVE2WANT');
    expect(html).toContain('PLUS');
  });

  it('DefiancePulse, Track & Trick e ActionFlow Hub hanno il marchio dedicato', () => {
    expect(render('defiance')).toContain('Defiance');
    expect(render('defiance')).toContain('Pulse');
    expect(render('tracktrick')).toContain('Track');
    expect(render('tracktrick')).toContain('&amp; Trick');
    expect(render('actionflow')).toContain('ActionFlow');
    expect(render('actionflow')).toContain('Hub');
  });

  it('le altre pagine mostrano il proprio nome esatto e non HAVE2WANT', () => {
    const cases: Array<[any, string]> = [
      ['soccorso', 'Soccorso'],
      ['profilo', 'Profilo &amp; Wallet'],
      ['pubblicita', 'Pubblicità'],
      ['vetrina_pin', 'Vetrina PIN'],
      ['chat', 'Chat'],
      ['marketplace', 'Marketplace'],
      ['km0', 'Km0'],
      ['prodotti_mondo', 'Prodotti del Mondo'],
      ['market_esterni', 'Market Esterni'],
    ];
    for (const [page, label] of cases) {
      const html = render(page);
      expect(html).toContain(label);
      expect(html).not.toContain('HAVE2WANT');
    }
  });
});
