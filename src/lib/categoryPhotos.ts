// Foto dal web: una foto diversa per categoria e sotto-categoria.
// Le immagini delle categorie vivono in categories.ts (unica fonte); qui si
// aggiungono solo gli alias usati dalle produzioni Km 0 e i pool esterni.

import { REAL_CATEGORIES_MATRIX } from '@/categories';

import km0PromoPhoto from '@/assets/images/km0_promo_basket_1798238317152.jpg';
import km0OrtaggiPhoto from '@/assets/images/km0_ortaggi_verdure_1798238317961.jpg';
import km0FruttaPhoto from '@/assets/images/km0_frutta_stagione_1798238316647.jpg';
import km0CarnePhoto from '@/assets/images/km0_carne_salumi_1798275236138.jpg';
import km0PescatoPhoto from '@/assets/images/km0_pescato_locale_1798238319245.jpg';
import km0CrostaceiPhoto from '@/assets/images/km0_crostacei_molluschi_1798238319471.jpg';
import km0FormaggiPhoto from '@/assets/images/km0_formaggi_latticini_1798275236720.jpg';
import km0AllevamentoPhoto from '@/assets/images/km0_allevamento_apicoltura_1798238319893.jpg';
import km0OlioPhoto from '@/assets/images/km0_olio_conserve_1798275236905.jpg';
import km0PanePhoto from '@/assets/images/km0_pane_forno_1798275237970.jpg';

const FALLBACK_PHOTO =
  'https://images.unsplash.com/photo-1610832958506-aa56368176cf?w=600&auto=format&fit=crop&q=80';

const photos: Record<string, string> = {};
for (const category of REAL_CATEGORIES_MATRIX) {
  photos[category.key] = category.realImage;
  for (const sub of category.subcategories) {
    photos[sub.key] = sub.realImage;
  }
}

Object.assign(photos, {
  ORTOFRUTTA: km0OrtaggiPhoto,
  FRUTTA: km0FruttaPhoto,
  PESCHERIA: km0PescatoPhoto,
  CROSTACEI: km0CrostaceiPhoto,
  CASEIFICIO: km0FormaggiPhoto,
  MACELLERIA: km0CarnePhoto,
  MIELE_OLIO: km0AllevamentoPhoto,
  OLIO_CONSERVE: km0OlioPhoto,
  PANE: km0PanePhoto,
  OFFERTE_ZONA: km0PromoPhoto,
});

export const CATEGORY_PHOTOS = photos;

export function getCategoryPhoto(key?: string | null): string {
  if (!key) return FALLBACK_PHOTO;
  const direct = CATEGORY_PHOTOS[key];
  if (direct) return direct;
  const normalized = key.trim().toUpperCase().replace(/[\s-]+/g, '_');
  return CATEGORY_PHOTOS[normalized] || FALLBACK_PHOTO;
}

const u = (id: string, w = 600) =>
  `https://images.unsplash.com/${id}?w=${w}&auto=format&fit=crop&q=80`;

export const EXTERNAL_MARKET_PHOTOS: string[] = [
  u('photo-1542838132-92c53300491e'),
  u('photo-1441986300917-64674bd600d8'),
  u('photo-1483985988355-763728e1935b'),
  u('photo-1567401893414-76b7b1e5a7a5'),
  u('photo-1519567241046-7f570eee3ce6'),
  u('photo-1556742049-0cfed4f6a45d'),
  u('photo-1472851294608-062f824d29cc'),
  u('photo-1607082348824-0a96f2a4b9da'),
  u('photo-1563013544-824ae1b704d3'),
  u('photo-1523275335684-37898b6baf30'),
  u('photo-1586880244406-556ebe35f282'),
  u('photo-1498049794561-7780e7231661'),
];

export function pickPhoto(seed: string, pool: string[] = EXTERNAL_MARKET_PHOTOS): string {
  if (pool.length === 0) return FALLBACK_PHOTO;
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 1000003;
  }
  return pool[hash % pool.length];
}
