// HAVE2WANT PLUS — T Rovesciata (Riorganizzazione Strutturale ⊥)
// Motore canonico di navigazione a 4 livelli verticali (Globi) e 13 pagine orizzontali con HOME al centro (indice 6).

import { isValidCoord } from './worldAtlas';

export type HorizontalPageId =
  | 'soccorso'
  | 'vetrina_pin'
  | 'pubblicita'
  | 'defiance'
  | 'chat'
  | 'home'
  | 'marketplace'
  | 'prodotti_mondo'
  | 'tracktrick'
  | 'market_esterni'
  | 'km0'
  | 'actionflow'
  | 'profilo'
  | 'geopolitico'
  | 'mappa_3d'
  | 'meteo'
  | 'progressione';

export type VerticalGlobeLevel = 0 | 1 | 2 | 3;

export interface HorizontalPageDef {
  index: number;
  id: HorizontalPageId;
  label: string;
  shortLabel: string;
  accentColor: string;
}

export interface VerticalLevelDef {
  level: VerticalGlobeLevel;
  id: 'HOME' | 'GEOPOLITICO' | 'MAPPA' | 'METEO';
  label: string;
  shortLabel: string;
  accentColor: string;
}

export const HOME_HORIZONTAL_INDEX = 6;
export const WORLD_PRODUCTS_HORIZONTAL_INDEX = 9;
export const TRACKTRICK_HORIZONTAL_INDEX = 11;
export const GEOPOLITICO_HORIZONTAL_INDEX = 13;
export const MAPPA_HORIZONTAL_INDEX = 14;
export const METEO_HORIZONTAL_INDEX = 15;
export const PROGRESSIONE_HORIZONTAL_INDEX = 16;

export const HORIZONTAL_PAGES: readonly HorizontalPageDef[] = [
  { index: 0, id: 'soccorso', label: 'Soccorso', shortLabel: 'Soccorso', accentColor: '#ef4444' },
  { index: 1, id: 'profilo', label: 'Profilo & Wallet', shortLabel: 'Profilo & Wallet', accentColor: '#a855f7' },
  { index: 2, id: 'pubblicita', label: 'Pubblicità', shortLabel: 'Pubblicità', accentColor: '#ffd700' },
  { index: 3, id: 'vetrina_pin', label: 'Vetrina PIN', shortLabel: 'Vetrina PIN', accentColor: '#8b5cf6' },
  { index: 4, id: 'defiance', label: 'DefiancePulse', shortLabel: 'DefiancePulse', accentColor: '#ec4899' },
  { index: 5, id: 'chat', label: 'Chat & Videochat', shortLabel: 'Chat & Videochat', accentColor: '#06b6d4' },
  { index: 6, id: 'home', label: 'HOME', shortLabel: 'HOME', accentColor: '#00ff66' },
  { index: 7, id: 'marketplace', label: 'Marketplace', shortLabel: 'Marketplace', accentColor: '#10b981' },
  { index: 8, id: 'km0', label: 'Km0', shortLabel: 'Km0', accentColor: '#22c55e' },
  { index: 9, id: 'prodotti_mondo', label: 'Prodotti del Mondo', shortLabel: 'Prodotti', accentColor: '#f59e0b' },
  { index: 10, id: 'market_esterni', label: 'Market Esterni', shortLabel: 'Esterni', accentColor: '#f97316' },
  { index: 11, id: 'tracktrick', label: 'Track & Trick', shortLabel: 'Track&Trick', accentColor: '#fbbf24' },
  { index: 12, id: 'actionflow', label: 'ActionFlow Hub', shortLabel: 'ActionFlow Hub', accentColor: '#84cc16' },
  { index: 13, id: 'geopolitico', label: 'Geopolitico', shortLabel: 'Geopolitico', accentColor: '#38bdf8' },
  { index: 14, id: 'mappa_3d', label: 'Mappa 3D', shortLabel: 'Mappa 3D', accentColor: '#f59e0b' },
  { index: 15, id: 'meteo', label: 'Meteo Live', shortLabel: 'Meteo Live', accentColor: '#0ea5e9' },
  { index: 16, id: 'progressione', label: 'Progressione', shortLabel: 'Progressione', accentColor: '#22d3ee' },
] as const;

// Disposizione dal basso (0) verso l'alto (3)
export const VERTICAL_GLOBE_LEVELS: readonly VerticalLevelDef[] = [
  { level: 0, id: 'HOME', label: 'HOME · Globo 3D', shortLabel: 'Globo 3D', accentColor: '#00ff66' },
  { level: 1, id: 'GEOPOLITICO', label: 'Geopolitico', shortLabel: 'Geopolitico', accentColor: '#38bdf8' },
  { level: 2, id: 'MAPPA', label: 'Mappa 3D', shortLabel: 'Mappa 3D', accentColor: '#f59e0b' },
  { level: 3, id: 'METEO', label: 'Meteo Live', shortLabel: 'Meteo', accentColor: '#0ea5e9' },
] as const;

export interface InvertedTPosition {
  horizontalIndex: number;
  verticalLevel: VerticalGlobeLevel;
}

export interface InvertedTRouteTarget {
  horizontalIndex: number;
  verticalLevel?: VerticalGlobeLevel;
  subTab?: string;
}

export function clampHorizontalIndex(index: number): number {
  if (!Number.isFinite(index)) return HOME_HORIZONTAL_INDEX;
  return Math.max(0, Math.min(HORIZONTAL_PAGES.length - 1, Math.round(index)));
}

export function wrapHorizontalIndex(index: number): number {
  if (!Number.isFinite(index)) return HOME_HORIZONTAL_INDEX;
  const total = HORIZONTAL_PAGES.length;
  return ((Math.round(index) % total) + total) % total;
}

export function clampVerticalLevel(level: number): VerticalGlobeLevel {
  if (!Number.isFinite(level)) return 0;
  const clamped = Math.max(0, Math.min(3, Math.round(level)));
  return clamped as VerticalGlobeLevel;
}

export function wrapVerticalLevel(level: number): VerticalGlobeLevel {
  if (!Number.isFinite(level)) return 0;
  const total = VERTICAL_GLOBE_LEVELS.length;
  return (((Math.round(level) % total) + total) % total) as VerticalGlobeLevel;
}

export function getHorizontalPage(index: number): HorizontalPageDef {
  return HORIZONTAL_PAGES[wrapHorizontalIndex(index)] || HORIZONTAL_PAGES[HOME_HORIZONTAL_INDEX];
}

export function getVerticalLevelDef(level: VerticalGlobeLevel): VerticalLevelDef {
  return VERTICAL_GLOBE_LEVELS[wrapVerticalLevel(level)] || VERTICAL_GLOBE_LEVELS[0];
}


// Instradamento per pagina: ogni funzione vive nella sua pagina orizzontale.
export function resolvePageRoute(rawKey: string | null | undefined): InvertedTRouteTarget {
  const key = String(rawKey || '').trim().toUpperCase();
  switch (key) {
    case 'SOCCORSO':
    case 'EMERGENCY':
      return { horizontalIndex: 0 };

    case 'PROFILO':
    case 'WALLET':
    case 'PI_HUB':
    case 'PI_ADS':
      return {
        horizontalIndex: 1,
        subTab: key === 'PI_ADS' ? 'PI_ADS' : key === 'WALLET' ? 'WALLET' : key === 'PI_HUB' ? 'PI_HUB' : 'PROFILO',
      };

    case 'PUBBLICITA':
    case 'CREATOR_ADS':
    case 'CREATIVE_STUDIO':
      return { horizontalIndex: 2, subTab: key === 'CREATIVE_STUDIO' ? 'STUDIO' : 'SPONSOR' };

    case 'AD_GRAFICA':
    case 'GRAFICA':
      return { horizontalIndex: 2, subTab: 'GRAFICA' };

    case 'AD_VIDEO':
    case 'VIDEO_SPOT':
      return { horizontalIndex: 2, subTab: 'VIDEO' };

    case 'AD_AUDIO':
    case 'AUDIO_SPOT':
      return { horizontalIndex: 2, subTab: 'AUDIO' };

    case 'AD_CAMPAGNE':
    case 'CAMPAGNE':
      return { horizontalIndex: 2, subTab: 'CAMPAGNE' };

    case 'AD_STUDIO':
    case 'STUDIO_COMPLETO':
      return { horizontalIndex: 2, subTab: 'STUDIO_COMPLETO' };

    case 'VETRINA_PIN':
    case 'PUBLISH_STORE':
    case 'BUSINESS_ADS':
      return { horizontalIndex: 3 };

    case 'DEFIANCE':
    case 'DEFIANCE_PULSE':
    case 'VIDEO_CREATOR':
      return { horizontalIndex: 4, subTab: key === 'VIDEO_CREATOR' ? 'VIDEO_CREATOR' : 'HUB' };

    case 'CHAT':
    case 'VIDEO_CHAT':
      return { horizontalIndex: 5, subTab: key === 'VIDEO_CHAT' ? 'VIDEO' : 'CHAT' };

    case 'HOME':
    case 'GLOBO':
      return { horizontalIndex: HOME_HORIZONTAL_INDEX, verticalLevel: 0 };

    case 'GEO':
    case 'GEOPOLITICO':
      return { horizontalIndex: GEOPOLITICO_HORIZONTAL_INDEX };

    case 'MAP':
    case 'MAPPA':
    case 'URBANO':
    case 'URBANO_3D':
      return { horizontalIndex: MAPPA_HORIZONTAL_INDEX };

    case 'METEO':
    case 'WEATHER':
      return { horizontalIndex: METEO_HORIZONTAL_INDEX };

    case 'MARKETPLACE':
    case 'SUPERMARKET':
    case 'LAVORO':
    case 'BARATTO':
      return {
        horizontalIndex: 7,
        subTab: key === 'LAVORO' ? 'LAVORO' : key === 'BARATTO' ? 'BARATTO' : 'CATALOGO',
      };

    case 'KM0':
    case 'KMZERO':
      return { horizontalIndex: 8 };

    case 'PRODOTTI':
    case 'PRODOTTI_MONDO':
    case 'WORLD_PRODUCTS':
      return { horizontalIndex: 9 };

    case 'ESTERNI':
    case 'EXTERNAL':
    case 'MARKET_ESTERNI':
      return { horizontalIndex: 10 };

    case 'TRACKTRICK':
    case 'TRACK_TRICK':
      return { horizontalIndex: 11 };

    case 'ACTIONFLOW':
      return { horizontalIndex: 12 };

    default:
      return { horizontalIndex: HOME_HORIZONTAL_INDEX, verticalLevel: 0 };
  }
}

export interface SafeCoords {
  lat: number;
  lng: number;
}

export function isSafeCoordinates(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    isValidCoord(lat, lng)
  );
}

export function extractSafeCoords(source: any): SafeCoords | null {
  if (!source || typeof source !== 'object') return null;
  const lat = typeof source.lat === 'number' ? source.lat : Number(source.lat);
  const lng = typeof source.lng === 'number' ? source.lng : Number(source.lng);
  if (isSafeCoordinates(lat, lng)) {
    return { lat, lng };
  }
  return null;
}

export function resolveSafeGeoContext({
  targetCoords,
  selectedCountry,
  identifiedZone,
}: {
  targetCoords?: any;
  selectedCountry?: any;
  identifiedZone?: any;
}): {
  coords: SafeCoords | null;
  label: string;
  countryCode: string;
  timezone: string;
} {
  const safeTarget = extractSafeCoords(targetCoords);
  const safeCountry = extractSafeCoords(selectedCountry);
  const safeZone = extractSafeCoords(identifiedZone);

  const coords = safeTarget || safeCountry || safeZone || null;
  const activeMeta = selectedCountry || identifiedZone || null;

  return {
    coords,
    label:
      activeMeta?.capital ||
      activeMeta?.name ||
      activeMeta?.countryName ||
      'Territorio non selezionato',
    countryCode:
      (activeMeta?.code || activeMeta?.countryCode || activeMeta?.id || 'GLOBAL')
        .toString()
        .toUpperCase(),
    timezone: activeMeta?.timezone || 'UTC',
  };
}

export const SWIPE_THRESHOLD_PX = 48;

export type SwipeAxisDirection = 'LEFT' | 'RIGHT' | 'UP' | 'DOWN' | null;

export function classifySwipeDirection(
  dx: number,
  dy: number,
  thresholdPx = SWIPE_THRESHOLD_PX
): SwipeAxisDirection {
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (absX < thresholdPx && absY < thresholdPx) return null;

  if (absX >= absY * 1.25 && absX >= thresholdPx) {
    // dx < 0 = dito verso sinistra => pagina successiva (destra)
    return dx < 0 ? 'LEFT' : 'RIGHT';
  }
  if (absY >= absX * 1.25 && absY >= thresholdPx) {
    // dy < 0 = dito verso l'alto => sale livello verticale (0 -> 1 -> 2 -> 3)
    return dy < 0 ? 'UP' : 'DOWN';
  }
  return null;
}
