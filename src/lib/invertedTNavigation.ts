// ============================================================================
// src/lib/invertedTNavigation.ts
// Libreria di navigazione Architettura T Inversa — HAVE2WANT PLUS
// ============================================================================

/** Indice centrale HOME nel carosello orizzontale (5 pagine a sinistra + Home + 7 a destra) */
export const HOME_INDEX = 5;

/** Numero totale di pagine orizzontali */
export const TOTAL_PAGES = 13;

/** Numero totale di livelli verticali */
export const TOTAL_LEVELS = 4;

/** Soglia swipe orizzontale (px) */
export const SWIPE_THRESHOLD_X = 200;

/** Soglia swipe verticale (px) */
export const SWIPE_THRESHOLD_Y = 200;

/** Cooldown tra swipe (ms) */
export const SWIPE_COOLDOWN_MS = 400;

/** Definizione delle 13 pagine orizzontali (T Inversa) */
export interface InvertedTPage {
  id: string;
  label: string;
  icon: string;
  color: string;
  channel: string | null;
  branch: 'left' | 'center' | 'right';
}

export const PAGE_ORDER: InvertedTPage[] = [
  // SINISTRA (indici 0-4) — 5 pagine
  { id: 'soccorso',           label: 'Soccorso',           icon: 'AlertTriangle',  color: '#ef4444', channel: 'EMERGENCY',      branch: 'left' },
  { id: 'vetrina_pin',        label: 'Vetrina PIN',        icon: 'MapPin',         color: '#ffd700', channel: 'CREATOR_ADS',  branch: 'left' },
  { id: 'pubblicita',         label: 'Pubblicità',         icon: 'Megaphone',      color: '#ffd700', channel: 'CREATOR_ADS',  branch: 'left' },
  { id: 'defiance',           label: 'Defiance Pulse',     icon: 'Film',           color: '#ec4899', channel: 'DEFIANCE_PULSE', branch: 'left' },
  { id: 'chat',               label: 'Chat e Videochat',   icon: 'MessageSquare',  color: '#22c55e', channel: 'CHAT',         branch: 'left' },
  // CENTRO (indice 5) — HOME / GLOBO
  { id: 'home',               label: 'Home',               icon: 'Globe',          color: '#00ff66', channel: 'HOME',         branch: 'center' },
  // DESTRA (indici 6-12) — 7 pagine, tutte raggiungibili dai satelliti
  { id: 'marketplace',        label: 'Marketplace',        icon: 'ShoppingBag',    color: '#a855f7', channel: 'SUPERMARKET',  branch: 'right' },
  { id: 'tracktrick',         label: 'TrackTrick Hub',     icon: 'ShieldCheck',    color: '#14b8a6', channel: 'TRACKTRICK',   branch: 'right' },
  { id: 'market_esterni',     label: 'Market Esterni',     icon: 'ExternalLink',   color: '#f97316', channel: 'EXTERNAL',     branch: 'right' },
  { id: 'km0',                label: 'Km 0',               icon: 'TreePine',       color: '#10b981', channel: 'KMZERO',       branch: 'right' },
  { id: 'actionflow',         label: 'ActionFlow',         icon: 'Gamepad2',       color: '#8b5cf6', channel: 'ACTIONFLOW',   branch: 'right' },
  { id: 'profilo',            label: 'Profilo e Wallet',   icon: 'Wallet',         color: '#10b981', channel: 'PROFILE',      branch: 'right' },
  { id: 'guide',              label: 'Guide & Riparazioni', icon: 'BookOpen',      color: '#f59e0b', channel: 'GUIDES',       branch: 'right' },
];

/** Definizione dei 4 livelli verticali */
export interface InvertedTLevel {
  level: number;
  label: string;
  description: string;
}

export const VERTICAL_LEVELS: InvertedTLevel[] = [
  { level: 0, label: 'HOME',         description: 'Globo 3D — Visione mondiale' },
  { level: 1, label: 'GEOPOLITICO',  description: 'Confini e 195 paesi' },
  { level: 2, label: 'MAPPA',        description: 'Urbano 3D, edifici e rotte OSRM' },
  { level: 3, label: 'METEO',        description: 'Globo, RainViewer e cartina meteorologica' },
];

/** Normalizza un indice pagina nell'intervallo [0, TOTAL_PAGES-1] */
export function normalizePageIndex(index: number): number {
  return ((index % TOTAL_PAGES) + TOTAL_PAGES) % TOTAL_PAGES;
}

/** Normalizza un livello verticale nell'intervallo [0, TOTAL_LEVELS-1] */
export function normalizeLevel(level: number): number {
  return Math.max(0, Math.min(TOTAL_LEVELS - 1, level));
}

/** Ottiene la pagina per indice */
export function getPageByIndex(index: number): InvertedTPage | null {
  const normalized = normalizePageIndex(index);
  return PAGE_ORDER[normalized] || null;
}

/** Ottiene il livello per indice */
export function getLevelByIndex(level: number): InvertedTLevel | null {
  const normalized = normalizeLevel(level);
  return VERTICAL_LEVELS.find((l) => l.level === normalized) || null;
}

/** Verifica se un indice è valido */
export function isValidPageIndex(index: number): boolean {
  return index >= 0 && index < TOTAL_PAGES;
}

/** Verifica se un livello è valido */
export function isValidLevel(level: number): boolean {
  return level >= 0 && level < TOTAL_LEVELS;
}

/** Calcola l'indice della pagina successiva (wrap-around) */
export function nextPageIndex(current: number): number {
  return normalizePageIndex(current + 1);
}

/** Calcola l'indice della pagina precedente (wrap-around) */
export function prevPageIndex(current: number): number {
  return normalizePageIndex(current - 1);
}

/** Calcola il livello successivo */
export function nextLevel(current: number): number {
  return normalizeLevel(current + 1);
}

/** Calcola il livello precedente */
export function prevLevel(current: number): number {
  return normalizeLevel(current - 1);
}

/** Ottiene il colore del canale per una pagina */
export function getPageColor(page: InvertedTPage): string {
  return page.color;
}

/** Ottiene il ramo (branch) di una pagina */
export function getPageBranch(page: InvertedTPage): 'left' | 'center' | 'right' {
  return page.branch;
}

/** Direzione swipe rilevata */
export type SwipeDirection = 'horizontal' | 'vertical' | 'none';

/** Rileva la direzione dello swipe basata su deltaX e deltaY */
export function detectSwipeDirection(deltaX: number, deltaY: number): SwipeDirection {
  const absX = Math.abs(deltaX);
  const absY = Math.abs(deltaY);
  if (absX > SWIPE_THRESHOLD_X && absX > absY) return 'horizontal';
  if (absY > SWIPE_THRESHOLD_Y && absY > absX) return 'vertical';
  return 'none';
}
