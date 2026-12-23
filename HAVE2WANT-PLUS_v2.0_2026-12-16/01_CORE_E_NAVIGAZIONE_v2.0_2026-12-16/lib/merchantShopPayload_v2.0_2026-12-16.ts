// Payload della scheda esercente gratuita: nessun campo pubblicitario.
// La campagna resta un passo separato e facoltativo che aggiorna lo stesso documento.

import { buildShopId } from './shopIdentity';

export const MERCHANT_CATEGORY_LABELS: Record<string, string> = {
  artigianato: 'Artigianato & Servizi',
  ristorazione: 'Ristorazione & Bar',
  bio_agricoltura: 'Prodotti Bio & KM0',
  tecnologia: 'Informatica',
  ospitalita: 'Ospitalità & B&B',
};

export function categoryLabelFor(category: string): string {
  return MERCHANT_CATEGORY_LABELS[String(category || '').trim()] || 'Artigianato & Servizi';
}

export interface MerchantShopInput {
  uid: string;
  name: string;
  category: string;
  city?: string;
  region?: string;
  countryCode?: string;
  lat: number;
  lng: number;
  description: string;
  hours?: string;
  phone?: string;
  website?: string;
}

export function buildMerchantShopPayload(input: MerchantShopInput): Record<string, any> | null {
  const id = buildShopId(input?.uid || '');
  const name = String(input?.name || '').trim();
  const description = String(input?.description || '').trim();
  if (!id || !name || name.length > 200 || !description) return null;
  if (!Number.isFinite(input?.lat) || !Number.isFinite(input?.lng)) return null;

  const payload: Record<string, any> = {
    id,
    name,
    category: String(input.category || 'artigianato'),
    categoryLabel: categoryLabelFor(input.category),
    city: String(input.city || '').trim(),
    region: String(input.region || '').trim(),
    countryCode: String(input.countryCode || 'GLOBAL'),
    lat: input.lat,
    lng: input.lng,
    description,
    hours: String(input.hours || '').trim(),
    phone: String(input.phone || '').trim(),
    website: String(input.website || '').trim(),
    badge: 'Pi Merchant',
    rating: null,
    reviewCount: 0,
    piAccepted: true,
    p2pDirectWallet: true,
    hasAd: false,
    isAd: false,
  };

  Object.keys(payload).forEach((key) => {
    if (payload[key] === '') delete payload[key];
  });
  return payload;
}
