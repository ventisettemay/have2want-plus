export const PI_GIFT_CARD_RATE_EUR = 0.05;

export interface AffiliateOffer {
  id: string;
  name: string;
  commissionRate: number;
  piCompliant: boolean;
  category: string;
  countryCode: string;
  url?: string;
}

export const AFFILIATE_OFFERS: AffiliateOffer[] = [
  { id: 'tim_ricarica_it', name: 'TIM Ricarica', commissionRate: 0.1, piCompliant: false, category: 'telecom', countryCode: 'IT', url: 'https://example.com/tim?subId={subId}' },
  { id: 'ledger_wallet', name: 'Ledger Wallet', commissionRate: 0.05, piCompliant: false, category: 'crypto', countryCode: 'GLOBAL', url: 'https://example.com/ledger?subId={subId}' },
  { id: 'pi_giftcard_amazon', name: 'Pi Gift Card Amazon', commissionRate: 0.08, piCompliant: true, category: 'gift_card_pi', countryCode: 'GLOBAL' },
];

export function piCostForFaceValue(faceValue: number): number {
  if (!Number.isFinite(faceValue) || faceValue <= 0) return 0;
  return Math.round(faceValue / PI_GIFT_CARD_RATE_EUR);
}

export interface GetAffiliateOffersOptions {
  countryCode?: string;
  channel?: 'external' | 'pi' | string;
}

export function getAffiliateOffers(opts: GetAffiliateOffersOptions = {}): AffiliateOffer[] {
  const code = (opts.countryCode || 'GLOBAL').toUpperCase();
  const channel = opts.channel || 'external';
  let list = AFFILIATE_OFFERS.filter((o) => o.countryCode === code || o.countryCode === 'GLOBAL');
  if (channel === 'pi') {
    list = list.filter((o) => o.piCompliant && o.category === 'gift_card_pi');
  }
  return [...list].sort((a, b) => b.commissionRate - a.commissionRate);
}

export function buildAffiliateLink(offer: AffiliateOffer, subId: string): string {
  if (offer.id === 'pi_giftcard_amazon') return 'pi://giftcard/amazon';
  const base = offer.url || '';
  if (base.includes('subId=')) {
    // avoid duplicate subId
    return base.replace(/subId=[^&]*/g, 'subId=' + subId);
  }
  const sep = base.includes('?') ? '&' : '?';
  return base + sep + 'subId=' + subId;
}
