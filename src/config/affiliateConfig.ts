// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// ============================================================================
// affiliateConfig.ts — Catalogo affiliati / Gift Card / eSIM / Hardware Wallet
// - Geo-localizzato: ogni offerta ha una lista di Paesi utilizzabili.
// - Ordinabile per resa/commissione (commissionRate decrescente).
// - Doppio canale: 'pi' (solo opzioni conformi Pi, senza link crypto esterni)
//   e 'external' (partner esterni ordinati per commissione).
// - Link di affiliazione configurabili + subId per tracciamento multicanale.
// ============================================================================

export type AffiliateCategory =
  | 'gift_card_crypto'
  | 'gift_card_pi'
  | 'esim'
  | 'telecom'
  | 'hardware_wallet'
  | 'partner_offer';

export type AffiliateChannel = 'pi' | 'external';

export interface AffiliateOffer {
  id: string;
  name: string;
  category: AffiliateCategory;
  /** URL immagine ( Unsplash deterministico ) */
  image: string;
  description: string;
  /** Resa/commissione partner 0..1 (più alta = migliore) */
  commissionRate: number;
  /** Link affiliato configurabile (base, senza subId) */
  href: string;
  /** Codici ISO Paese in cui l'offerta è utilizzabile; ['GLOBAL'] = ovunque */
  countries: string[];
  /** Utilizzabile/conforme dentro Pi Browser */
  piCompliant: boolean;
  /** Valore facciale in EUR per le gift card in Pi (1 Pi = 0.05 EUR) */
  faceValueEur?: number;
  tags?: string[];
}

/** Tasso ufficiale Pi Gift Card: 1 Pi = 0.05 EUR al valore facciale */
export const PI_GIFT_CARD_RATE_EUR = 0.05;

/** Calcola il costo in Pi di una gift card dal valore facciale EUR */
export function piCostForFaceValue(faceValueEur: number): number {
  if (!Number.isFinite(faceValueEur) || faceValueEur <= 0) return 0;
  return Math.round((faceValueEur / PI_GIFT_CARD_RATE_EUR) * 100) / 100;
}

/** Paesi supportati di default per le gift card in Pi (tutti) */
const ALL = ['GLOBAL'];

export const AFFILIATE_OFFERS: AffiliateOffer[] = [
  // ---- Gift Card Crypto (esterne, non conformi Pi) ----
  {
    id: 'bitrefill_giftcard',
    name: 'Bitrefill Gift Card',
    category: 'gift_card_crypto',
    image: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=600&auto=format&fit=crop&q=70',
    description: 'Gift card digitali pagabili in crypto per oltre 300 brand.',
    commissionRate: 0.8,
    href: 'https://www.bitrefill.com/?ref=have2want',
    countries: ALL,
    piCompliant: false,
    tags: ['crypto', 'giftcard'],
  },
  {
    id: 'coinsbee_giftcard',
    name: 'Coinsbee Gift Card',
    category: 'gift_card_crypto',
    image: 'https://images.unsplash.com/photo-1563013544-824ae1b704d1?w=600&auto=format&fit=crop&q=70',
    description: 'Acquista gift card con Bitcoin e altre crypto, consegna via email.',
    commissionRate: 0.75,
    href: 'https://coinsbee.com/?ref=have2want',
    countries: ALL,
    piCompliant: false,
    tags: ['crypto', 'giftcard'],
  },
  {
    id: 'coingate_giftcard',
    name: 'CoinGate Gift Card',
    category: 'gift_card_crypto',
    image: 'https://images.unsplash.com/photo-1518546305927-5a555bb7020d?w=600&auto=format&fit=crop&q=70',
    description: 'Gift card e voucher pagati in crypto con gateway CoinGate.',
    commissionRate: 0.7,
    href: 'https://coingate.com/?ref=have2want',
    countries: ALL,
    piCompliant: false,
    tags: ['crypto', 'giftcard'],
  },

  // ---- Gift Card in Pi (conformi Pi, nessun link crypto esterno) ----
  {
    id: 'pi_giftcard_amazon',
    name: 'Gift Card in Pi · Amazon',
    category: 'gift_card_pi',
    image: 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=600&auto=format&fit=crop&q=70',
    description: 'Gift card Amazon pagata in Pi al valore facciale (1 Pi = 0.05 EUR).',
    commissionRate: 0.6,
    href: 'pi://giftcard/amazon',
    countries: ALL,
    piCompliant: true,
    faceValueEur: 25,
    tags: ['pi', 'giftcard'],
  },
  {
    id: 'pi_giftcard_spotify',
    name: 'Gift Card in Pi · Spotify',
    category: 'gift_card_pi',
    image: 'https://images.unsplash.com/photo-1614680376593-902f74cf0d41?w=600&auto=format&fit=crop&q=70',
    description: 'Gift card Spotify pagata in Pi al valore facciale (1 Pi = 0.05 EUR).',
    commissionRate: 0.55,
    href: 'pi://giftcard/spotify',
    countries: ALL,
    piCompliant: true,
    faceValueEur: 10,
    tags: ['pi', 'giftcard'],
  },

  // ---- eSIM & Compagnie Telefoniche (crypto + referral) ----
  {
    id: 'airalo_esim',
    name: 'Airalo eSIM',
    category: 'esim',
    image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=600&auto=format&fit=crop&q=70',
    description: 'eSIM digitali per oltre 200 destinazioni, attivazione via QR.',
    commissionRate: 0.85,
    href: 'https://www.airalo.com/?ref=have2want',
    countries: ALL,
    piCompliant: false,
    tags: ['esim', 'travel'],
  },
  {
    id: 'bitrefill_esim',
    name: 'Bitrefill eSIM & Ricariche',
    category: 'esim',
    image: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=600&auto=format&fit=crop&q=70',
    description: 'eSIM e ricariche operatori locali pagabili in crypto.',
    commissionRate: 0.8,
    href: 'https://www.bitrefill.com/esim?ref=have2want',
    countries: ALL,
    piCompliant: false,
    tags: ['esim', 'topup'],
  },
  {
    id: 'tim_ricarica_it',
    name: 'TIM Ricarica',
    category: 'telecom',
    image: 'https://images.unsplash.com/photo-1601315109755-79698b45e7d1?w=600&auto=format&fit=crop&q=70',
    description: 'Ricarica TIM con referral partner (solo Italia).',
    commissionRate: 0.5,
    href: 'https://www.tim.it/ricarica?ref=have2want',
    countries: ['IT'],
    piCompliant: false,
    tags: ['telecom', 'it'],
  },
  {
    id: 'vodafone_topup_gb',
    name: 'Vodafone Top-Up',
    category: 'telecom',
    image: 'https://images.unsplash.com/photo-1573164713988-8665fc963095?w=600&auto=format&fit=crop&q=70',
    description: 'Ricarica Vodafone con referral partner (UK).',
    commissionRate: 0.48,
    href: 'https://www.vodafone.co.uk/topup?ref=have2want',
    countries: ['GB'],
    piCompliant: false,
    tags: ['telecom', 'gb'],
  },

  // ---- Hardware Wallet ----
  {
    id: 'ledger_wallet',
    name: 'Ledger Hardware Wallet',
    category: 'hardware_wallet',
    image: 'https://images.unsplash.com/photo-1516245834790-cd03d72c3722?w=600&auto=format&fit=crop&q=70',
    description: 'Portafoglio hardware Ledger per custodire crypto in sicurezza.',
    commissionRate: 0.9,
    href: 'https://shop.ledger.com/?ref=have2want',
    countries: ALL,
    piCompliant: false,
    tags: ['wallet', 'security'],
  },
  {
    id: 'trezor_wallet',
    name: 'Trezor Hardware Wallet',
    category: 'hardware_wallet',
    image: 'https://images.unsplash.com/photo-1640340434770-8f6ca6421c07?w=600&auto=format&fit=crop&q=70',
    description: 'Portafoglio hardware Trezor open-source per crypto.',
    commissionRate: 0.88,
    href: 'https://trezor.io/?ref=have2want',
    countries: ALL,
    piCompliant: false,
    tags: ['wallet', 'security'],
  },

  // ---- Offerte Partner con quota ----
  {
    id: 'partner_vpn',
    name: 'VPN Partner · Quota 30%',
    category: 'partner_offer',
    image: 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=600&auto=format&fit=crop&q=70',
    description: 'Abbonamento VPN con quota partner del 30% per ogni attivazione.',
    commissionRate: 0.3,
    href: 'https://example-partner.com/vpn?ref=have2want',
    countries: ALL,
    piCompliant: false,
    tags: ['partner', 'quota'],
  },
];

export interface AffiliateQuery {
  countryCode?: string | null;
  channel: AffiliateChannel;
  category?: AffiliateCategory | 'all';
  sortByCommission?: boolean;
}

/** Filtra le offerte per Paese + canale e le ordina per commissione. */
export function getAffiliateOffers(query: AffiliateQuery): AffiliateOffer[] {
  const country = (query.countryCode || 'GLOBAL').toUpperCase();
  let list = AFFILIATE_OFFERS.filter((o) => {
    if (query.channel === 'pi' && !o.piCompliant) return false;
    if (query.category && query.category !== 'all' && o.category !== query.category) return false;
    const inCountry = o.countries.includes('GLOBAL') || o.countries.includes(country);
    return inCountry;
  });
  if (query.sortByCommission !== false) {
    list = [...list].sort((a, b) => b.commissionRate - a.commissionRate);
  }
  return list;
}

/** Costruisce il link affiliato con subId (canale) senza duplicazioni. */
export function buildAffiliateLink(offer: AffiliateOffer, subId?: string | null): string {
  const base = offer.href || '';
  if (offer.category === 'gift_card_pi') return base; // nessun link esterno in Pi
  if (!subId) return base;
  try {
    const url = new URL(base);
    // Un solo subId: rispetta le regole anti-duplicazione
    url.searchParams.set('subId', subId);
    return url.toString();
  } catch {
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}subId=${encodeURIComponent(subId)}`;
  }
}

export function categoryLabel(c: AffiliateCategory): string {
  switch (c) {
    case 'gift_card_crypto': return 'Gift Card Crypto';
    case 'gift_card_pi': return 'Gift Card in Pi';
    case 'esim': return 'eSIM';
    case 'telecom': return 'Telecom';
    case 'hardware_wallet': return 'Hardware Wallet';
    case 'partner_offer': return 'Offerta Partner';
    default: return c;
  }
}

export function commissionLabel(rate: number): string {
  return `${Math.round(rate * 100)}%`;
}
