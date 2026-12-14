import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TrackTrickPage } from '../src/components/have2want/TrackTrickPage';
import { HOME_INDEX, PAGE_ORDER, TOTAL_PAGES, getPageByIndex } from '../src/lib/invertedTNavigation';

describe('TrackTrick Hub page', () => {
  it('occupies page 6 without changing the 11-page T layout', () => {
    expect(TOTAL_PAGES).toBe(11);
    expect(HOME_INDEX).toBe(5);
    expect(PAGE_ORDER).toHaveLength(11);
    expect(PAGE_ORDER[5].id).toBe('marketplace');
    expect(getPageByIndex(6)?.id).toBe('tracktrick');
    expect(getPageByIndex(6)?.label).toBe('TrackTrick Hub');
  });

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
