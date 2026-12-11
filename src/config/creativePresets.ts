export interface VisualPreset {
  id: string;
  category: 'video' | 'creative' | 'business' | string;
  palette: { bg: string; accent: string };
  categoryKey?: string;
}

export const VISUAL_PRESETS: VisualPreset[] = [
  { id: 'video-1', category: 'video', palette: { bg: '#000', accent: '#fff' } },
  { id: 'creative-1', category: 'creative', palette: { bg: '#111', accent: '#0f0' } },
  { id: 'business-1', category: 'business', palette: { bg: '#222', accent: '#00f' }, categoryKey: 'business' },
];

export function presetsFor(category: string): VisualPreset[] {
  return VISUAL_PRESETS.filter((p) => p.category === category);
}
