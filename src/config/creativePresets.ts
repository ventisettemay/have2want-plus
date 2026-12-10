// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// ============================================================================
// creativePresets.ts — Modelli visivi + Template di contenuto (testo/prompt)
// Usati da VideoCreator, CreativeStudio, DefiancePulseHub, BusinessSponsorModal.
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
  /** Template di contenuto associato (opzionale) */
  contentTemplateId?: string;
}

// ============================================================================
// TEMPLATE DI CONTENUTO — Testo/Prompt pronti per generazione immediata
// ============================================================================

export interface ContentTemplate {
  id: string;
  label: string;
  description: string;
  icon: string;
  /** Per CreativeStudio: titolo, sottotitolo, CTA, suggerimenti palette */
  creative?: {
    title: string;
    subtitle: string;
    cta: string;
    suggestedPalette?: { bg: string; color: string; accent: string };
  };
  /** Per VideoCreator: struttura scena, testi overlay, durata stimata */
  video?: {
    sceneScript: string;           // Descrizione scena per scena
    textOverlays: Array<{ content: string; startTime: number; duration: number; position: 'top' | 'center' | 'bottom' }>;
    suggestedDuration: number;     // secondi
    suggestedFormat?: '16:9' | '9:16' | '1:1' | '4:3';
  };
  /** Per DefiancePulseHub: titolo, formato creator, placement suggerito */
  defiance?: {
    title: string;
    format: 'MUSIC' | 'VIDEO' | 'PROMO';
    placement: 'PIN_VIDEO' | 'BANNER' | 'CREATOR_SPACE';
    mediaHint: string;             // Suggerimento tipo media (es. "Video tutorial 60s", "Audio brano 30s")
  };
  /** Tag per filtraggio/categorizzazione */
  tags: string[];
}

// Template di contenuto pronti all'uso
export const CONTENT_TEMPLATES: ContentTemplate[] = [
  // ---- Offerta Locale / Artigiano / Mestiere ----
  {
    id: 'tpl_offerta_locale',
    label: 'Offerta Locale',
    description: 'Promozione servizio/prodotto geolocalizzato per clienti vicini',
    icon: '📍',
    tags: ['locale', 'servizi', 'artigiano', 'vicinanza'],
    creative: {
      title: 'Offerta Speciale in Zona',
      subtitle: 'Servizio professionale a km 0 — Prenota ora',
      cta: 'Prenota qui',
      suggestedPalette: { bg: '#022c22', color: '#d1fae5', accent: '#10b981' },
    },
    video: {
      sceneScript: 'Inquadratura locale → Presentazione servizio → Benefici per clienti vicini → Call to action con mappa',
      textOverlays: [
        { content: 'Servizi nella tua zona', startTime: 0, duration: 3, position: 'top' },
        { content: 'Professionisti verificati', startTime: 3, duration: 3, position: 'center' },
        { content: 'Prenota ora su HAVE2WANT', startTime: 6, duration: 4, position: 'bottom' },
      ],
      suggestedDuration: 10,
      suggestedFormat: '9:16',
    },
    defiance: {
      title: 'Il mio mestiere a km 0',
      format: 'VIDEO',
      placement: 'PIN_VIDEO',
      mediaHint: 'Video tutorial 60s del tuo lavoro',
    },
  },
  {
    id: 'tpl_artigiano_mestiere',
    label: 'Artigiano / Mestiere',
    description: 'Mostra la tua maestria: tutorial, processo, risultato finale',
    icon: '🛠️',
    tags: ['artigiano', 'mestiere', 'tutorial', 'manualità'],
    creative: {
      title: 'Maestria Artigiana',
      subtitle: 'Fatto a mano con passione — Pezzi unici',
      cta: 'Scopri la collezione',
      suggestedPalette: { bg: '#3b2f2f', color: '#fde68a', accent: '#f59e0b' },
    },
    video: {
      sceneScript: 'Mani al lavoro → Dettaglio tecnica → Pezzo finito → Contatti',
      textOverlays: [
        { content: 'L\'arte del fatto a mano', startTime: 0, duration: 4, position: 'top' },
        { content: 'Tradizione e innovazione', startTime: 4, duration: 4, position: 'center' },
        { content: 'Commissioni aperte →', startTime: 8, duration: 4, position: 'bottom' },
      ],
      suggestedDuration: 12,
      suggestedFormat: '1:1',
    },
    defiance: {
      title: 'Tutorial: il mio mestiere',
      format: 'VIDEO',
      placement: 'CREATOR_SPACE',
      mediaHint: 'Video tutorial 90s passo-passo',
    },
  },

  // ---- Evento / Novità ----
  {
    id: 'tpl_evento_novita',
    label: 'Evento / Novità',
    description: 'Lancio prodotto, apertura, evento speciale, annuncio urgente',
    icon: '🎉',
    tags: ['evento', 'novità', 'lancio', 'urgente', 'apertura'],
    creative: {
      title: '🎉 Novità Assoluta!',
      subtitle: 'Non perderti l\'evento dell\'anno — Posti limitati',
      cta: 'Partecipa ora',
      suggestedPalette: { bg: '#2e1065', color: '#f3e8ff', accent: '#a855f7' },
    },
    video: {
      sceneScript: 'Teaser countdown → Reveal evento → Dettagli data/luogo → Urgenza CTA',
      textOverlays: [
        { content: 'Qualcosa di grande arriva...', startTime: 0, duration: 3, position: 'top' },
        { content: 'Sabato 15 — Piazza Centrale', startTime: 3, duration: 4, position: 'center' },
        { content: 'Iscriviti gratis ora!', startTime: 7, duration: 3, position: 'bottom' },
      ],
      suggestedDuration: 10,
      suggestedFormat: '16:9',
    },
    defiance: {
      title: 'Lancio: Nuova Collezione',
      format: 'PROMO',
      placement: 'BANNER',
      mediaHint: 'Video promo 30s o banner animato',
    },
  },

  // ---- Video Promo Veloce ----
  {
    id: 'tpl_video_promo_veloce',
    label: 'Video Promo Veloce',
    description: 'Struttura pronta per video promozionale 15-30s ad alto impatto',
    icon: '⚡',
    tags: ['promo', 'veloce', 'social', 'reels', 'tiktok', 'ads'],
    creative: {
      title: 'Offerta Lampo ⚡',
      subtitle: 'Solo per 48 ore — Sconto esclusivo community',
      cta: 'Attiva ora',
      suggestedPalette: { bg: '#451a03', color: '#fef3c7', accent: '#f59e0b' },
    },
    video: {
      sceneScript: 'Hook visivo 1s → Beneficio chiave 3s → Prova sociale 3s → CTA urgente 3s',
      textOverlays: [
        { content: '🔥 OFFERTA LIMITATA', startTime: 0, duration: 2, position: 'top' },
        { content: '50% su tutti i servizi', startTime: 2, duration: 3, position: 'center' },
        { content: 'Scade tra 48h → Tocca qui', startTime: 5, duration: 4, position: 'bottom' },
      ],
      suggestedDuration: 10,
      suggestedFormat: '9:16',
    },
    defiance: {
      title: 'Promo Flash Community',
      format: 'PROMO',
      placement: 'PIN_VIDEO',
      mediaHint: 'Video verticale 15s stile Reels/TikTok',
    },
  },

  // ---- Servizi Professionali ----
  {
    id: 'tpl_servizi_professionali',
    label: 'Servizi Professionali',
    description: 'Consulenza, freelance, servizi B2B/B2C con credenziali',
    icon: '💼',
    tags: ['professionale', 'consulenza', 'freelance', 'b2b', 'servizi'],
    creative: {
      title: 'Esperto al tuo servizio',
      subtitle: 'Anni di esperienza — Risultati misurabili',
      cta: 'Richiedi preventivo',
      suggestedPalette: { bg: '#0f172a', color: '#ffffff', accent: '#22d3ee' },
    },
    video: {
      sceneScript: 'Presentazione esperto → Case study → Metodo di lavoro → Contatto diretto',
      textOverlays: [
        { content: 'Consulenza su misura', startTime: 0, duration: 4, position: 'top' },
        { content: '+50 progetti completati', startTime: 4, duration: 4, position: 'center' },
        { content: 'Prima call gratuita', startTime: 8, duration: 4, position: 'bottom' },
      ],
      suggestedDuration: 12,
      suggestedFormat: '16:9',
    },
    defiance: {
      title: 'Il mio metodo di lavoro',
      format: 'VIDEO',
      placement: 'CREATOR_SPACE',
      mediaHint: 'Video spiegazione metodo 60-90s',
    },
  },

  // ---- Prodotto KM0 / Filiera Corta ----
  {
    id: 'tpl_prodotto_km0',
    label: 'Prodotto KM0 / Filiera Corta',
    description: 'Prodotti agricoli, alimentari, filiera corta diretta produttore-consumatore',
    icon: '🌾',
    tags: ['km0', 'agricoltura', 'filiera-corta', 'bio', 'locale', 'alimentare'],
    creative: {
      title: 'Fresco dal produttore',
      subtitle: 'Raccolto oggi — Sul tuo tavolo domani',
      cta: 'Ordina la tua cassetta',
      suggestedPalette: { bg: '#052e2b', color: '#a7f3d0', accent: '#14b8a6' },
    },
    video: {
      sceneScript: 'Campo/azienda → Raccolto fresco → Confezione → Consegna a domicilio',
      textOverlays: [
        { content: 'Dal campo alla tavola', startTime: 0, duration: 3, position: 'top' },
        { content: 'Zero intermediari', startTime: 3, duration: 3, position: 'center' },
        { content: 'Ordina su HAVE2WANT KM0', startTime: 6, duration: 4, position: 'bottom' },
      ],
      suggestedDuration: 10,
      suggestedFormat: '1:1',
    },
    defiance: {
      title: 'La mia filiera corta',
      format: 'VIDEO',
      placement: 'PIN_VIDEO',
      mediaHint: 'Video azienda agricola 60s',
    },
  },
];

export const VISUAL_PRESETS: VisualPreset[] = [
  // ---- Video ----
  { id: 'v_landscape', label: 'Orizzontale 16:9', category: 'video', icon: '🎬', palette: { bg: '#0f172a', color: '#ffffff', accent: '#22d3ee' }, format: '16:9', cta: "Vai all'offerta", contentTemplateId: 'tpl_video_promo_veloce' },
  { id: 'v_portrait', label: 'Verticale 9:16', category: 'video', icon: '📱', palette: { bg: '#1e1b4b', color: '#f3e8ff', accent: '#a855f7' }, format: '9:16', cta: 'Scopri di più', contentTemplateId: 'tpl_video_promo_veloce' },
  { id: 'v_square', label: 'Quadrato 1:1', category: 'video', icon: '🟪', palette: { bg: '#022c22', color: '#d1fae5', accent: '#10b981' }, format: '1:1', cta: 'Acquista ora', contentTemplateId: 'tpl_prodotto_km0' },

  // ---- Creative ----
  { id: 'c_modern', label: 'Moderno', category: 'creative', icon: '🌐', palette: { bg: '#0f172a', color: '#ffffff', accent: '#22d3ee' }, cta: "Vai all'offerta", contentTemplateId: 'tpl_servizi_professionali' },
  { id: 'c_amber', label: 'Ambra Pi', category: 'creative', icon: '🟠', palette: { bg: '#451a03', color: '#fef3c7', accent: '#f59e0b' }, cta: 'Scopri Pi', contentTemplateId: 'tpl_video_promo_veloce' },
  { id: 'c_emerald', label: 'Smeraldo', category: 'creative', icon: '🟢', palette: { bg: '#022c22', color: '#d1fae5', accent: '#10b981' }, cta: 'Km 0 locale', contentTemplateId: 'tpl_prodotto_km0' },
  { id: 'c_violet', label: 'Violetto', category: 'creative', icon: '🟣', palette: { bg: '#2e1065', color: '#f3e8ff', accent: '#a855f7' }, cta: 'Scopri di più', contentTemplateId: 'tpl_evento_novita' },

  // ---- Business ----
  { id: 'b_artigianato', label: 'Artigianato', category: 'business', icon: '🛠️', palette: { bg: '#3b2f2f', color: '#fde68a', accent: '#f59e0b' }, categoryKey: 'artigianato', contentTemplateId: 'tpl_artigiano_mestiere' },
  { id: 'b_ristorante', label: 'Ristorante', category: 'business', icon: '🍽️', palette: { bg: '#3f1d1d', color: '#fecaca', accent: '#ef4444' }, categoryKey: 'ristorazione', contentTemplateId: 'tpl_offerta_locale' },
  { id: 'b_tech', label: 'Tecnologia', category: 'business', icon: '💻', palette: { bg: '#0f172a', color: '#bfdbfe', accent: '#3b82f6' }, categoryKey: 'tecnologia', contentTemplateId: 'tpl_servizi_professionali' },
  { id: 'b_benessere', label: 'Benessere', category: 'business', icon: '🧘', palette: { bg: '#052e2b', color: '#a7f3d0', accent: '#14b8a6' }, categoryKey: 'benessere', contentTemplateId: 'tpl_offerta_locale' },
];

export function presetsFor(category: PresetCategory): VisualPreset[] {
  return VISUAL_PRESETS.filter((p) => p.category === category);
}

export function getContentTemplate(id: string): ContentTemplate | undefined {
  return CONTENT_TEMPLATES.find((t) => t.id === id);
}

export function contentTemplatesForTag(tag: string): ContentTemplate[] {
  return CONTENT_TEMPLATES.filter((t) => t.tags.includes(tag));
}
