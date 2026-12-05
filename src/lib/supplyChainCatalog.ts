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