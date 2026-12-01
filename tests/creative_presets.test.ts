import { describe, it, expect } from 'vitest';
import { VISUAL_PRESETS, presetsFor } from '../src/config/creativePresets';

describe('creativePresets', () => {
  it('contiene preset per video, creative, business', () => {
    expect(presetsFor('video').length).toBeGreaterThan(0);
    expect(presetsFor('creative').length).toBeGreaterThan(0);
    expect(presetsFor('business').length).toBeGreaterThan(0);
  });

  it('ogni preset ha palette e id univoci', () => {
    const ids = VISUAL_PRESETS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(VISUAL_PRESETS.every((p) => p.palette?.bg && p.palette?.accent)).toBe(true);
  });

  it('i preset business hanno categoryKey', () => {
    expect(presetsFor('business').every((p) => !!p.categoryKey)).toBe(true);
  });
});