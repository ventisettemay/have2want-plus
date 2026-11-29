// Modulo Gateway Collegamenti Esterni & Servizi Reali nel Mondo
// ZERO archiviazione di dati pesanti terzi: solo routing verso fonti ufficiali dirette
// Gratuito, leggero, senza API a pagamento.

import { isValidCoord } from './worldAtlas';

export const ExternalPlaceService = {};
export interface ExternalPlaceService {
  id: string;
  name: string;
  category: 'supermarket_flyer' | 'nightlife' | 'event_fair' | 'locker' | 'pro_ethical';
  categoryLabel: string;
  badge?: string;
  lat: number;
  lng: number;
  address: string;
  city: string;
  countryCode: string;

  // Collegamento esterno UFFICIALE diretto
  externalLink: string;
  externalLinkText: string;

  // Link Navigatore nativo smartphone (Costo Zero, apre Google Maps o Apple Maps)
  navigationUrl: string;

  description: string;
  promoOrSpecial?: string;
  promo?: string;
  hours?: string;
}

// Generatore link Google Maps gratuito per navigatore turn-by-turn nativo
export function getDirectTurnByTurnUrl(lat: number, lng: number, placeName = '') {
  if (!isValidCoord(lat, lng)) {
    return placeName
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(placeName)}`
      : 'https://www.google.com/maps';
  }
  const query = placeName ? encodeURIComponent(`${placeName} @${lat},${lng}`) : `${lat},${lng}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&query=${query}`;
}

// Numeri Utili Internazionali (Chiamata Diretta tel: senza database interno)
export interface CountryEmergencyNumbers {
  countryCode: string;
  countryName: string;
  flag: string;
  universalEmergency: string;
  medicalEmergency: string;
  police: string;
  firefighters: string;
  crisisOrWomenHelpline: string;
  officialEmergencyPortal: string;
}

export const WORLD_EMERGENCY_SERVICES: Record<string, CountryEmergencyNumbers> = {
  IT: {
    countryCode: 'IT', countryName: 'Italia', flag: '🇮🇹',
    universalEmergency: '112', medicalEmergency: '118', police: '113', firefighters: '115',
    crisisOrWomenHelpline: '1522', officialEmergencyPortal: 'https://www.carabinieri.it/in-vostro-aiuto/emergenze',
  },
  US: {
    countryCode: 'US', countryName: 'Stati Uniti (USA)', flag: '🇺🇸',
    universalEmergency: '911', medicalEmergency: '911', police: '911', firefighters: '911',
    crisisOrWomenHelpline: '988', officialEmergencyPortal: 'https://www.ready.gov',
  },
  CA: {
    countryCode: 'CA', countryName: 'Canada', flag: '🇨🇦',
    universalEmergency: '911', medicalEmergency: '911', police: '911', firefighters: '911',
    crisisOrWomenHelpline: '988', officialEmergencyPortal: 'https://www.getprepared.gc.ca',
  },
  GB: {
    countryCode: 'GB', countryName: 'Regno Unito (UK)', flag: '🇬🇧',
    universalEmergency: '999', medicalEmergency: '111', police: '101', firefighters: '999',
    crisisOrWomenHelpline: '0808 2000 247', officialEmergencyPortal: 'https://www.gov.uk/browse/justice/emergencies',
  },
  FR: {
    countryCode: 'FR', countryName: 'Francia', flag: '🇫🇷',
    universalEmergency: '112', medicalEmergency: '15', police: '17', firefighters: '18',
    crisisOrWomenHelpline: '3919', officialEmergencyPortal: 'https://www.service-public.fr/particuliers/vosdroits/F3152',
  },
  DE: {
    countryCode: 'DE', countryName: 'Germania', flag: '🇩🇪',
    universalEmergency: '112', medicalEmergency: '116117', police: '110', firefighters: '112',
    crisisOrWomenHelpline: '08000 116 016', officialEmergencyPortal: 'https://www.bbk.bund.de',
  },
  ES: {
    countryCode: 'ES', countryName: 'Spagna', flag: '🇪🇸',
    universalEmergency: '112', medicalEmergency: '061', police: '091', firefighters: '080',
    crisisOrWomenHelpline: '016', officialEmergencyPortal: 'https://www.proteccioncivil.es',
  },
  PT: {
    countryCode: 'PT', countryName: 'Portogallo', flag: '🇵🇹',
    universalEmergency: '112', medicalEmergency: '112', police: '112', firefighters: '112',
    crisisOrWomenHelpline: '800 202 148', officialEmergencyPortal: 'https://www.prociv.pt',
  },
  CH: {
    countryCode: 'CH', countryName: 'Svizzera', flag: '🇨🇭',
    universalEmergency: '112', medicalEmergency: '144', police: '117', firefighters: '118',
    crisisOrWomenHelpline: '143', officialEmergencyPortal: 'https://www.ch.ch/it/sicurezza-e-giustizia/numeri-di-emergenza',
  },
  NL: {
    countryCode: 'NL', countryName: 'Paesi Bassi', flag: '🇳🇱',
    universalEmergency: '112', medicalEmergency: '112', police: '0900-8844', firefighters: '112',
    crisisOrWomenHelpline: '0800-0113', officialEmergencyPortal: 'https://www.politie.nl',
  },
  BE: {
    countryCode: 'BE', countryName: 'Belgio', flag: '🇧🇪',
    universalEmergency: '112', medicalEmergency: '112', police: '101', firefighters: '112',
    crisisOrWomenHelpline: '1712', officialEmergencyPortal: 'https://www.sos112.be',
  },
  AT: {
    countryCode: 'AT', countryName: 'Austria', flag: '🇦🇹',
    universalEmergency: '112', medicalEmergency: '144', police: '133', firefighters: '122',
    crisisOrWomenHelpline: '0800 222 555', officialEmergencyPortal: 'https://www.oesterreich.gv.at',
  },
  GR: {
    countryCode: 'GR', countryName: 'Grecia', flag: '🇬🇷',
    universalEmergency: '112', medicalEmergency: '166', police: '100', firefighters: '199',
    crisisOrWomenHelpline: '15900', officialEmergencyPortal: 'https://civilprotection.gov.gr',
  },
  SE: {
    countryCode: 'SE', countryName: 'Svezia', flag: '🇸🇪',
    universalEmergency: '112', medicalEmergency: '1177', police: '11414', firefighters: '112',
    crisisOrWomenHelpline: '020-50 50 50', officialEmergencyPortal: 'https://www.sosalarm.se',
  },
  NO: {
    countryCode: 'NO', countryName: 'Norvegia', flag: '🇳🇴',
    universalEmergency: '112', medicalEmergency: '113', police: '112', firefighters: '110',
    crisisOrWomenHelpline: '116 123', officialEmergencyPortal: 'https://www.dsb.no',
  },
  PL: {
    countryCode: 'PL', countryName: 'Polonia', flag: '🇵🇱',
    universalEmergency: '112', medicalEmergency: '999', police: '997', firefighters: '998',
    crisisOrWomenHelpline: '800 120 002', officialEmergencyPortal: 'https://www.gov.pl/web/numer-alarmowy-112',
  },
  JP: {
    countryCode: 'JP', countryName: 'Giappone', flag: '🇯🇵',
    universalEmergency: '110', medicalEmergency: '119', police: '110', firefighters: '119',
    crisisOrWomenHelpline: '#8891', officialEmergencyPortal: 'https://www.fdma.go.jp',
  },
  KR: {
    countryCode: 'KR', countryName: 'Corea del Sud', flag: '🇰🇷',
    universalEmergency: '112', medicalEmergency: '119', police: '112', firefighters: '119',
    crisisOrWomenHelpline: '1366', officialEmergencyPortal: 'https://www.mois.go.kr',
  },
  CN: {
    countryCode: 'CN', countryName: 'Cina', flag: '🇨🇳',
    universalEmergency: '110', medicalEmergency: '120', police: '110', firefighters: '119',
    crisisOrWomenHelpline: '12338', officialEmergencyPortal: 'https://www.mem.gov.cn',
  },
  IN: {
    countryCode: 'IN', countryName: 'India', flag: '🇮🇳',
    universalEmergency: '112', medicalEmergency: '108', police: '100', firefighters: '101',
    crisisOrWomenHelpline: '181', officialEmergencyPortal: 'https://www.ndma.gov.in',
  },
  SG: {
    countryCode: 'SG', countryName: 'Singapore', flag: '🇸🇬',
    universalEmergency: '999', medicalEmergency: '995', police: '999', firefighters: '995',
    crisisOrWomenHelpline: '1800-777-0000', officialEmergencyPortal: 'https://www.scdf.gov.sg',
  },
  AE: {
    countryCode: 'AE', countryName: 'Emirati Arabi Uniti', flag: '🇦🇪',
    universalEmergency: '999', medicalEmergency: '998', police: '999', firefighters: '997',
    crisisOrWomenHelpline: '800111', officialEmergencyPortal: 'https://u.ae/en/information-and-services/justice-safety-and-the-law/handling-emergencies',
  },
  SA: {
    countryCode: 'SA', countryName: 'Arabia Saudita', flag: '🇸🇦',
    universalEmergency: '911', medicalEmergency: '997', police: '999', firefighters: '998',
    crisisOrWomenHelpline: '1919', officialEmergencyPortal: 'https://www.998.gov.sa',
  },
  TR: {
    countryCode: 'TR', countryName: 'Turchia', flag: '🇹🇷',
    universalEmergency: '112', medicalEmergency: '112', police: '155', firefighters: '110',
    crisisOrWomenHelpline: '183', officialEmergencyPortal: 'https://www.afad.gov.tr',
  },
  EG: {
    countryCode: 'EG', countryName: 'Egitto', flag: '🇪🇬',
    universalEmergency: '122', medicalEmergency: '123', police: '122', firefighters: '180',
    crisisOrWomenHelpline: '15115', officialEmergencyPortal: 'https://www.egypt.gov.eg',
  },
  MA: {
    countryCode: 'MA', countryName: 'Marocco', flag: '🇲🇦',
    universalEmergency: '19', medicalEmergency: '15', police: '19', firefighters: '15',
    crisisOrWomenHelpline: '8350', officialEmergencyPortal: 'https://www.maroc.ma',
  },
  NG: {
    countryCode: 'NG', countryName: 'Nigeria', flag: '🇳🇬',
    universalEmergency: '112', medicalEmergency: '112', police: '112', firefighters: '112',
    crisisOrWomenHelpline: '112', officialEmergencyPortal: 'https://nema.gov.ng',
  },
  KE: {
    countryCode: 'KE', countryName: 'Kenya', flag: '🇰🇪',
    universalEmergency: '999', medicalEmergency: '999', police: '112', firefighters: '999',
    crisisOrWomenHelpline: '1195', officialEmergencyPortal: 'https://www.nationalpolice.go.ke',
  },
  ZA: {
    countryCode: 'ZA', countryName: 'Sudafrica', flag: '🇿🇦',
    universalEmergency: '112', medicalEmergency: '10177', police: '10111', firefighters: '10177',
    crisisOrWomenHelpline: '0800 428 428', officialEmergencyPortal: 'https://www.gov.za',
  },
  CG: {
    countryCode: 'CG', countryName: 'Repubblica del Congo', flag: '🇨🇬',
    universalEmergency: '117', medicalEmergency: '118', police: '117', firefighters: '118',
    crisisOrWomenHelpline: '117', officialEmergencyPortal: 'https://gouvernement.cg',
  },
  CD: {
    countryCode: 'CD', countryName: 'RD Congo', flag: '🇨🇩',
    universalEmergency: '112', medicalEmergency: '118', police: '112', firefighters: '118',
    crisisOrWomenHelpline: '112', officialEmergencyPortal: 'https://www.presidence.cd',
  },
  BR: {
    countryCode: 'BR', countryName: 'Brasile', flag: '🇧🇷',
    universalEmergency: '190', medicalEmergency: '192', police: '190', firefighters: '193',
    crisisOrWomenHelpline: '180', officialEmergencyPortal: 'https://www.gov.br',
  },
  AR: {
    countryCode: 'AR', countryName: 'Argentina', flag: '🇦🇷',
    universalEmergency: '911', medicalEmergency: '107', police: '101', firefighters: '100',
    crisisOrWomenHelpline: '144', officialEmergencyPortal: 'https://www.argentina.gob.ar/seguridad',
  },
  MX: {
    countryCode: 'MX', countryName: 'Messico', flag: '🇲🇽',
    universalEmergency: '911', medicalEmergency: '911', police: '911', firefighters: '911',
    crisisOrWomenHelpline: '800 911 2000', officialEmergencyPortal: 'https://www.gob.mx/911',
  },
  AU: {
    countryCode: 'AU', countryName: 'Australia', flag: '🇦🇺',
    universalEmergency: '000', medicalEmergency: '000', police: '000', firefighters: '000',
    crisisOrWomenHelpline: '1800 737 732', officialEmergencyPortal: 'https://www.triplezero.gov.au',
  },
  NZ: {
    countryCode: 'NZ', countryName: 'Nuova Zelanda', flag: '🇳🇿',
    universalEmergency: '111', medicalEmergency: '111', police: '111', firefighters: '111',
    crisisOrWomenHelpline: '0800 456 450', officialEmergencyPortal: 'https://www.police.govt.nz',
  },
  DEFAULT: {
    countryCode: 'GLOBAL', countryName: 'Internazionale (Standard GSM 112)', flag: '🌐',
    universalEmergency: '112', medicalEmergency: '112', police: '112', firefighters: '112',
    crisisOrWomenHelpline: '112', officialEmergencyPortal: 'https://www.eena.org',
  },
};

export function getEmergencyServicesForCountry(countryCode?: string): CountryEmergencyNumbers {
  const code = String(countryCode || '').trim().toUpperCase();
  if (code && WORLD_EMERGENCY_SERVICES[code]) {
    return WORLD_EMERGENCY_SERVICES[code];
  }
  return WORLD_EMERGENCY_SERVICES.DEFAULT;
}

// Esempi di Punti del Mondo Reale per dimostrare i collegamenti esterni senza salvare dati pesanti
export const SAMPLE_REAL_WORLD_GATEWAY_PLACES: ExternalPlaceService[] = [
  {
    id: 'totem-super-1',
    name: 'Supermercato IperConad & Volantino Settimanale',
    category: 'supermarket_flyer',
    categoryLabel: 'Totem Volantino Offerte',
    badge: 'Totem Digitale',
    lat: 41.8905,
    lng: 12.4930,
    address: 'Via dei Fori Imperiali, Roma',
    city: 'Roma',
    countryCode: 'IT',
    externalLink: 'https://www.conad.it/volantini',
    externalLinkText: 'Sfoglia Volantino Ufficiale Online',
    navigationUrl: getDirectTurnByTurnUrl(41.8905, 12.4930, 'IperConad Roma'),
    description: 'Offerte settimanali, sconti freschi e promozioni di prossimità visualizzabili con 1 tap.',
    promo: 'Sconti fino al 40% su prodotti locali e cassa veloce.',
    hours: 'Lun-Dom: 08:00 - 21:00',
  },
  {
    id: 'totem-super-2',
    name: 'Esselunga Point & Offerte Smart',
    category: 'supermarket_flyer',
    categoryLabel: 'Totem Volantino Offerte',
    badge: 'Totem Digitale',
    lat: 45.4650,
    lng: 9.1910,
    address: 'Corso Vittorio Emanuele II, Milano',
    city: 'Milano',
    countryCode: 'IT',
    externalLink: 'https://www.esselunga.it/promozioni/volantini',
    externalLinkText: 'Apri Volantino Esselunga Diretto',
    navigationUrl: getDirectTurnByTurnUrl(45.4650, 9.1910, 'Esselunga Milano'),
    description: 'Promozioni di corsia, freschissimi e punti fedeltà visualizzabili dal link ufficiale.',
    promo: 'Fidaty Pi: Speciale Bio e Filiera Corta.',
    hours: 'Lun-Sab: 07:30 - 21:00',
  },
  {
    id: 'nightlife-1',
    name: 'Alcatraz Live Club & Disco',
    category: 'nightlife',
    categoryLabel: 'Discoteca & Musica Live',
    badge: 'Locale Aperto Stasera',
    lat: 45.4950,
    lng: 9.1830,
    address: 'Via Valtellina 25, Milano',
    city: 'Milano',
    countryCode: 'IT',
    externalLink: 'https://alcatrazmilano.it',
    externalLinkText: 'Programma Serata Ufficiale & Biglietti',
    navigationUrl: getDirectTurnByTurnUrl(45.4950, 9.1830, 'Alcatraz Milano'),
    description: 'Grande club con 3 piste musicali, concerti internazionali e serate DJ set.',
    promo: 'Ingresso convenzionato in lista e promozioni drink.',
    hours: 'Ven-Sab: 23:00 - 05:00',
  },
  {
    id: 'nightlife-2',
    name: 'Spazio 900 Roma Disco',
    category: 'nightlife',
    categoryLabel: 'Clubbing & Elettronica',
    badge: 'Vita Notturna',
    lat: 41.8350,
    lng: 12.4680,
    address: 'Piazza Guglielmo Marconi 26, Roma (EUR)',
    city: 'Roma',
    countryCode: 'IT',
    externalLink: 'https://www.spazio900roma.it',
    externalLinkText: 'Vedi Eventi Ufficiali Spazio 900',
    navigationUrl: getDirectTurnByTurnUrl(41.8350, 12.4680, 'Spazio 900 Roma'),
    description: "Eventi musicali d'avanguardia, scenografie luminose e serate esclusive.",
    promo: 'Drink inclusi per gruppi e tavoli dedicati.',
    hours: 'Giov-Sab: 23:30 - 04:30',
  },
  {
    id: 'fair-1',
    name: "Fiera dell'Artigianato e Mercato Rionale",
    category: 'event_fair',
    categoryLabel: 'Fiera di Paese & Tradizione',
    badge: 'Evento in Corso',
    lat: 41.8920,
    lng: 12.4850,
    address: 'Piazza Navona / Campo de Fiori, Roma',
    city: 'Roma',
    countryCode: 'IT',
    externalLink: 'https://www.comune.roma.it/web/it/eventi.page',
    externalLinkText: 'Programma Istituzionale Comune',
    navigationUrl: getDirectTurnByTurnUrl(41.8920, 12.4850, 'Piazza Navona Roma'),
    description: "Bancarelle d'antiquariato, sapori tipici del territorio, musica popolare e artigianato dal vivo.",
    promo: 'Ingresso libero e degustazioni guidate.',
    hours: 'Sabato e Domenica: 09:00 - 20:00',
  },
  {
    id: 'locker-1',
    name: 'Amazon Locker "Cassiopea" 24/7',
    category: 'locker',
    categoryLabel: 'Punto di Ritiro & Spedizioni',
    badge: 'Locker Automatico 24/7',
    lat: 41.8940,
    lng: 12.4810,
    address: 'Stazione Termini / Centro, Roma',
    city: 'Roma',
    countryCode: 'IT',
    externalLink: 'https://www.amazon.it/ulp',
    externalLinkText: 'Verifica Disponibilità Locker',
    navigationUrl: getDirectTurnByTurnUrl(41.8940, 12.4810, 'Amazon Locker Roma'),
    description: 'Armadietto self-service per ritirare e rendere pacchi con codice a barre.',
    promo: 'Ritiro garantito in 3 giorni senza code.',
    hours: 'Aperto 24 ore su 24',
  },
  {
    id: 'locker-2',
    name: 'InPost Locker & Fermopoint',
    category: 'locker',
    categoryLabel: 'Punto di Ritiro & Spedizioni',
    badge: 'InPost 24/7',
    lat: 45.4660,
    lng: 9.1880,
    address: 'Via San Babila 4, Milano',
    city: 'Milano',
    countryCode: 'IT',
    externalLink: 'https://inpost.it/trova-il-tuo-locker',
    externalLinkText: 'Cerca Codice Ritiro InPost',
    navigationUrl: getDirectTurnByTurnUrl(45.4660, 9.1880, 'InPost Milano San Babila'),
    description: 'Locker multi-corriere per ritiro pacchi nel quartiere.',
    promo: 'Zero emissioni con ritiro a piedi.',
    hours: '24/7',
  },
  {
    id: 'pro-1',
    name: 'Presidio Sanitario & Primo Ascolto Etico',
    category: 'pro_ethical',
    categoryLabel: 'Professionista Etico della Comunità',
    badge: 'Consulenza Etica Gratuita',
    lat: 41.8910,
    lng: 12.4800,
    address: 'Roma Centro',
    city: 'Roma',
    countryCode: 'IT',
    externalLink: 'https://www.dottori.it',
    externalLinkText: 'Portale Medico & Prenotazioni',
    navigationUrl: getDirectTurnByTurnUrl(41.8910, 12.4800, 'Studio Medico Roma'),
    description: 'Primo orientamento sanitario e supporto territoriale alla comunità.',
    promo: 'Risposta discreta in chat.',
    hours: 'Lun-Ven 18:00 - 20:00',
  },
  {
    id: 'pro-2',
    name: 'Officina & Assistenza Tecnica Etica Milano',
    category: 'pro_ethical',
    categoryLabel: 'Professionista Etico della Comunità',
    badge: 'Soccorso Tecnico Etico',
    lat: 45.4620,
    lng: 9.1850,
    address: 'Via Ripamonti, Milano',
    city: 'Milano',
    countryCode: 'IT',
    externalLink: 'https://www.google.com/maps/search/meccanico+milano',
    externalLinkText: 'Scheda Assistenza locale',
    navigationUrl: getDirectTurnByTurnUrl(45.4620, 9.1850, 'Officina Milano'),
    description: 'Supporto tecnico rapido per emergenze veicolari e manutenzione.',
    promo: 'Diagnosi iniziale di cortesia.',
    hours: 'Lun-Sab: 08:00 - 19:00',
  },
];

// Query helper verso l'Overpass API di OpenStreetMap (gratuita, nessuna API key richiesta)
// Restiede array di elementi OSM con coordinate e tag reali
async function fetchOverpassPlaces(
  lat: number,
  lng: number,
  overpassQuery: string,
  limit = 15
): Promise<Array<{ lat: number; lng: number; name: string; address: string; tags: Record<string, string> }>> {
  if (!isValidCoord(lat, lng)) return [];
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: overpassQuery }),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) return [];
    const json = await res.json();
    const elements = Array.isArray(json.elements) ? json.elements : [];
    return elements
      .filter((el: any) => el.type === 'node' && typeof el.lat === 'number' && typeof el.lon === 'number')
      .slice(0, limit)
      .map((el: any) => ({
        lat: el.lat,
        lng: el.lon,
        name: el.tags?.name || el.tags?.operator || 'Luogo senza nome',
        address: [
          el.tags?.['addr:housenumber'],
          el.tags?.['addr:street'],
          el.tags?.['addr:city'],
        ].filter(Boolean).join(', ') || 'Indirizzo non disponibile',
        tags: el.tags || {},
      }));
  } catch {
    return [];
  }
}

// Costruttore query Overpass per categoria di interesse
function overpassQueryForCategory(
  lat: number,
  lng: number,
  category: ExternalPlaceService['category'],
  radius = 1500
): string {
  const filters: Record<string, string> = {
    supermarket_flyer: 'node["shop"="supermarket"](around:RADIUS,LAT,LNG); node["shop"="convenience"](around:RADIUS,LAT,LNG); node["shop"="greengrocer"](around:RADIUS,LAT,LNG);',
    nightlife: 'node["amenity"="nightclub"](around:RADIUS,LAT,LNG); node["amenity"="bar"](around:RADIUS,LAT,LNG); node["amenity"="pub"](around:RADIUS,LAT,LNG);',
    event_fair: 'node["place"="square"](around:RADIUS,LAT,LNG); node["amenity"="marketplace"](around:RADIUS,LAT,LNG);',
    pro_ethical: 'node["amenity"="pharmacy"](around:RADIUS,LAT,LNG); node["amenity"="hospital"](around:RADIUS,LAT,LNG); node["amenity"="clinic"](around:RADIUS,LAT,LNG);',
    locker: '', // nessun tag OSM standard affidabile per locker -> si mantiene il fallback template
  };
  const filter = filters[category] || '';
  if (!filter) return '';
  return `[out:json][timeout:25]; (${filter.replace(/RADIUS/g, String(radius)).replace(/LAT/g, String(lat)).replace(/LNG/g, String(lng))}); out center tags ${Math.max(radius / 50, 20)};`;
}

// Mappa categoria OSM -> modello dell'app
function mapOsmToService(
  item: { lat: number; lng: number; name: string; address: string; tags: Record<string, string> },
  category: ExternalPlaceService['category'],
  cityName: string,
  countryCode: string,
  qCity: string
): ExternalPlaceService {
  const categoryLabelMap: Record<string, string> = {
    supermarket_flyer: 'Mercati & Offerte Locali',
    nightlife: 'Discoteca & Musica Live',
    event_fair: 'Fiera di Paese & Tradizione',
    locker: 'Punto di Ritiro & Spedizioni',
    pro_ethical: 'Servizi Essenziali di Comunità',
  };
  const badgeMap: Record<string, string> = {
    supermarket_flyer: 'Dati Reali OpenStreetMap',
    nightlife: 'Dati Reali OpenStreetMap',
    event_fair: 'Dati Reali OpenStreetMap',
    locker: 'Dati Reali OpenStreetMap',
    pro_ethical: 'Dati Reali OpenStreetMap',
  };
  const iconMap: Record<string, string> = {
    supermarket_flyer: '🛒',
    nightlife: '🎉',
    event_fair: '🎪',
    locker: '📦',
    pro_ethical: '⚕️',
  };
  const labelCity = cityName || 'Area Locale';
  const safeCode = (countryCode || 'GLOBAL').toUpperCase();
  return {
    id: `osm-${category}-${safeCode}-${item.lat.toFixed(5)}-${item.lng.toFixed(5)}`,
    name: item.name,
    category,
    categoryLabel: categoryLabelMap[category] || 'Servizio Locale',
    badge: badgeMap[category],
    lat: item.lat,
    lng: item.lng,
    address: item.address || `${labelCity} (${item.lat.toFixed(3)}, ${item.lng.toFixed(3)})`,
    city: labelCity,
    countryCode: safeCode,
    externalLink: `https://www.openstreetmap.org/#map=17/${item.lat}/${item.lng}`,
    externalLinkText: 'Apri su OpenStreetMap',
    navigationUrl: getDirectTurnByTurnUrl(item.lat, item.lng, item.name),
    description: `Punto reale rilevato su OpenStreetMap vicino a ${labelCity}.`,
    promo: 'Dati territoriali reali da OpenStreetMap, senza API a pagamento.',
    hours: 'Orari locali',
  };
}

// Funzione Gateway: restituisce servizi localizzati per l'area reale visualizzata.
// Usa l'Overpass API di OpenStreetMap per dati reali quando disponibili; fallback ai template solo in caso di errore.
export async function getExternalServicesForArea(
  lat: number,
  lng: number,
  cityName = '',
  countryCode = ''
): Promise<ExternalPlaceService[]> {
  if (!isValidCoord(lat, lng)) return [];

  const labelCity = (cityName || 'Area Locale').trim();
  const safeCode = (countryCode || 'GLOBAL').toUpperCase();
  const qCity = encodeURIComponent(labelCity);

  const categories: ExternalPlaceService['category'][] = [
    'supermarket_flyer',
    'nightlife',
    'event_fair',
    'pro_ethical',
  ];

  const results: ExternalPlaceService[] = [];

  // Tentativo dati reali via Overpass API per ogni categoria (in parallelo)
  await Promise.allSettled(
    categories.map(async (category) => {
      const query = overpassQueryForCategory(lat, lng, category);
      if (!query) return;
      try {
        const places = await fetchOverpassPlaces(lat, lng, query);
        for (const item of places) {
          results.push(mapOsmToService(item, category, labelCity, safeCode, qCity));
        }
      } catch {
        // ignora errori di singola categoria, prosegue con le altre
      }
    })
  );

  // Se Overpass ha restituito dati reali, li usiamo direttamente
  if (results.length > 0) {
    return results;
  }

  // Fallback: template generici (comportamento precedente) quando Overpass non è disponibile
  const templates: Array<Omit<ExternalPlaceService, 'lat' | 'lng' | 'navigationUrl'>> = [
    {
      id: `gw-market-${safeCode}`,
      name: `Mercati & Supermercati a ${labelCity}`,
      category: 'supermarket_flyer',
      categoryLabel: 'Mercati & Offerte Locali',
      badge: 'Gateway Locale',
      address: `${labelCity} (${lat.toFixed(3)}, ${lng.toFixed(3)})`,
      city: labelCity,
      countryCode: safeCode,
      externalLink: `https://www.openstreetmap.org/search?query=supermarket+${qCity}#map=15/${lat}/${lng}`,
      externalLinkText: 'Apri Mappa Mercati OpenStreetMap',
      description: `Trova mercati, negozi alimentari e punti approvvigionamento vicini a ${labelCity}.`,
      promo: 'Ricerca territoriale istantanea senza cookie di tracciamento.',
      hours: 'Orari locali',
    },
    {
      id: `gw-locker-${safeCode}`,
      name: `Punti Ritiro & Spedizioni ${labelCity}`,
      category: 'locker',
      categoryLabel: 'Logistica & Ritiro Pacchi',
      badge: 'Hub Locale',
      address: `Area Stazione / Centro, ${labelCity}`,
      city: labelCity,
      countryCode: safeCode,
      externalLink: `https://www.google.com/maps/search/parcel+locker+${qCity}/@${lat},${lng},14z`,
      externalLinkText: 'Individua Punti Ritiro su Mappa',
      description: `Snodi postali e punti di ritiro sicuro per scambi e consegne a ${labelCity}.`,
      promo: 'Ritiro protetto in area pubblica.',
      hours: 'Verifica orari locali',
    },
    {
      id: `gw-fair-${safeCode}`,
      name: `Eventi Civici & Piazze di ${labelCity}`,
      category: 'event_fair',
      categoryLabel: 'Vita Civica & Incontri',
      badge: 'Spazio Pubblico',
      address: `Piazza Principale, ${labelCity}`,
      city: labelCity,
      countryCode: safeCode,
      externalLink: `https://www.openstreetmap.org/#map=15/${lat}/${lng}`,
      externalLinkText: 'Esplora Piazze su OpenStreetMap',
      description: `Spazi pubblici e centri culturali di riferimento nel cuore di ${labelCity}.`,
      promo: 'Accesso aperto alla comunità.',
      hours: 'Sempre accessibile',
    },
    {
      id: `gw-pro-${safeCode}`,
      name: `Assistenza Medica & Farmacie (${labelCity})`,
      category: 'pro_ethical',
      categoryLabel: 'Servizi Essenziali di Comunità',
      badge: 'Primo Supporto',
      address: `Distretto Centrale, ${labelCity}`,
      city: labelCity,
      countryCode: safeCode,
      externalLink: `https://www.google.com/maps/search/pharmacy+hospital+${qCity}/@${lat},${lng},14z`,
      externalLinkText: 'Trova Farmacie e Presidi Locali',
      description: `Accesso rapido ai presidi sanitari e alle farmacie più vicine a ${labelCity}.`,
      promo: 'Servizio informativo pubblico.',
      hours: '24/7 per emergenze',
    },
  ];

  return templates.map((tpl, idx) => {
    const angle = (idx / templates.length) * Math.PI * 2;
    const radius = 0.004 + (idx % 2) * 0.0025;
    const itemLat = Number((lat + Math.sin(angle) * radius).toFixed(5));
    const itemLng = Number((lng + Math.cos(angle) * radius).toFixed(5));
    return {
      ...tpl,
      lat: itemLat,
      lng: itemLng,
      navigationUrl: getDirectTurnByTurnUrl(itemLat, itemLng, tpl.name),
    };
  });
}
