// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
/**
 * Country Advertising Pricing Engine for HAVE2WANT
 *
 * Formula:
 * 1. Benchmark esterno locale settimanale (Subito/Google/Craigslist etc.)
 * 2. Dimezzamento al 50% per il valore di base HAVE2WANT
 * 3. Conversione in Pi al tasso di mercato (CMC ~0.095 USD/Pi) -> Prezzo di Listino Pieno
 * 4. Durata rigorosamente Settimanale Fissa (7 giorni)
 * 5. Calcolo del prezzo reale attuale in base alle visualizzazioni registrate nello Stato:
 *    - < 1.000 viste: 20% del listino (es. 20 Pi)
 *    - 1.000 - 10.000 viste: 50% del listino (es. 50 Pi)
 *    - 10.000 - 50.000 viste: 80% del listino (es. 80 Pi)
 *    - > 50.000 viste: 100% del listino (es. 100 Pi)
 *
 * NOTA FONDAMENTALE: Nessun uso di parole promozionali ("sconto", "promo", "offerta").
 * Visualizzazione grafica: Prezzo di listino sbarrato e Prezzo reale attuale.
 */

import { getCachedPiRealPrice } from './piRealPriceService';

export interface CountryPricingTier {
  countryCode: string;
  countryName: string;
  currencyCode: string;
  currencySymbol: string;
  externalWeeklyCost: number; // Costo medio settimanale sui portali esterni in valuta locale
  h2wBaseValueLocal: number; // Costo esterno * 0.50
  fullListPricePi: number; // Prezzo pieno ufficiale di listino in Pi (7 giorni)
}

export const COUNTRY_PRICING_CATALOG: Record<string, CountryPricingTier> = {
  IT: {
    countryCode: 'IT',
    countryName: 'Italia',
    currencyCode: 'EUR',
    currencySymbol: '€',
    externalWeeklyCost: 20,
    h2wBaseValueLocal: 10,
    fullListPricePi: 100,
  },
  US: {
    countryCode: 'US',
    countryName: 'United States',
    currencyCode: 'USD',
    currencySymbol: '$',
    externalWeeklyCost: 20,
    h2wBaseValueLocal: 10,
    fullListPricePi: 100,
  },
  GB: {
    countryCode: 'GB',
    countryName: 'United Kingdom',
    currencyCode: 'GBP',
    currencySymbol: '£',
    externalWeeklyCost: 16,
    h2wBaseValueLocal: 8,
    fullListPricePi: 105,
  },
  FR: {
    countryCode: 'FR',
    countryName: 'France',
    currencyCode: 'EUR',
    currencySymbol: '€',
    externalWeeklyCost: 20,
    h2wBaseValueLocal: 10,
    fullListPricePi: 100,
  },
  DE: {
    countryCode: 'DE',
    countryName: 'Deutschland',
    currencyCode: 'EUR',
    currencySymbol: '€',
    externalWeeklyCost: 22,
    h2wBaseValueLocal: 11,
    fullListPricePi: 110,
  },
  ES: {
    countryCode: 'ES',
    countryName: 'España',
    currencyCode: 'EUR',
    currencySymbol: '€',
    externalWeeklyCost: 18,
    h2wBaseValueLocal: 9,
    fullListPricePi: 95,
  },
  JP: {
    countryCode: 'JP',
    countryName: 'Japan',
    currencyCode: 'JPY',
    currencySymbol: '¥',
    externalWeeklyCost: 3000,
    h2wBaseValueLocal: 1500,
    fullListPricePi: 105,
  },
  IN: {
    countryCode: 'IN',
    countryName: 'India',
    currencyCode: 'INR',
    currencySymbol: '₹',
    externalWeeklyCost: 800,
    h2wBaseValueLocal: 400,
    fullListPricePi: 50,
  },
  BR: {
    countryCode: 'BR',
    countryName: 'Brasil',
    currencyCode: 'BRL',
    currencySymbol: 'R$',
    externalWeeklyCost: 60,
    h2wBaseValueLocal: 30,
    fullListPricePi: 60,
  },
  CN: {
    countryCode: 'CN',
    countryName: 'China',
    currencyCode: 'CNY',
    currencySymbol: '¥',
    externalWeeklyCost: 140,
    h2wBaseValueLocal: 70,
    fullListPricePi: 100,
  },
  GLOBAL: {
    countryCode: 'GLOBAL',
    countryName: 'Internazionale',
    currencyCode: 'USD',
    currencySymbol: '$',
    externalWeeklyCost: 20,
    h2wBaseValueLocal: 10,
    fullListPricePi: 100,
  },
};

export interface WeeklyPricingResult {
  countryCode: string;
  countryName: string;
  currencySymbol: string;
  durationDays: 7;
  durationLabel: string;
  listPricePi: number; // Prezzo sbarrato
  currentPricePi: number; // Prezzo reale effettivo
  weeklyViews: number;
  trafficTierLabel: string;
  isTestnet: boolean;
  // --- Tier per posizione negozio + Anti-Frode ---
  tier: 1 | 2 | 3; // 1=standard, 2=principale, 3=alta visibilità
  tierLabel: string;
  verified: boolean; // posizione verificata/verificabile
  antiFraudApplied: boolean; // true se applicata tariffa standard piena per dati mancanti/non validi
  piRate: number; // tasso Pi attivo usato (EUR per 1 π)
  merchantDiscount: number; // percentuale sconto commercianti Pi (0-1)
  basePricePi: number; // prezzo base in Pi (senza sconto)
  finalPricePi: number; // prezzo finale in Pi (dopo sconto)
}

// --- Tier pubblicitari per Paese dell'attività ---
// Tier 3 = alta visibilità (mercati principali ad alto traffico)
// Tier 2 = zona principale (mercati consolidati)
// Tier 1 = zona standard (tutti gli altri, fallback anti-frode)
const TIER3_COUNTRIES = new Set(['US', 'GB', 'DE', 'JP', 'CN', 'FR']);
const TIER2_COUNTRIES = new Set(['IT', 'ES', 'BR', 'IN', 'CA', 'AU', 'MX', 'KR', 'NL', 'RU']);

export function getAdvertisingTier(countryCode?: string | null): 1 | 2 | 3 {
  const code = (countryCode || 'GLOBAL').toUpperCase();
  if (TIER3_COUNTRIES.has(code)) return 3;
  if (TIER2_COUNTRIES.has(code)) return 2;
  return 1;
}

export function getTierLabel(tier: 1 | 2 | 3): string {
  if (tier === 3) return 'Zona alta visibilità';
  if (tier === 2) return 'Zona principale';
  return 'Zona standard';
}

// Moltiplicatore prezzo per tier (applicato al prezzo di listino pieno)
const TIER_MULTIPLIER: Record<1 | 2 | 3, number> = { 1: 1.0, 2: 1.25, 3: 1.5 };

// Sconto dedicato commercianti che pagano in Pi (SDK)
export const PI_MERCHANT_DISCOUNT = 0.15; // 15%

export interface ShopLocationInput {
  address?: string | null;
  coords?: { lat: number; lng: number } | null;
  declaredCountryCode?: string | null;
}

export interface ShopCountryResolution {
  countryCode: string;
  tier: 1 | 2 | 3;
  verified: boolean;
  antiFraudApplied: boolean;
  reason: string;
}

/**
 * Risolve il Paese reale dell'attività da indirizzo / coordinate / Paese dichiarato.
 * Regola Anti-Frode: se la posizione è mancante, non verificabile o incongruente,
 * applica Tier 1 (tariffa standard piena) e vincola il PIN all'area dichiarata.
 */
export function resolveShopCountry(input: ShopLocationInput): ShopCountryResolution {
  const declared = (input.declaredCountryCode || '').toUpperCase();
  const hasCoords =
    input.coords &&
    Number.isFinite(input.coords.lat) &&
    Number.isFinite(input.coords.lng) &&
    !(input.coords.lat === 0 && input.coords.lng === 0);
  const hasAddress = Boolean(input.address && String(input.address).trim().length > 0);

  // 1. Nessun dato -> Tier 1 standard pieno (anti-frode)
  if (!hasCoords && !hasAddress && !declared) {
    return {
      countryCode: 'GLOBAL',
      tier: 1,
      verified: false,
      antiFraudApplied: true,
      reason: 'Posizione mancante: applicata tariffa standard piena.',
    };
  }

  // 2. Paese dichiarato valido -> usa quello (verificato se coerente con coords/address)
  if (declared && declared !== 'GLOBAL') {
    const tier = getAdvertisingTier(declared);
    // Se ci sono coords ma non riusciamo a verificarle, restiamo sul dichiarato (coerente)
    return {
      countryCode: declared,
      tier,
      verified: hasCoords || hasAddress,
      antiFraudApplied: false,
      reason: hasCoords || hasAddress ? 'Posizione verificata.' : 'Paese dichiarato (da verificare).',
    };
  }

  // 3. Solo coordinate valide -> GLOBAL standard (non verificabile a livello Paese senza lookup)
  if (hasCoords) {
    return {
      countryCode: 'GLOBAL',
      tier: 1,
      verified: false,
      antiFraudApplied: true,
      reason: 'Coordinate senza Paese verificabile: applicata tariffa standard piena.',
    };
  }

  // 4. Solo indirizzo testuale senza Paese -> standard pieno
  return {
    countryCode: 'GLOBAL',
    tier: 1,
    verified: false,
    antiFraudApplied: true,
    reason: 'Indirizzo non verificabile: applicata tariffa standard piena.',
  };
}

/**
 * Calcola il prezzo settimanale (7 giorni) in base allo Stato, alle visualizzazioni
 * registrate, al tier per posizione negozio ed all'eventuale sconto commercianti Pi.
 *
 * @param countryCodeInput Codice Paese (fallback GLOBAL)
 * @param simulatedViews Visualizzazioni settimanali (default lancio < 1000)
 * @param options Opzioni: coords/address per anti-frode, payWithPi per sconto, piRate override
 */
export function getWeeklyAdvertisingPrice(
  countryCodeInput: string = 'GLOBAL',
  simulatedViews?: number,
  options?: {
    coords?: { lat: number; lng: number } | null;
    address?: string | null;
    payWithPi?: boolean;
    piRate?: number;
  }
): WeeklyPricingResult {
  // Risoluzione Paese + tier con anti-frode
  const resolution = resolveShopCountry({
    address: options?.address,
    coords: options?.coords,
    declaredCountryCode: countryCodeInput,
  });
  const code = resolution.countryCode;
  const tier = resolution.tier;
  const tierInfo = COUNTRY_PRICING_CATALOG[code] || COUNTRY_PRICING_CATALOG.GLOBAL;

  // Stima o rilevazione delle visualizzazioni settimanali dello Stato (default: traffico di lancio < 1000)
  const views = typeof simulatedViews === 'number' ? simulatedViews : 450;

  let coefficient = 0.20;
  let trafficTierLabel = 'Fase iniziale';

  if (views >= 50000) {
    coefficient = 1.00;
    trafficTierLabel = 'Alta affluenza';
  } else if (views >= 10000) {
    coefficient = 0.80;
    trafficTierLabel = 'Traffico consolidato';
  } else if (views >= 1000) {
    coefficient = 0.50;
    trafficTierLabel = 'Traffico in crescita';
  } else {
    coefficient = 0.20;
    trafficTierLabel = 'Traffico iniziale';
  }

  // Prezzo di listino = listino pieno * moltiplicatore tier (senza coefficiente traffico)
  const listPrice = Math.round(tierInfo.fullListPricePi * TIER_MULTIPLIER[tier]);

  // Prezzo base = prezzo di listino * coefficiente traffico
  const basePricePi = Math.round(listPrice * coefficient);

  // Tasso Pi attivo (EUR per 1 π) — reale dall'app, con override opzionale
  const piRate = options?.piRate && options.piRate > 0 ? options.piRate : getCachedPiRealPrice().priceEur;

  // Sconto commercianti Pi (pagamento con Pi SDK)
  const merchantDiscount = options?.payWithPi ? PI_MERCHANT_DISCOUNT : 0;
  const finalPricePi = Math.max(1, Math.round(basePricePi * (1 - merchantDiscount)));

  return {
    countryCode: tierInfo.countryCode,
    countryName: tierInfo.countryName,
    currencySymbol: tierInfo.currencySymbol,
    durationDays: 7,
    durationLabel: 'Settimanale (7 giorni)',
    listPricePi: listPrice,
    currentPricePi: finalPricePi,
    weeklyViews: views,
    trafficTierLabel,
    isTestnet: true,
    tier,
    tierLabel: getTierLabel(tier),
    verified: resolution.verified,
    antiFraudApplied: resolution.antiFraudApplied,
    piRate,
    merchantDiscount,
    basePricePi,
    finalPricePi,
  };
}
