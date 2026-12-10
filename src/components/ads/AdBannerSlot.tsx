// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// ============================================================================
// AdBannerSlot.tsx — Spazi banner non invasivi collegati ai circuiti reali
// - Pi Ads: bridge pubblicitario Pi (rewarded / interstitial) quando disponibile.
// - H2W Ads: circuito interno di promozioni house (dati reali dell'app).
// - Supporto pubblicità a ricompensa (rewarded) per i passaggi di creazione.
// - Priorità: 1) SponsoredBusinesses attivi (spot commerciante), 2) Pi Ads, 3) H2W Ads fallback
// Nessuna integrazione finta: se Pi Ads non è disponibile si usa l'H2W Ads
// (promozione interna reale) come annuncio a ricompensa.
// ============================================================================
import React, { useState, useEffect, useCallback } from 'react';
import { Sparkles, Play, Gift, X, ShieldCheck, Store, Zap } from 'lucide-react';

export interface HousePromo {
  id: string;
  title: string;
  subtitle?: string;
  image?: string;
  href?: string;
  accent?: string;
}

export interface SponsoredBusiness {
  id: string;
  name: string;
  category: string;
  categoryLabel: string;
  description: string;
  promo: string;
  adHeadline?: string;
  city: string;
  region: string;
  countryCode: string;
  lat: number;
  lng: number;
  rating: number;
  reviewCount: number;
  badge: string;
  piAccepted: boolean;
  hasAd: boolean;
  isAd: boolean;
  image?: string;
  phone?: string;
  website?: string;
  hours?: string;
  voiceIntro?: string;
}

export const DEFAULT_HOUSE_PROMOS: HousePromo[] = [
  {
    id: 'h2w_publish',
    title: 'Pubblica in π su HAVE2WANT',
    subtitle: 'Cosa Hai → Cosa Cerchi · zero commissioni',
    image: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=400&auto=format&fit=crop&q=60',
    accent: '#00ff66',
  },
  {
    id: 'h2w_km0',
    title: 'Km 0 · Filiera corta',
    subtitle: 'Produttori locali vicino a te',
    image: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=400&auto=format&fit=crop&q=60',
    accent: '#10b981',
  },
  {
    id: 'h2w_pi',
    title: 'Economia Pi Network',
    subtitle: 'Scambi P2P senza banche',
    image: 'https://images.unsplash.com/photo-1516245834790-cd03d72c3722?w=400&auto=format&fit=crop&q=60',
    accent: '#f59e0b',
  },
];

function hasPiAds(): boolean {
  return typeof window !== 'undefined' && Boolean((window as any).Pi?.Ads);
}

/** Seleziona uno sponsoredBusiness casuale per lo spot */
function pickMerchantSpot(businesses: SponsoredBusiness[]): SponsoredBusiness | null {
  if (!Array.isArray(businesses) || businesses.length === 0) return null;
  // Filtra solo quelli con hasAd true
  const withAds = businesses.filter((b) => b.hasAd && b.isAd);
  const pool = withAds.length > 0 ? withAds : businesses;
  return pool[Math.floor(Math.random() * pool.length)];
}

export interface AdBannerSlotProps {
  placement: string;
  variant?: 'banner' | 'leaderboard' | 'inline';
  promos?: HousePromo[];
  className?: string;
  /** Mostra l'etichetta del circuito */
  showLabel?: boolean;
}

/**
 * Banner visivo non invasivo: card fotografica edge-to-edge con sfumature
 * morbide e pillola sovrapposta. Usa H2W Ads (house) e, se disponibili,
 * segnala la disponibilità Pi Ads.
 */
export const AdBannerSlot: React.FC<AdBannerSlotProps> = ({
  placement,
  variant = 'banner',
  promos = DEFAULT_HOUSE_PROMOS,
  className = '',
  showLabel = true,
}) => {
  const [index, setIndex] = useState(0);
  const [piAds, setPiAds] = useState(false);

  useEffect(() => {
    setPiAds(hasPiAds());
  }, []);

  useEffect(() => {
    if (promos.length <= 1) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % promos.length), 6000);
    return () => clearInterval(t);
  }, [promos.length]);

  const promo = promos[index % Math.max(promos.length, 1)] || DEFAULT_HOUSE_PROMOS[0];
  const height = variant === 'leaderboard' ? 'h-24' : variant === 'inline' ? 'h-20' : 'h-28';

  return (
    <div
      className={`relative w-full ${height} overflow-hidden rounded-2xl ${className}`}
      style={{ background: `linear-gradient(135deg, ${promo.accent || '#00ff66'}22, rgba(9,9,11,0.9))` }}
      data-ad-placement={placement}
    >
      {promo.image && (
        <img
          src={promo.image}
          alt=""
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover opacity-40"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent" />
      <div className="relative z-10 h-full flex flex-col justify-center px-4 max-w-[75%]">
        <div className="flex items-center gap-1.5 mb-0.5">
          {showLabel && (
            <span
              className="px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border"
              style={{ color: promo.accent || '#00ff66', borderColor: (promo.accent || '#00ff66') + '66' }}
            >
              {piAds ? 'Pi Ads' : 'H2W Ads'}
            </span>
          )}
          <span className="text-[9px] text-zinc-400 uppercase tracking-wider truncate">{placement}</span>
        </div>
        <div className="text-sm font-black text-white leading-tight line-clamp-2">{promo.title}</div>
        {promo.subtitle && <div className="text-[10px] text-zinc-300 truncate">{promo.subtitle}</div>}
      </div>
      {promo.href && (
        <a
          href={promo.href}
          target="_blank"
          rel="noopener noreferrer"
          className="absolute right-3 top-1/2 -translate-y-1/2 z-10 px-2.5 py-1 rounded-full text-[10px] font-bold bg-white/10 hover:bg-white/20 text-white border border-white/20 cursor-pointer"
        >
          Scopri
        </a>
      )}
    </div>
  );
};

export interface RewardedAdHandle {
  /** Mostra l'annuncio a ricompensa. Risolve true se il reward è stato concesso. */
  show: () => Promise<boolean>;
  /** JSX dell'overlay da renderizzare (H2W Ads fallback). */
  overlay: React.ReactNode;
  loading: boolean;
}

interface UseRewardedAdOptions {
  placement?: string;
  sponsoredBusinesses?: SponsoredBusiness[];
  /** Coordinate utente per filtrare commercianti vicini (opzionale) */
  userCoords?: { lat: number; lng: number } | null;
  /** Raggio km per commercianti vicini (default 50km) */
  proximityKm?: number;
}

/**
 * Hook per pubblicità a ricompensa con priorità:
 * 1. SponsoredBusiness attivi (spot commerciante interno con countdown)
 * 2. Pi Ads (bridge video rewarded)
 * 3. H2W Ads fallback (promozione interna house)
 */
export function useRewardedAd(options: UseRewardedAdOptions = {}): RewardedAdHandle {
  const { placement = 'rewarded', sponsoredBusinesses = [], userCoords = null, proximityKm = 50 } = options;
  const [loading, setLoading] = useState(false);
  const [overlay, setOverlay] = useState<React.ReactNode>(null);

  // Calcolo distanza Haversine per filtrare commercianti vicini
  const haversineKm = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLng = ((lng2 - lng1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
  };

  // Filtra commercianti vicini all'utente
  const getNearbyMerchants = (): SponsoredBusiness[] => {
    if (!userCoords) return Array.isArray(sponsoredBusinesses) ? sponsoredBusinesses : [];
    if (!Array.isArray(sponsoredBusinesses)) return [];
    return sponsoredBusinesses.filter((b) => {
      const dist = haversineKm(userCoords.lat, userCoords.lng, b.lat, b.lng);
      return dist <= proximityKm;
    });
  };

  const show = useCallback(async (): Promise<boolean> => {
    setLoading(true);
    try {
      // PRIORITÀ 1: SponsoredBusiness attivi (vicini all'utente se coordinate disponibili)
      const nearbyMerchants = getNearbyMerchants();
      const merchant = pickMerchantSpot(nearbyMerchants);

      if (merchant) {
        // Mostra spot commerciante con countdown 7s
        return await new Promise<boolean>((resolve) => {
          let remaining = 7;
          const renderMerchantSpot = () => {
            setOverlay(
              <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/95 backdrop-blur">
                <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-amber-500/40 bg-gradient-to-br from-amber-950/40 via-zinc-950 to-amber-950/40 shadow-2xl shadow-amber-500/10">
                  {merchant.image && (
                    <img
                      src={merchant.image}
                      alt=""
                      className="w-full h-40 object-cover opacity-50"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
                  <div className="relative z-10 p-5 space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/40">
                        Vetrina Sponsor
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-zinc-800 text-zinc-400 border border-zinc-700">
                        {placement}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-lg font-black text-white flex items-center gap-2">
                        <Store className="w-5 h-5 text-amber-400" />
                        {merchant.name}
                      </h3>
                      <p className="text-xs text-zinc-300 flex items-center gap-1">
                        <Zap className="w-3 h-3" />
                        {merchant.categoryLabel} · {merchant.city}, {merchant.region}
                      </p>
                      {merchant.adHeadline && <p className="text-sm text-amber-200 font-medium">"{merchant.adHeadline}"</p>}
                      <p className="text-xs text-zinc-400 line-clamp-2">{merchant.description}</p>
                    </div>
                    {merchant.promo && (
                      <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
                        🎁 {merchant.promo}
                      </div>
                    )}
                    <div className="flex items-center gap-2 pt-1">
                      <div className="flex-1 h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-500 transition-all"
                          style={{ width: `${((7 - remaining) / 7) * 100}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-mono text-amber-300">{remaining}s</span>
                    </div>
                    <p className="text-[9px] text-zinc-500 text-center">
                      Spot commerciante prioritario · Pi Ads per i successivi
                    </p>
                  </div>
                </div>
              </div>
            );
          };
          renderMerchantSpot();
          const tick = () => {
            remaining -= 1;
            if (remaining <= 0) {
              setOverlay(null);
              resolve(true);
              return;
            }
            renderMerchantSpot();
            setTimeout(tick, 1000);
          };
          setTimeout(tick, 1000);
        });
      }

      // PRIORITÀ 2: Pi Ads se disponibile
      if (hasPiAds()) {
        return await new Promise<boolean>((resolve) => {
          (window as any)?.Pi?.Ads?.showRewardedVideo({
            onReward: () => resolve(true),
            onClose: () => resolve(false),
            onError: () => resolve(false),
          });
        });
      }

      // PRIORITÀ 3: Fallback H2W Ads (promozione interna house)
      return await new Promise<boolean>((resolve) => {
        let remaining = 5;
        const promo = DEFAULT_HOUSE_PROMOS[Math.floor(Math.random() * DEFAULT_HOUSE_PROMOS.length)];
        const render = () => {
          setOverlay(
            <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/90 backdrop-blur">
              <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-950">
                {promo.image && (
                  <img src={promo.image} alt="" className="w-full h-40 object-cover opacity-60" />
                )}
                <div className="p-4 space-y-2">
                  <div className="flex items-center gap-1.5">
                    <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider text-emerald-300 border border-emerald-500/40">
                      H2W Ads
                    </span>
                    <span className="text-[9px] text-zinc-400 uppercase tracking-wider">{placement}</span>
                  </div>
                  <div className="text-base font-black text-white">{promo.title}</div>
                  {promo.subtitle && <div className="text-xs text-zinc-300">{promo.subtitle}</div>}
                  <div className="flex items-center gap-2 pt-1">
                    <div className="flex-1 h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 transition-all"
                        style={{ width: `${((5 - remaining) / 5) * 100}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-mono text-emerald-300">{remaining}s</span>
                  </div>
                </div>
              </div>
            </div>
          );
        };
        render();
        const tick = () => {
          remaining -= 1;
          if (remaining <= 0) {
            setOverlay(null);
            resolve(true);
            return;
          }
          render();
          setTimeout(tick, 1000);
        };
        setTimeout(tick, 1000);
      });
    } finally {
      setLoading(false);
    }
  }, [placement, sponsoredBusinesses, userCoords, proximityKm]);

  return { show, overlay, loading };
}

export default AdBannerSlot;