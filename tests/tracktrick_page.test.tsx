import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TrackTrickPage } from '../src/components/have2want/TrackTrickPage';
import { HOME_INDEX, PAGE_ORDER, TOTAL_PAGES } from '../src/lib/invertedTNavigation';

describe('T-inverted horizontal layout', () => {
  it('keeps the canonical 11 pages with Home at the center', () => {
    expect(TOTAL_PAGES).toBe(11);
    expect(HOME_INDEX).toBe(5);
    expect(PAGE_ORDER).toHaveLength(11);
    expect(PAGE_ORDER.map((page) => page.id)).toEqual([
      'soccorso',
      'vetrina_pin',
      'pubblicita',
      'defiance',
      'chat',
      'home',
      'marketplace',
      'market_esterni',
      'km0',
      'actionflow',
      'profilo',
    ]);
    expect(PAGE_ORDER[5].id).toBe('home');
    expect(PAGE_ORDER[6].id).toBe('marketplace');
    expect(PAGE_ORDER[10].id).toBe('profilo');
    expect(PAGE_ORDER.some((page) => page.id === 'guide')).toBe(false);
  });
});

describe('TrackTrick Hub page', () => {
  it('renders the single hub with all six sections', () => {
    const html = renderToStaticMarkup(
      React.createElement(TrackTrickPage, {
        currentUser: { id: 'pioneer', username: 'pioneer' },
        selectedCountry: null,
      })
    );

    expect(html).toContain('TrackTrick Hub');
    expect(html).toContain('Don’t trust. Verify.');
    expect(html).toContain('Track');
    expect(html).toContain('Trick');
    expect(html).toContain('TrueCost');
    expect(html).toContain('Watch');
    expect(html).toContain('Act');
    expect(html).toContain('Certified');
    expect(html).toContain('Mondo / Globale');
    expect(html).not.toContain('Roma');
  });
});
