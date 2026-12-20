import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('maplibre-gl', () => ({
  Map: vi.fn(),
  Marker: vi.fn(),
}));

import MeteoMapView from '../src/components/have2want/MeteoMapView';

describe('MeteoMapView — barra controlli leggibile da cellulare', () => {
  const html = renderToStaticMarkup(
    React.createElement(MeteoMapView, {
      country: { code: 'IT', name: 'Italia', flag: '🇮🇹', lat: 41.9, lng: 12.5 },
      listings: [],
      businesses: [],
      onBackToGlobe: () => {},
      onOpenCountrySelector: () => {},
      weatherEffectsEnabled: true,
      onToggleWeatherEffects: () => {},
    })
  );

  it('mostra il pulsante Controlli con etichetta leggibile e stato accessibile', () => {
    expect(html).toContain('id="btn-meteo-toggle-controls"');
    expect(html).toContain('aria-label="Nascondi controlli meteo"');
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('3 strati attivi');
  });

  it('elenca gli strati con nome, non solo icona', () => {
    expect(html).toContain('>Radar<');
    expect(html).toContain('>Neve<');
    expect(html).toContain('>PIN');
    expect(html).toContain('>Effetti<');
    expect(html).toContain('>Globo<');
  });

  it('usa testo e aree di tocco più grandi per il mobile', () => {
    expect(html).toContain('text-[13px]');
    expect(html).toContain('px-2.5 py-2 rounded-xl');
  });
});
