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

export interface CountryPricingTier {
  countryCode: string;
  countryName: string;
  currencyCode: string;
  currencySymbol: string;
  externalWeeklyCost: number; // Costo medio settimanale sui portali esterni in valuta locale
  h2wBaseValueLocal: number; // Costo esterno * 0.50
  fullListPricePi: number; // Prezzo pieno ufficiale di listino in Pi (7 giorni)
  discountedPricePi: number; // Prezzo scontato -50% (sconto lancio)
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
    discountedPricePi: 50,
  },
  US: {
    countryCode: 'US',
    countryName: 'United States',
    currencyCode: 'USD',
    currencySymbol: '$',
    externalWeeklyCost: 20,
    h2wBaseValueLocal: 10,
    fullListPricePi: 100,
    discountedPricePi: 50,
  },
  GB: {
    countryCode: 'GB',
    countryName: 'United Kingdom',
    currencyCode: 'GBP',
    currencySymbol: '£',
    externalWeeklyCost: 16,
    h2wBaseValueLocal: 8,
    fullListPricePi: 105,
    discountedPricePi: 53,
  },
  FR: {
    countryCode: 'FR',
    countryName: 'France',
    currencyCode: 'EUR',
    currencySymbol: '€',
    externalWeeklyCost: 20,
    h2wBaseValueLocal: 10,
    fullListPricePi: 100,
    discountedPricePi: 50,
  },
  DE: {
    countryCode: 'DE',
    countryName: 'Deutschland',
    currencyCode: 'EUR',
    currencySymbol: '€',
    externalWeeklyCost: 22,
    h2wBaseValueLocal: 11,
    fullListPricePi: 110,
    discountedPricePi: 55,
  },
  ES: {
    countryCode: 'ES',
    countryName: 'España',
    currencyCode: 'EUR',
    currencySymbol: '€',
    externalWeeklyCost: 18,
    h2wBaseValueLocal: 9,
    fullListPricePi: 95,
    discountedPricePi: 48,
  },
  JP: {
    countryCode: 'JP',
    countryName: 'Japan',
    currencyCode: 'JPY',
    currencySymbol: '¥',
    externalWeeklyCost: 3000,
    h2wBaseValueLocal: 1500,
    fullListPricePi: 105,
    discountedPricePi: 53,
  },
  IN: {
    countryCode: 'IN',
    countryName: 'India',
    currencyCode: 'INR',
    currencySymbol: '₹',
    externalWeeklyCost: 800,
    h2wBaseValueLocal: 400,
    fullListPricePi: 50,
    discountedPricePi: 25,
  },
  BR: {
    countryCode: 'BR',
    countryName: 'Brasil',
    currencyCode: 'BRL',
    currencySymbol: 'R$',
    externalWeeklyCost: 60,
    h2wBaseValueLocal: 30,
    fullListPricePi: 60,
    discountedPricePi: 30,
  },
  CN: {
    countryCode: 'CN',
    countryName: 'China',
    currencyCode: 'CNY',
    currencySymbol: '¥',
    externalWeeklyCost: 140,
    h2wBaseValueLocal: 70,
    fullListPricePi: 100,
    discountedPricePi: 50,
  },
  GLOBAL: {
    countryCode: 'GLOBAL',
    countryName: 'Internazionale',
    currencyCode: 'USD',
    currencySymbol: '$',
    externalWeeklyCost: 20,
    h2wBaseValueLocal: 10,
    fullListPricePi: 100,
    discountedPricePi: 50,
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
}

/**
 * Calcola il prezzo settimanale (7 giorni) in base allo Stato e alle visualizzazioni registrate.
 */
export function getWeeklyAdvertisingPrice(
  countryCodeInput: string = 'GLOBAL',
  simulatedViews?: number
): WeeklyPricingResult {
  const code = (countryCodeInput || 'GLOBAL').toUpperCase();
  const tier = COUNTRY_PRICING_CATALOG[code] || COUNTRY_PRICING_CATALOG.GLOBAL;

  // Stima o rilevazione delle visualizzazioni settimanali dello Stato (default: traffico in crescita per test)
  const views = typeof simulatedViews === 'number' 
    ? simulatedViews 
    : 1500; // Valore di lancio: traffico in crescita (Tier 2)

  let coefficient = 0.20;
  let tierMultiplier = 1.0;
  let trafficTierLabel = 'Fase iniziale';

  if (views >= 50000) {
    coefficient = 1.00;
    trafficTierLabel = 'Alta affluenza';
    tierMultiplier = 1.5;
  } else if (views >= 10000) {
    coefficient = 0.80;
    trafficTierLabel = 'Traffico consolidato';
    tierMultiplier = 1.25;
  } else if (views >= 1000) {
    coefficient = 0.50;
    trafficTierLabel = 'Traffico in crescita';
    tierMultiplier = 1.25;
  } else {
    coefficient = 0.20;
    trafficTierLabel = 'Traffico iniziale';
    tierMultiplier = 1.0;
  }

  const listPricePi = Math.round(tier.fullListPricePi * tierMultiplier);
  const currentPricePi = Math.round(tier.fullListPricePi * coefficient);

  return {
    countryCode: tier.countryCode,
    countryName: tier.countryName,
    currencySymbol: tier.currencySymbol,
    durationDays: 7,
    durationLabel: 'Settimanale (7 giorni)',
    listPricePi,
    currentPricePi,
    weeklyViews: views,
    trafficTierLabel,
    isTestnet: true,
  };
}

export type AdDurationTier = '7gg' | '14gg' | '30gg' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'CREATOR_PROMO';

export type AdType = 'EXTERNAL_GLOBE_PIN' | 'CREATOR_PROMO' | string;

export const DEFAULT_LAUNCH_COEFFICIENT = 0.2;
let configuredLaunchCoefficient = DEFAULT_LAUNCH_COEFFICIENT;

export function getConfiguredLaunchCoefficient(): number {
  return configuredLaunchCoefficient;
}

export function setConfiguredLaunchCoefficient(value: number): number {
  configuredLaunchCoefficient = value;
  return configuredLaunchCoefficient;
}

const DURATION_DAYS: Record<string, number> = {
  DAILY: 1,
  WEEKLY: 7,
  MONTHLY: 30,
  '7gg': 7,
  '14gg': 14,
  '30gg': 30,
};

const CRYPTO_PAYMENT_METHODS = ['PI_SDK', 'PI_AD_NETWORK', 'USDT_POLYGON', 'USDT_TRC20', 'PREPAID_CREDITS'];

export function getCountryAdPricingByType(
  countryCode: string,
  adType?: AdType,
  durationTier?: AdDurationTier | string
): { listPricePi: number; currentPricePi: number; durationDays: number; countryName: string; countryCode: string; trafficTierLabel: string; appliedCoefficient: number; supportedPaymentMethods: string[]; currentPriceUsdt: number } {
  const code = (countryCode || 'GLOBAL').toUpperCase();
  const pricingTier = COUNTRY_PRICING_CATALOG[code] || COUNTRY_PRICING_CATALOG.GLOBAL;

  const days = DURATION_DAYS[String(durationTier ?? 'WEEKLY')] ?? 7;
  const coeff = configuredLaunchCoefficient;

  const listPricePi = Math.round(pricingTier.fullListPricePi * (days / 7) * coeff);
  const currentPricePi = Math.round(pricingTier.discountedPricePi * (days / 7) * coeff);

  // Listino solo cripto: metodi di pagamento esclusivamente cripto/prepagati
  const isCryptoOnly = adType === 'EXTERNAL_GLOBE_PIN' || adType === 'CREATOR_PROMO';

  return {
    listPricePi,
    currentPricePi,
    durationDays: days,
    countryName: pricingTier.countryName,
    countryCode: pricingTier.countryCode,
    trafficTierLabel: 'Traffico iniziale',
    appliedCoefficient: coeff,
    supportedPaymentMethods: isCryptoOnly ? CRYPTO_PAYMENT_METHODS : ['π', 'EUR', 'USD'],
    currentPriceUsdt: Math.round(currentPricePi * 0.674 * 100) / 100,
  };
}
