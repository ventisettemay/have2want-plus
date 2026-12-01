// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// ============================================================================
// AdBannerSlot.tsx — Spazi banner non invasivi collegati ai circuiti reali
// - Pi Ads: window.Pi.Ads (rewarded / interstitial) quando disponibile.
// - H2W Ads: circuito interno di promozioni house (dati reali dell'app).
// - Supporto pubblicità a ricompensa (rewarded) per i passaggi di creazione.
// Nessuna integrazione finta: se Pi Ads non è disponibile si usa l'H2W Ads
// (promozione interna reale) come annuncio a ricompensa.
// ============================================================================
import React, { useState, useEffect, useCallback } from 'react';
import { Sparkles, Play, Gift, X, ShieldCheck } from 'lucide-react';

export interface HousePromo {
  id: string;
  title: string;
  subtitle?: string;
  image?: string;
  href?: string;
  accent?: string;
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

/**
 * Hook per pubblicità a ricompensa.
 * - Se Pi Ads disponibile: showRewardedVideo.
 * - Altrimenti: overlay H2W Ads (promozione interna) con countdown, poi reward.
 */
export function useRewardedAd(placement = 'rewarded'): RewardedAdHandle {
  const [loading, setLoading] = useState(false);
  const [overlay, setOverlay] = useState<React.ReactNode>(null);

  const show = useCallback(async (): Promise<boolean> => {
    setLoading(true);
    try {
      if (hasPiAds()) {
        return await new Promise<boolean>((resolve) => {
          (window as any).Pi.Ads.showRewardedVideo({
            onReward: () => resolve(true),
            onClose: () => resolve(false),
            onError: () => resolve(false),
          });
        });
      }
      // Fallback H2W Ads: overlay promozionale con countdown 5s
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
  }, [placement]);

  return { show, overlay, loading };
};

export default AdBannerSlot;