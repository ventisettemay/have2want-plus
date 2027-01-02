import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import AudioAdOverlay, {
  AUDIO_AD_OPEN_EVENT,
  AUDIO_AD_TOGGLE_EVENT,
} from '../src/components/have2want/AudioAdOverlay';
import AudioAdManager from '../src/components/have2want/AudioAdManager';
import { AD_PLACEMENT_CATALOG } from '../src/lib/countryAdvertisingPricing';

describe('Pubblicità Audio — sovrimpressione globale e separazione dalla musica esterna', () => {
  it('il player non occupa la pagina finché non viene aperto: è una comparsa', () => {
    expect(renderToStaticMarkup(React.createElement(AudioAdOverlay))).toBe('');
  });

  it('gli eventi globali parlano di Audio, non di Radio', () => {
    expect(AUDIO_AD_OPEN_EVENT).toBe('h2w:open-audio-ad');
    expect(AUDIO_AD_TOGGLE_EVENT).toBe('h2w:toggle-audio-ad');
  });

  it('la gestione spot vive nella creazione AI e non contiene il flusso musicale esterno', () => {
    const html = renderToStaticMarkup(React.createElement(AudioAdManager, {}));

    expect(html).toContain('Pubblicità Audio');
    expect(html).toContain('Crea Spot Audio');
    expect(html).toContain('Ascolta in sovrimpressione');

    expect(html).not.toContain('Musica da link esterno');
    expect(html).not.toContain('type="file"');
    expect(html).not.toMatch(/<audio/i);
  });

  it('il listino non usa più il nome Radio', () => {
    const audio = AD_PLACEMENT_CATALOG.AUDIO_SPOT;

    expect(audio.label).toBe('Pubblicità Audio H2W');
    expect(audio.shortLabel).toBe('Spot Audio AI');
    expect(`${audio.label} ${audio.shortLabel} ${audio.description}`).not.toMatch(/radio/i);
  });
});
