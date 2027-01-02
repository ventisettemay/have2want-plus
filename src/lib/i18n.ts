// Interfaccia multilingue: una sola sorgente per ogni testo condiviso.
// La lingua parte dall'italiano e si ricorda sul dispositivo. I nomi dei marchi
// HAVE2WANT (HOME, DefiancePulse, Track & Trick, ActionFlow Hub) non si traducono.

import { useSyncExternalStore } from 'react';
import { HORIZONTAL_PAGES, VERTICAL_GLOBE_LEVELS, type HorizontalPageId } from './invertedTNavigation';

export type Language = 'it' | 'en';

export const LANGUAGES: ReadonlyArray<{ code: Language; label: string; flag: string }> = [
  { code: 'it', label: 'Italiano', flag: '🇮🇹' },
  { code: 'en', label: 'English', flag: '🇬🇧' },
];

export const DEFAULT_LANGUAGE: Language = 'it';
const STORAGE_KEY = 'h2w-language';

type Dict = Record<string, string>;

const IT: Dict = {
  'lang.label': 'Lingua',
  'header.pickCountry': 'SCEGLI STATO',
  'header.pickCountryTitle': 'Scegli Stato / Territorio',
  'header.publish': 'Pubblica',
  'header.publishTitle': 'Pubblica un nuovo annuncio (Privato · Commerciante · Creator)',
  'page.soccorso': 'Soccorso',
  'page.soccorso.short': 'Soccorso',
  'page.profilo': 'Profilo & Wallet',
  'page.profilo.short': 'Profilo',
  'page.pubblicita': 'Pubblicità',
  'page.pubblicita.short': 'Pubblicità',
  'page.vetrina_pin': 'Vetrina PIN',
  'page.vetrina_pin.short': 'Vetrina PIN',
  'page.defiance': 'DefiancePulse',
  'page.defiance.short': 'DefiancePulse',
  'page.chat': 'Chat & Videochat',
  'page.chat.short': 'Chat',
  'page.home': 'HOME',
  'page.home.short': 'HOME',
  'page.marketplace': 'Marketplace',
  'page.marketplace.short': 'Marketplace',
  'page.km0': 'Km0',
  'page.km0.short': 'Km0',
  'page.prodotti_mondo': 'Prodotti del Mondo',
  'page.prodotti_mondo.short': 'Prodotti',
  'page.market_esterni': 'Market Esterni',
  'page.market_esterni.short': 'Esterni',
  'page.tracktrick': 'Track & Trick',
  'page.tracktrick.short': 'Track&Trick',
  'page.actionflow': 'ActionFlow Hub',
  'page.actionflow.short': 'ActionFlow Hub',
  'page.geopolitico': 'Geopolitico',
  'page.geopolitico.short': 'Geopolitico',
  'page.mappa_3d': 'Mappa 3D',
  'page.mappa_3d.short': 'Mappa 3D',
  'page.meteo': 'Meteo Live',
  'page.meteo.short': 'Meteo',
  'level.home': 'HOME · Globo 3D',
  'level.home.short': 'Globo 3D',
  'level.geopolitico': 'Geopolitico',
  'level.geopolitico.short': 'Geopolitico',
  'level.mappa': 'Mappa 3D',
  'level.mappa.short': 'Mappa 3D',
  'level.meteo': 'Meteo Live',
  'level.meteo.short': 'Meteo',
  'aria.openPage': 'Apri {name}',
  'dock.country': 'Stato',
  'dock.publish': 'Pubblica',
  'dock.search': 'Cerca',
  'dock.home': 'HOME',
  'soccorso.title': 'Soccorso',
  'soccorso.sectionItaly': 'Corpi e servizi di soccorso · Italia',
  'soccorso.sectionCountry': 'Servizi di emergenza · {name}',
  'soccorso.sectionInternational': 'Standard internazionale · 112',
  'soccorso.officialPortal': 'Portale Istituzionale di Emergenza Ufficiale',
  'soccorso.publicList': 'Elenco pubblico dei numeri di emergenza',
  'soccorso.call': 'Chiama',
  'soccorso.countryLabel': 'Nazione',
  'soccorso.ariaItaly': 'Corpi e servizi di soccorso',
  'soccorso.ariaCountry': 'Servizi di emergenza dello Stato scelto',
};

const EN: Dict = {
  'lang.label': 'Language',
  'header.pickCountry': 'PICK COUNTRY',
  'header.pickCountryTitle': 'Choose country / territory',
  'header.publish': 'Publish',
  'header.publishTitle': 'Publish a new listing (Private · Merchant · Creator)',
  'page.soccorso': 'Emergency',
  'page.soccorso.short': 'Emergency',
  'page.profilo': 'Profile & Wallet',
  'page.profilo.short': 'Profile',
  'page.pubblicita': 'Advertising',
  'page.pubblicita.short': 'Ads',
  'page.vetrina_pin': 'PIN Showcase',
  'page.vetrina_pin.short': 'PIN Showcase',
  'page.defiance': 'DefiancePulse',
  'page.defiance.short': 'DefiancePulse',
  'page.chat': 'Chat & Videochat',
  'page.chat.short': 'Chat',
  'page.home': 'HOME',
  'page.home.short': 'HOME',
  'page.marketplace': 'Marketplace',
  'page.marketplace.short': 'Marketplace',
  'page.km0': 'Km0',
  'page.km0.short': 'Km0',
  'page.prodotti_mondo': 'World Products',
  'page.prodotti_mondo.short': 'Products',
  'page.market_esterni': 'External Markets',
  'page.market_esterni.short': 'External',
  'page.tracktrick': 'Track & Trick',
  'page.tracktrick.short': 'Track&Trick',
  'page.actionflow': 'ActionFlow Hub',
  'page.actionflow.short': 'ActionFlow Hub',
  'page.geopolitico': 'Geopolitics',
  'page.geopolitico.short': 'Geopolitics',
  'page.mappa_3d': '3D Map',
  'page.mappa_3d.short': '3D Map',
  'page.meteo': 'Live Weather',
  'page.meteo.short': 'Weather',
  'level.home': 'HOME · 3D Globe',
  'level.home.short': '3D Globe',
  'level.geopolitico': 'Geopolitics',
  'level.geopolitico.short': 'Geopolitics',
  'level.mappa': '3D Map',
  'level.mappa.short': '3D Map',
  'level.meteo': 'Live Weather',
  'level.meteo.short': 'Weather',
  'aria.openPage': 'Open {name}',
  'dock.country': 'Country',
  'dock.publish': 'Publish',
  'dock.search': 'Search',
  'dock.home': 'HOME',
  'soccorso.title': 'Emergency',
  'soccorso.sectionItaly': 'Emergency services · Italy',
  'soccorso.sectionCountry': 'Emergency services · {name}',
  'soccorso.sectionInternational': 'International standard · 112',
  'soccorso.officialPortal': 'Official emergency portal',
  'soccorso.publicList': 'Public list of emergency numbers',
  'soccorso.call': 'Call',
  'soccorso.countryLabel': 'Country',
  'soccorso.ariaItaly': 'Emergency services',
  'soccorso.ariaCountry': 'Emergency services of the selected country',
};

export const TRANSLATIONS: Record<Language, Dict> = { it: IT, en: EN };

function isLanguage(value: unknown): value is Language {
  return value === 'it' || value === 'en';
}

/** Lingua del dispositivo, dalla più preferita alla meno. Sconosciuta: italiano. */
export function detectLanguage(candidates: readonly string[] = []): Language {
  for (const candidate of candidates) {
    const base = String(candidate || '').trim().toLowerCase().split('-')[0];
    if (isLanguage(base)) return base;
  }
  return DEFAULT_LANGUAGE;
}

let current: Language = (() => {
  try {
    const stored = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (isLanguage(stored)) return stored;
  } catch {
    // localStorage non disponibile: si resta sulla lingua predefinita
  }
  // Prima visita: si segue la lingua del dispositivo, così chi non legge l'italiano
  // trova subito un'interfaccia comprensibile.
  try {
    if (typeof navigator !== 'undefined') return detectLanguage(navigator.languages || [navigator.language]);
  } catch {
    // nessun navigator: si resta sull'italiano
  }
  return DEFAULT_LANGUAGE;
})();

const listeners = new Set<() => void>();

export function getLanguage(): Language {
  return current;
}

export function setLanguage(language: Language): void {
  if (!isLanguage(language) || language === current) return;
  current = language;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, language);
    if (typeof document !== 'undefined') document.documentElement.lang = language;
  } catch {
    // nessuna persistenza disponibile: la scelta vale per questa sessione
  }
  listeners.forEach((listener) => listener());
}

export function subscribeLanguage(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Testo tradotto; se manca, la versione italiana; se manca anche quella, la chiave. */
export function t(key: string, language: Language = current): string {
  return TRANSLATIONS[language]?.[key] ?? IT[key] ?? key;
}

/** Testo con segnaposto: format('Servizi · {name}', { name: 'Italia' }). */
export function format(text: string, vars: Record<string, string | number>): string {
  return Object.entries(vars).reduce(
    (acc, [key, value]) => acc.replaceAll(`{${key}}`, String(value)),
    text
  );
}

export function useLanguage(): Language {
  return useSyncExternalStore(subscribeLanguage, getLanguage, getLanguage);
}

/** Nome della pagina nella lingua attiva, con l'italiano canonico come riserva. */
export function pageLabel(page: HorizontalPageId, language: Language = current, short = false): string {
  const suffix = short ? '.short' : '';
  const key = `page.${page}${suffix}`;
  const translated = TRANSLATIONS[language]?.[key];
  if (translated) return translated;
  const def = HORIZONTAL_PAGES.find((item) => item.id === page);
  return (short ? def?.shortLabel : def?.label) || page;
}

export function levelLabel(level: number, language: Language = current, short = false): string {
  const def = VERTICAL_GLOBE_LEVELS.find((item) => item.level === level);
  if (!def) return String(level);
  const key = `level.${def.id.toLowerCase()}${short ? '.short' : ''}`;
  return TRANSLATIONS[language]?.[key] ?? (short ? def.shortLabel : def.label);
}

/** Chiavi presenti in una lingua e assenti nell'altra: serve a non lasciare buchi. */
export function missingKeys(): string[] {
  const all = new Set([...Object.keys(IT), ...Object.keys(EN)]);
  return [...all].filter((key) => !IT[key] || !EN[key]).sort();
}
