import { describe, it, expect } from 'vitest';
import { runAiAssist } from '../server/aiAssist';

describe('TrackTrick: sei sezioni', () => {
  it('restituisce tutte e sei le sezioni anche senza provider AI', async () => {
    const res = (await runAiAssist(
      { targetSection: 'TRACKTRICK', textPrompt: 'abbonamento palestra con rinnovo tacito' },
      {}
    )) as any;
    const result = res.analysis ?? res;
    for (const key of ['trueCost', 'trick', 'watch', 'act', 'track', 'certified']) {
      expect(result[key], `sezione ${key}`).toBeTruthy();
      expect(typeof result[key].headline).toBe('string');
      expect(result[key].headline.length).toBeGreaterThan(0);
      expect(Array.isArray(result[key].points)).toBe(true);
      expect(result[key].points.length).toBeGreaterThan(0);
    }
  });
});
