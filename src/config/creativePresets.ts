// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// ============================================================================
// creativePresets.ts — Modelli visivi predefiniti selezionabili con un tocco
// Usati da VideoCreator, CreativeStudio e BusinessSponsorModal.
// ============================================================================

export type PresetCategory = 'video' | 'creative' | 'business';

export interface VisualPreset {
  id: string;
  label: string;
  category: PresetCategory;
  icon: string;
  palette: { bg: string; color: string; accent: string };
  format?: string;
  cta?: string;
  categoryKey?: string;
}

export const VISUAL_PRESETS: VisualPreset[] = [
  // ---- Video ----
  { id: 'v_landscape', label: 'Orizzontale 16:9', category: 'video', icon: '🎬', palette: { bg: '#0f172a', color: '#ffffff', accent: '#22d3ee' }, format: '16:9', cta: "Vai all'offerta" },
  { id: 'v_portrait', label: 'Verticale 9:16', category: 'video', icon: '📱', palette: { bg: '#1e1b4b', color: '#f3e8ff', accent: '#a855f7' }, format: '9:16', cta: 'Scopri di più' },
  { id: 'v_square', label: 'Quadrato 1:1', category: 'video', icon: '🟪', palette: { bg: '#022c22', color: '#d1fae5', accent: '#10b981' }, format: '1:1', cta: 'Acquista ora' },

  // ---- Creative ----
  { id: 'c_modern', label: 'Moderno', category: 'creative', icon: '🌐', palette: { bg: '#0f172a', color: '#ffffff', accent: '#22d3ee' }, cta: "Vai all'offerta" },
  { id: 'c_amber', label: 'Ambra Pi', category: 'creative', icon: '🟠', palette: { bg: '#451a03', color: '#fef3c7', accent: '#f59e0b' }, cta: 'Scopri Pi' },
  { id: 'c_emerald', label: 'Smeraldo', category: 'creative', icon: '🟢', palette: { bg: '#022c22', color: '#d1fae5', accent: '#10b981' }, cta: 'Km 0 locale' },
  { id: 'c_violet', label: 'Violetto', category: 'creative', icon: '🟣', palette: { bg: '#2e1065', color: '#f3e8ff', accent: '#a855f7' }, cta: 'Scopri di più' },

  // ---- Business ----
  { id: 'b_artigianato', label: 'Artigianato', category: 'business', icon: '🛠️', palette: { bg: '#3b2f2f', color: '#fde68a', accent: '#f59e0b' }, categoryKey: 'artigianato' },
  { id: 'b_ristorante', label: 'Ristorante', category: 'business', icon: '🍽️', palette: { bg: '#3f1d1d', color: '#fecaca', accent: '#ef4444' }, categoryKey: 'ristorante' },
  { id: 'b_tech', label: 'Tecnologia', category: 'business', icon: '💻', palette: { bg: '#0f172a', color: '#bfdbfe', accent: '#3b82f6' }, categoryKey: 'tecnologia' },
  { id: 'b_benessere', label: 'Benessere', category: 'business', icon: '🧘', palette: { bg: '#052e2b', color: '#a7f3d0', accent: '#14b8a6' }, categoryKey: 'benessere' },
];

export function presetsFor(category: PresetCategory): VisualPreset[] {
  return VISUAL_PRESETS.filter((p) => p.category === category);
}