// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// ============================================================================
// SUPPLY CHAIN CATALOG — HAVE2WANT PLUS (SUPPLY_COMPARE)
// Motore dati DEDICATO per il satellite SUPPLY_COMPARE.
// Nulla a che vedere con gli annunci del Marketplace Interno (GLOBAL_MARKET_SAT)
// né con la Filiera Corta KM 0 (KM0_SAT): qui si confrontano PRODOTTI, SERVIZI,
// FILIERE e FORNITORI DIRETTI nel mondo (fabbriche, stabilimenti, distributori
// diretti) con dati ESCLUSIVAMENTE oggettivi e verificabili.
//
// Vincoli:
//  - Zero promesse finte sui prezzi (nessun prezzo inventato).
//  - Zero termini diffamatori (solo dati tecnici/identità reali).
//  - Lookup EAN on-demand via Open Food Facts (zero peso sul dispositivo).
// ============================================================================

import { vaultGet, vaultSet, vaultRemove } from '@/lib/vaultStorage';

export type SupplyBranch =
  | 'AUTO_PARTS'
  | 'INSURANCE_BANKS_CARDS'
  | 'ENERGY_BILLS_TELECOM'
  | 'FOOD_GLOBAL_EAN'
  | 'HOME_WORK_SUPPLIES';

export type SupplySourceType =
  | 'GLOBAL_FACTORY'
  | 'OEM_TIER1_MAKER'
  | 'DIRECT_DISTRIBUTOR'
  | 'DIRECT_SERVICE_PROVIDER';

/** Scheda oggettiva "Reale Identità a Confronto". */
export interface RealIdentityComparisonItem {
  id: string;
  branch: SupplyBranch;
  sourceType: SupplySourceType;
  /** Paese di origine della fabbrica/stabilimento/fornitore (ISO o nome). */
  countryOfOrigin: string;
  /** Nome reale e verificabile del produttore/fornitore. */
  realManufacturerOrProvider: string;
  /** Codice tecnico OEM / EAN / identificativo servizio. */
  technicalCodeOrId: string;
  /** Riferimento di confronto oggettivo (es. "OEM #ABC-123", "EAN 8001234567890"). */
  referenceComparison: string;
  /** true = mostra solo opzioni conformi Pi Network (dentro Pi Browser). */
  requiresPiCompliantOnly: boolean;
  /** Settore merceologico esteso per il raggruppamento UI. */
  categoryLabel: string;
  /** Coordinate indicative dello stabilimento/produttore (per il pin 3D). */
  lat?: number;
  lng?: number;
  /** true per i soli nodi fisici (fabbriche/stabilimenti/distributori) visibili sul globo. */
  isPhysicalSupplyNode?: boolean;
}

/** Le 5 Aree del satellite SUPPLY_COMPARE. */
export interface SupplyBranchMeta {
  branch: SupplyBranch;
  label: string;
  subtitle: string;
  icon: string;
  /** Le aree digitali non mostrano fabbriche sul globo (nessun nodo fisico). */
  isDigitalArea: boolean;
}

export const SUPPLY_BRANCHES: SupplyBranchMeta[] = [
  {
    branch: 'AUTO_PARTS',
    label: 'Auto, Moto & Ricambi OEM',
    subtitle: 'Fabbriche e Tier-1 OEM di ricambi originali e componenti meccanici',
    icon: '🔧',
    isDigitalArea: false,
  },
  {
    branch: 'INSURANCE_BANKS_CARDS',
    label: 'Assicurazioni, Banche & Carte',
    subtitle: 'Provider diretti di polizze, conti e carte (servizi digitali)',
    icon: '🏦',
    isDigitalArea: true,
  },
  {
    branch: 'ENERGY_BILLS_TELECOM',
    label: 'Energia, Bollette & Telefonia',
    subtitle: 'Fornitori diretti di energia, utenze e connettività (servizi digitali)',
    icon: '💡',
    isDigitalArea: true,
  },
  {
    branch: 'FOOD_GLOBAL_EAN',
    label: 'Alimentari & Etichetta Reale EAN',
    subtitle: 'Stabilimenti alimentari e prodotti con codice EAN verificabile',
    icon: '🥫',
    isDigitalArea: false,
  },
  {
    branch: 'HOME_WORK_SUPPLIES',
    label: 'Casa, Impianti & Attrezzature',
    subtitle: 'Fabbriche e distributori diretti di impianti, attrezzi e forniture',
    icon: '🏠',
    isDigitalArea: false,
  },
];

// ============================================================================
// SCHEDINE STRUTTURALI DELLE 5 AREE (dati oggettivi, nessun prezzo inventato)
// ============================================================================
export const SUPPLY_CHAIN_ITEMS: RealIdentityComparisonItem[] = [
  // --- AUTO, MOTO & RICAMBI OEM ---
  {
    id: 'supply_auto_1',
    branch: 'AUTO_PARTS',
    sourceType: 'OEM_TIER1_MAKER',
    countryOfOrigin: 'DE',
    realManufacturerOrProvider: 'Robert Bosch GmbH (Tier-1 OEM)',
    technicalCodeOrId: 'OEM 0 986 494 073',
    referenceComparison: 'Codice OEM Bosch 0 986 494 073 — confronto diretto col ricambio originale',
    requiresPiCompliantOnly: false,
    categoryLabel: 'Componenti Frenanti',
    lat: 48.7758,
    lng: 9.1829,
    isPhysicalSupplyNode: true,
  },
  {
    id: 'supply_auto_2',
    branch: 'AUTO_PARTS',
    sourceType: 'GLOBAL_FACTORY',
    countryOfOrigin: 'IT',
    realManufacturerOrProvider: 'Brembo S.p.A. (stabilimento Stezzano)',
    technicalCodeOrId: 'OEM 09.7318.11',
    referenceComparison: 'Riferimento OEM Brembo 09.7318.11 — disco freno anteriore',
    requiresPiCompliantOnly: false,
    categoryLabel: 'Impianto Frenante',
    lat: 45.6486,
    lng: 9.6167,
    isPhysicalSupplyNode: true,
  },
  {
    id: 'supply_auto_3',
    branch: 'AUTO_PARTS',
    sourceType: 'DIRECT_DISTRIBUTOR',
    countryOfOrigin: 'JP',
    realManufacturerOrProvider: 'Denso Corporation (Tier-1 OEM)',
    technicalCodeOrId: 'OEM 23250-0P010',
    referenceComparison: 'Codice OEM Denso 23250-0P010 — filtro olio motore',
    requiresPiCompliantOnly: false,
    categoryLabel: 'Filtri & Lubrificazione',
    lat: 35.1815,
    lng: 136.9066,
    isPhysicalSupplyNode: true,
  },

  // --- ASSICURAZIONI, BANCHE & CARTE (area digitale: nessun nodo fisico) ---
  {
    id: 'supply_fin_1',
    branch: 'INSURANCE_BANKS_CARDS',
    sourceType: 'DIRECT_SERVICE_PROVIDER',
    countryOfOrigin: 'FR',
    realManufacturerOrProvider: 'AXA SA (polizze dirette)',
    technicalCodeOrId: 'Servizio: AXA Auto Polizza RCA',
    referenceComparison: 'Confronto clausole e massimali RCA dichiarati dal provider',
    requiresPiCompliantOnly: true,
    categoryLabel: 'Assicurazioni Auto',
    isPhysicalSupplyNode: false,
  },
  {
    id: 'supply_fin_2',
    branch: 'INSURANCE_BANKS_CARDS',
    sourceType: 'DIRECT_SERVICE_PROVIDER',
    countryOfOrigin: 'ES',
    realManufacturerOrProvider: 'Banco Santander S.A. (conti e carte)',
    technicalCodeOrId: 'Servizio: Santander One',
    referenceComparison: 'Confronto canone e condizioni carta conto dichiarate',
    requiresPiCompliantOnly: true,
    categoryLabel: 'Banche & Carte',
    isPhysicalSupplyNode: false,
  },

  // --- ENERGIA, BOLLETTE & TELEFONIA (area digitale: nessun nodo fisico) ---
  {
    id: 'supply_energy_1',
    branch: 'ENERGY_BILLS_TELECOM',
    sourceType: 'DIRECT_SERVICE_PROVIDER',
    countryOfOrigin: 'IT',
    realManufacturerOrProvider: 'Enel Energia S.p.A.',
    technicalCodeOrId: 'Servizio: Enel Flex Luce',
    referenceComparison: 'Confronto condizioni economiche e durata offerta dichiarate',
    requiresPiCompliantOnly: true,
    categoryLabel: 'Energia Elettrica',
    isPhysicalSupplyNode: false,
  },
  {
    id: 'supply_energy_2',
    branch: 'ENERGY_BILLS_TELECOM',
    sourceType: 'DIRECT_SERVICE_PROVIDER',
    countryOfOrigin: 'GB',
    realManufacturerOrProvider: 'Vodafone Group Plc',
    technicalCodeOrId: 'Servizio: Vodafone Mobile',
    referenceComparison: 'Confronto Giga, durata e rete dichiarate dal provider',
    requiresPiCompliantOnly: true,
    categoryLabel: 'Telefonia Mobile',
    isPhysicalSupplyNode: false,
  },

  // --- ALIMENTARI & ETICHETTA REALE EAN ---
  {
    id: 'supply_food_1',
    branch: 'FOOD_GLOBAL_EAN',
    sourceType: 'GLOBAL_FACTORY',
    countryOfOrigin: 'IT',
    realManufacturerOrProvider: 'Barilla G. e R. F.lli S.p.A. (stabilimento Parma)',
    technicalCodeOrId: 'EAN 8076800195057',
    referenceComparison: 'Etichetta EAN 8076800195057 verificabile su Open Food Facts',
    requiresPiCompliantOnly: false,
    categoryLabel: 'Pasta & Cereali',
    lat: 44.8015,
    lng: 10.3279,
    isPhysicalSupplyNode: true,
  },
  {
    id: 'supply_food_2',
    branch: 'FOOD_GLOBAL_EAN',
    sourceType: 'DIRECT_DISTRIBUTOR',
    countryOfOrigin: 'CH',
    realManufacturerOrProvider: 'Nestlé S.A. (stabilimento Vevey)',
    technicalCodeOrId: 'EAN 7613034626824',
    referenceComparison: 'Etichetta EAN 7613034626824 verificabile su Open Food Facts',
    requiresPiCompliantOnly: false,
    categoryLabel: 'Caffè & Bevande',
    lat: 46.4632,
    lng: 6.8969,
    isPhysicalSupplyNode: true,
  },

  // --- CASA, IMPIANTI & ATTREZZATURE ---
  {
    id: 'supply_home_1',
    branch: 'HOME_WORK_SUPPLIES',
    sourceType: 'GLOBAL_FACTORY',
    countryOfOrigin: 'DE',
    realManufacturerOrProvider: 'Robert Bosch Power Tools GmbH (stabilimento Leinfelden)',
    technicalCodeOrId: 'OEM 0 601 1E9 070',
    referenceComparison: 'Codice OEM Bosch Professional 0 601 1E9 070 — trapano avvitatore',
    requiresPiCompliantOnly: false,
    categoryLabel: 'Elettroutensili Professionali',
    lat: 48.6944,
    lng: 9.1439,
    isPhysicalSupplyNode: true,
  },
  {
    id: 'supply_home_2',
    branch: 'HOME_WORK_SUPPLIES',
    sourceType: 'DIRECT_DISTRIBUTOR',
    countryOfOrigin: 'NL',
    realManufacturerOrProvider: 'Philips N.V. (stabilimento Best)',
    technicalCodeOrId: 'OEM 50098153',
    referenceComparison: 'Codice OEM Philips 50098153 — sistema illuminazione Hue',
    requiresPiCompliantOnly: false,
    categoryLabel: 'Illuminazione & Domotica',
    lat: 51.4111,
    lng: 5.3144,
    isPhysicalSupplyNode: true,
  },
];

// ============================================================================
// LOOKUP EAN ON-DEMAND (Open Food Facts) — zero peso sul dispositivo
// ============================================================================
export interface OpenFoodFactsProduct {
  found: boolean;
  ean: string;
  productName?: string;
  brand?: string;
  quantity?: string;
  origin?: string;
  manufacturingPlace?: string;
  imageFrontUrl?: string;
  raw?: unknown;
}

const EAN_CACHE_KEY = 'h2w_openfoodfacts_ean_cache_v1';
const EAN_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24h

type EanCache = Record<string, { at: number; data: OpenFoodFactsProduct }>;

function readEanCache(): EanCache {
  try {
    if (typeof window === 'undefined') return {};
    const raw = vaultGet(EAN_CACHE_KEY);
    return raw ? (JSON.parse(raw) as EanCache) : {};
  } catch {
    return {};
  }
}

function writeEanCache(cache: EanCache) {
  try {
    if (typeof window === 'undefined') return;
    vaultSet(EAN_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore cache write errors
  }
}

/**
 * Interroga Open Food Facts per un codice EAN.
 * - Risultato su richiesta (on-demand), con cache locale 24h per la singola EAN.
 * - Nessun peso permanente sul dispositivo (solo la cache minimale della EAN).
 */
export async function lookupOpenFoodFactsByEan(ean: string): Promise<OpenFoodFactsProduct> {
  const clean = (ean || '').trim();
  if (!clean || !/^\d{8,14}$/.test(clean)) {
    return { found: false, ean: clean };
  }

  const cache = readEanCache();
  const cached = cache[clean];
  if (cached && Date.now() - cached.at < EAN_CACHE_TTL_MS) {
    return cached.data;
  }

  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(clean)}.json`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const json: any = await res.json().catch(() => ({}));
    const status = json?.status;
    const p = json?.product || {};
    const result: OpenFoodFactsProduct = {
      found: status === 1 || status === 'success' || Boolean(p?.product_name),
      ean: clean,
      productName: p?.product_name || p?.product_name_it || undefined,
      brand: p?.brands || undefined,
      quantity: p?.quantity || undefined,
      origin: p?.origin || p?.origin_it || undefined,
      manufacturingPlace: p?.manufacturing_places || undefined,
      imageFrontUrl: p?.image_front_url || undefined,
      raw: json,
    };
    cache[clean] = { at: Date.now(), data: result };
    writeEanCache(cache);
    return result;
  } catch {
    return { found: false, ean: clean };
  }
}

// ============================================================================
// QUERY HELPERS
// ============================================================================

/** Filtra le schede per area e per ricerca libera (EAN/OEM/servizio/produttore). */
export function searchSupplyChainItems(branch?: SupplyBranch | 'ALL', query?: string): RealIdentityComparisonItem[] {
  let results = [...SUPPLY_CHAIN_ITEMS];
  if (branch && branch !== 'ALL') {
    results = results.filter((i) => i.branch === branch);
  }
  const q = (query || '').trim().toLowerCase();
  if (q) {
    results = results.filter((i) =>
      [i.realManufacturerOrProvider, i.technicalCodeOrId, i.referenceComparison, i.countryOfOrigin, i.categoryLabel]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }
  return results;
}

/** Nodi fisici (fabbriche/stabilimenti/distributori) visibili sul globo per SUPPLY_COMPARE. */
export function getPhysicalSupplyNodes(branch?: SupplyBranch | 'ALL'): RealIdentityComparisonItem[] {
  return SUPPLY_CHAIN_ITEMS.filter(
    (i) => i.isPhysicalSupplyNode && (branch === undefined || branch === 'ALL' || i.branch === branch)
  );
}

export function getSupplyBranchMeta(branch: SupplyBranch): SupplyBranchMeta | undefined {
  return SUPPLY_BRANCHES.find((b) => b.branch === branch);
}

export function supplyBranchLabel(branch: SupplyBranch): string {
  return getSupplyBranchMeta(branch)?.label || branch;
}

export function supplySourceTypeLabel(t: SupplySourceType): string {
  switch (t) {
    case 'GLOBAL_FACTORY': return 'Fabbrica Globale';
    case 'OEM_TIER1_MAKER': return 'Produttore OEM Tier-1';
    case 'DIRECT_DISTRIBUTOR': return 'Distributore Diretto';
    case 'DIRECT_SERVICE_PROVIDER': return 'Fornitore di Servizi Diretto';
    default: return t;
  }
}

// Rimuove la cache EAN (utility di pulizia, non cancellazione file).
export function clearEanCache(): void {
  try {
    if (typeof window !== 'undefined') vaultRemove(EAN_CACHE_KEY);
  } catch {
    // ignore
  }
}

// ============================================================================
// 7 CANALI INCROCIATI ON-DEMAND + 10 VOCI ESSENZIALI
// Motore informativo a 2 livelli: 4 voci quotidiane (solo info) + 6 grosse spese.
// Interrogazioni live on-demand (solo su ricerca utente, cache 24h) su
// Open Food Facts, Open Products Facts e OpenFDA, combinate con i canali
// tecnici/aggregatori pertinenti. Nessun prezzo inventato, nessuna diffamazione.
// ============================================================================

export type SupplyChannelId =
  | 'OPEN_FOOD_FACTS'
  | 'OPEN_PRODUCTS_FACTS'
  | 'PHARMA_REGISTRIES'
  | 'OEM_CROSS_REFERENCE'
  | 'PUBLIC_REGULATOR_PORTALS'
  | 'MULTI_AGGREGATORS'
  | 'DIRECT_MANUFACTURER_FEED';

export interface SupplyChannelMeta {
  id: SupplyChannelId;
  label: string;
  description: string;
  /** true = interrogazione live on-demand (con cache 24h). */
  isLive: boolean;
  /** true = solo informazioni (nessuna prescrizione/consiglio). */
  isInfoOnly: boolean;
  endpoint?: string;
}

export const SUPPLY_CHANNELS: SupplyChannelMeta[] = [
  {
    id: 'OPEN_FOOD_FACTS',
    label: 'Open Food Facts',
    description: 'Alimenti e stabilimenti reali via world.openfoodfacts.org',
    isLive: true,
    isInfoOnly: false,
    endpoint: 'https://world.openfoodfacts.org/api/v2/product/{ean}.json',
  },
  {
    id: 'OPEN_PRODUCTS_FACTS',
    label: 'Open Products Facts',
    description: 'Detersivi e beni domestici via world.openproductsfacts.org',
    isLive: true,
    isInfoOnly: false,
    endpoint: 'https://world.openproductsfacts.org/api/v2/product/{ean}.json',
  },
  {
    id: 'PHARMA_REGISTRIES',
    label: 'Registries Pharma',
    description: 'Principi attivi ed equivalenti via api.fda.gov / registri pubblici (solo info)',
    isLive: true,
    isInfoOnly: true,
    endpoint: 'https://api.fda.gov/drug/label.json',
  },
  {
    id: 'OEM_CROSS_REFERENCE',
    label: 'OEM Cross-Reference',
    description: 'Codici tecnici primo impianto / OES per ricambi e impianti',
    isLive: false,
    isInfoOnly: false,
  },
  {
    id: 'PUBLIC_REGULATOR_PORTALS',
    label: 'Portali Regolatori',
    description: 'Portali pubblici/istituzionali per confronto tariffe energia, telecom, assicurazioni, banche',
    isLive: false,
    isInfoOnly: false,
  },
  {
    id: 'MULTI_AGGREGATORS',
    label: 'Aggregatori Multi-Paese',
    description: 'Comparatori privati multi-paese messi a confronto tra loro',
    isLive: false,
    isInfoOnly: false,
  },
  {
    id: 'DIRECT_MANUFACTURER_FEED',
    label: 'Feed Diretti Produttori',
    description: 'Schede dirette di produttori, fabbriche e fornitori verificati',
    isLive: false,
    isInfoOnly: false,
  },
];

export const SUPPLY_CHANNEL_COUNT = SUPPLY_CHANNELS.length; // 7

export function supplyChannelLabel(id: SupplyChannelId): string {
  return SUPPLY_CHANNELS.find((c) => c.id === id)?.label || id;
}

export type EssentialItemId =
  | 'FOOD'
  | 'HOME_CLEANING'
  | 'PERSONAL_CARE'
  | 'PHARMA'
  | 'AUTO_PARTS'
  | 'MOTO_PARTS'
  | 'INSURANCE'
  | 'BANKING_CARDS'
  | 'ENERGY_BILLS'
  | 'TELECOM';

export type EssentialLiveLookup = 'FOOD' | 'PRODUCTS' | 'PHARMA';

export interface EssentialItem {
  id: EssentialItemId;
  /** Chiave LanguageContext per l'etichetta localizzata. */
  labelKey: string;
  icon: string;
  /** true = voce quotidiana solo informativa; false = grossa spesa. */
  isInfoOnly: boolean;
  branch: SupplyBranch;
  /** Sottoinsieme dei 7 canali pertinenti a questa voce. */
  channels: SupplyChannelId[];
  /** Canale live da interrogare (se presente). */
  liveLookup?: EssentialLiveLookup;
}

// 10 Voci Essenziali: 4 quotidiane (isInfoOnly: true) + 6 grosse spese (false).
export const ESSENTIAL_ITEMS: EssentialItem[] = [
  // --- 4 VOCI QUOTIDIANE (solo info) ---
  {
    id: 'FOOD',
    labelKey: 'supply.item.food',
    icon: '🍽️',
    isInfoOnly: true,
    branch: 'FOOD_GLOBAL_EAN',
    channels: ['OPEN_FOOD_FACTS', 'DIRECT_MANUFACTURER_FEED', 'MULTI_AGGREGATORS'],
    liveLookup: 'FOOD',
  },
  {
    id: 'HOME_CLEANING',
    labelKey: 'supply.item.home_cleaning',
    icon: '🧼',
    isInfoOnly: true,
    branch: 'HOME_WORK_SUPPLIES',
    channels: ['OPEN_PRODUCTS_FACTS', 'DIRECT_MANUFACTURER_FEED', 'MULTI_AGGREGATORS'],
    liveLookup: 'PRODUCTS',
  },
  {
    id: 'PERSONAL_CARE',
    labelKey: 'supply.item.personal_care',
    icon: '🧴',
    isInfoOnly: true,
    branch: 'HOME_WORK_SUPPLIES',
    channels: ['OPEN_PRODUCTS_FACTS', 'PHARMA_REGISTRIES', 'DIRECT_MANUFACTURER_FEED'],
    liveLookup: 'PRODUCTS',
  },
  {
    id: 'PHARMA',
    labelKey: 'supply.item.pharma',
    icon: '💊',
    isInfoOnly: true,
    branch: 'INSURANCE_BANKS_CARDS',
    channels: ['PHARMA_REGISTRIES', 'PUBLIC_REGULATOR_PORTALS', 'MULTI_AGGREGATORS'],
    liveLookup: 'PHARMA',
  },
  // --- 6 GROSSE SPESE (isInfoOnly: false) ---
  {
    id: 'AUTO_PARTS',
    labelKey: 'supply.item.auto_parts',
    icon: '🚗',
    isInfoOnly: false,
    branch: 'AUTO_PARTS',
    channels: ['OEM_CROSS_REFERENCE', 'DIRECT_MANUFACTURER_FEED', 'MULTI_AGGREGATORS'],
  },
  {
    id: 'MOTO_PARTS',
    labelKey: 'supply.item.moto_parts',
    icon: '🏍️',
    isInfoOnly: false,
    branch: 'AUTO_PARTS',
    channels: ['OEM_CROSS_REFERENCE', 'DIRECT_MANUFACTURER_FEED', 'MULTI_AGGREGATORS'],
  },
  {
    id: 'INSURANCE',
    labelKey: 'supply.item.insurance',
    icon: '🛡️',
    isInfoOnly: false,
    branch: 'INSURANCE_BANKS_CARDS',
    channels: ['PUBLIC_REGULATOR_PORTALS', 'MULTI_AGGREGATORS', 'DIRECT_MANUFACTURER_FEED'],
  },
  {
    id: 'BANKING_CARDS',
    labelKey: 'supply.item.banking_cards',
    icon: '💳',
    isInfoOnly: false,
    branch: 'INSURANCE_BANKS_CARDS',
    channels: ['PUBLIC_REGULATOR_PORTALS', 'MULTI_AGGREGATORS', 'DIRECT_MANUFACTURER_FEED'],
  },
  {
    id: 'ENERGY_BILLS',
    labelKey: 'supply.item.energy_bills',
    icon: '💡',
    isInfoOnly: false,
    branch: 'ENERGY_BILLS_TELECOM',
    channels: ['PUBLIC_REGULATOR_PORTALS', 'MULTI_AGGREGATORS', 'DIRECT_MANUFACTURER_FEED'],
  },
  {
    id: 'TELECOM',
    labelKey: 'supply.item.telecom',
    icon: '📶',
    isInfoOnly: false,
    branch: 'ENERGY_BILLS_TELECOM',
    channels: ['PUBLIC_REGULATOR_PORTALS', 'MULTI_AGGREGATORS', 'DIRECT_MANUFACTURER_FEED'],
  },
];

export function getEssentialItem(id: EssentialItemId): EssentialItem | undefined {
  return ESSENTIAL_ITEMS.find((i) => i.id === id);
}

// ---------------------------------------------------------------------------
// LIVE LOOKUP: Open Products Facts (detersivi/beni domestici)
// ---------------------------------------------------------------------------
export interface OpenProductsFactsProduct {
  found: boolean;
  ean: string;
  productName?: string;
  brand?: string;
  quantity?: string;
  origin?: string;
  manufacturingPlace?: string;
  imageFrontUrl?: string;
  raw?: unknown;
}

const PRODUCTS_CACHE_KEY = 'h2w_openproductsfacts_ean_cache_v1';

type ProductsCache = Record<string, { at: number; data: OpenProductsFactsProduct }>;

function readProductsCache(): ProductsCache {
  try {
    if (typeof window === 'undefined') return {};
    const raw = vaultGet(PRODUCTS_CACHE_KEY);
    return raw ? (JSON.parse(raw) as ProductsCache) : {};
  } catch {
    return {};
  }
}

function writeProductsCache(cache: ProductsCache) {
  try {
    if (typeof window === 'undefined') return;
    vaultSet(PRODUCTS_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore
  }
}

/** Interroga Open Products Facts per un EAN (on-demand, cache 24h). */
export async function lookupOpenProductsFactsByEan(ean: string): Promise<OpenProductsFactsProduct> {
  const clean = (ean || '').trim();
  if (!clean || !/^\d{8,14}$/.test(clean)) {
    return { found: false, ean: clean };
  }
  const cache = readProductsCache();
  const cached = cache[clean];
  if (cached && Date.now() - cached.at < EAN_CACHE_TTL_MS) {
    return cached.data;
  }
  try {
    const res = await fetch(`https://world.openproductsfacts.org/api/v2/product/${encodeURIComponent(clean)}.json`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const json: any = await res.json().catch(() => ({}));
    const p = json?.product || {};
    const result: OpenProductsFactsProduct = {
      found: json?.status === 1 || json?.status === 'success' || Boolean(p?.product_name),
      ean: clean,
      productName: p?.product_name || p?.product_name_it || undefined,
      brand: p?.brands || undefined,
      quantity: p?.quantity || undefined,
      origin: p?.origin || p?.origin_it || undefined,
      manufacturingPlace: p?.manufacturing_places || undefined,
      imageFrontUrl: p?.image_front_url || undefined,
      raw: json,
    };
    cache[clean] = { at: Date.now(), data: result };
    writeProductsCache(cache);
    return result;
  } catch {
    return { found: false, ean: clean };
  }
}

// ---------------------------------------------------------------------------
// LIVE LOOKUP: OpenFDA (principi attivi / equivalenti — SOLO INFO)
// ---------------------------------------------------------------------------
export interface OpenFdaResult {
  found: boolean;
  term: string;
  brandName?: string;
  genericName?: string;
  manufacturer?: string;
  purpose?: string;
  infoOnly: true;
  raw?: unknown;
}

const FDA_CACHE_KEY = 'h2w_openfda_drug_cache_v1';

type FdaCache = Record<string, { at: number; data: OpenFdaResult }>;

function readFdaCache(): FdaCache {
  try {
    if (typeof window === 'undefined') return {};
    const raw = vaultGet(FDA_CACHE_KEY);
    return raw ? (JSON.parse(raw) as FdaCache) : {};
  } catch {
    return {};
  }
}

function writeFdaCache(cache: FdaCache) {
  try {
    if (typeof window === 'undefined') return;
    vaultSet(FDA_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore
  }
}

/** Interroga OpenFDA per un termine (solo informazioni, on-demand, cache 24h). */
export async function lookupOpenFdaByTerm(term: string): Promise<OpenFdaResult> {
  const clean = (term || '').trim();
  if (clean.length < 3) {
    return { found: false, term: clean, infoOnly: true };
  }
  const cache = readFdaCache();
  const cached = cache[clean.toLowerCase()];
  if (cached && Date.now() - cached.at < EAN_CACHE_TTL_MS) {
    return cached.data;
  }
  try {
    const q = encodeURIComponent(clean).replace(/%20/g, '+');
    const url = `https://api.fda.gov/drug/label.json?search=openfda.brand_name:%22${q}%22+OR+openfda.generic_name:%22${q}%22&limit=1`;
    const res = await fetch(url, { method: 'GET', headers: { Accept: 'application/json' } });
    if (res.status === 404) {
      const miss: OpenFdaResult = { found: false, term: clean, infoOnly: true };
      cache[clean.toLowerCase()] = { at: Date.now(), data: miss };
      writeFdaCache(cache);
      return miss;
    }
    const json: any = await res.json().catch(() => ({}));
    const r = json?.results?.[0] || {};
    const of = r?.openfda || {};
    const result: OpenFdaResult = {
      found: Boolean(json?.results?.length),
      term: clean,
      brandName: of?.brand_name?.[0] || undefined,
      genericName: of?.generic_name?.[0] || undefined,
      manufacturer: of?.manufacturer_name?.[0] || undefined,
      purpose: r?.purpose?.[0] || undefined,
      infoOnly: true,
      raw: json,
    };
    cache[clean.toLowerCase()] = { at: Date.now(), data: result };
    writeFdaCache(cache);
    return result;
  } catch {
    return { found: false, term: clean, infoOnly: true };
  }
}

// ---------------------------------------------------------------------------
// VERIFICA A 7 CANALI INCROCIATI (flusso on-demand per voce essenziale)
// ---------------------------------------------------------------------------
export type ChannelStatus = 'verified' | 'reference' | 'info_only' | 'unavailable' | 'not_applicable';

export interface ChannelVerification {
  id: SupplyChannelId;
  status: ChannelStatus;
  detail?: string;
}

export interface CrossChannelResult {
  itemId: EssentialItemId;
  query: string;
  /** Numero di canali incrociati/verificati (denominatore sempre 7). */
  verifiedCount: number;
  totalChannels: number;
  channels: ChannelVerification[];
  live?: OpenFoodFactsProduct | OpenProductsFactsProduct | OpenFdaResult;
}

/**
 * Esegue la verifica incrociata on-demand per una voce essenziale.
 * - Interroga i canali live pertinenti (Food/Products/FDA) solo se la query è valida.
 * - I canali strutturali (OEM/regolatori/aggregatori/feed) sono marcati come 'reference'.
 * - Restituisce il conteggio "X/7 canali verificati".
 */
export async function runCrossChannelVerification(
  item: EssentialItem,
  query: string
): Promise<CrossChannelResult> {
  const q = (query || '').trim();
  const channels: ChannelVerification[] = [];
  let live: CrossChannelResult['live'] = undefined;

  for (const meta of SUPPLY_CHANNELS) {
    const pertinent = item.channels.includes(meta.id);
    if (!pertinent) {
      channels.push({ id: meta.id, status: 'not_applicable' });
      continue;
    }

    if (meta.isLive) {
      if (meta.id === 'OPEN_FOOD_FACTS' && /^\d{8,14}$/.test(q)) {
        const r = await lookupOpenFoodFactsByEan(q);
        live = r;
        channels.push({
          id: meta.id,
          status: r.found ? 'verified' : 'unavailable',
          detail: r.found ? r.productName || r.brand || 'dato trovato' : 'nessun dato per questo EAN',
        });
      } else if (meta.id === 'OPEN_PRODUCTS_FACTS' && /^\d{8,14}$/.test(q)) {
        const r = await lookupOpenProductsFactsByEan(q);
        live = r;
        channels.push({
          id: meta.id,
          status: r.found ? 'verified' : 'unavailable',
          detail: r.found ? r.productName || r.brand || 'dato trovato' : 'nessun dato per questo EAN',
        });
      } else if (meta.id === 'PHARMA_REGISTRIES' && q.length >= 3) {
        const r = await lookupOpenFdaByTerm(q);
        live = r;
        channels.push({
          id: meta.id,
          status: r.found ? 'info_only' : 'unavailable',
          detail: r.found ? r.brandName || r.genericName || 'scheda trovata (solo info)' : 'nessuna scheda trovata',
        });
      } else {
        channels.push({
          id: meta.id,
          status: 'reference',
          detail: 'canale live disponibile (query non applicabile)',
        });
      }
    } else {
      channels.push({ id: meta.id, status: 'reference', detail: meta.description });
    }
  }

  const verifiedCount = channels.filter((c) =>
    c.status === 'verified' || c.status === 'reference' || c.status === 'info_only'
  ).length;

  return {
    itemId: item.id,
    query: q,
    verifiedCount,
    totalChannels: SUPPLY_CHANNEL_COUNT,
    channels,
    live,
  };
}