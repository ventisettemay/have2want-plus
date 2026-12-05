// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
import React from 'react';
import { Megaphone, ExternalLink, Sparkles } from 'lucide-react';

interface TerritorialAdBannerProps {
  onOpenRewardsHub?: () => void;
  variant?: 'feed_inline' | 'top_strip' | 'compact';
}

// [H2W-1.1] La visualizzazione di annunci pubblicitari NON genera più punti/ricompense.
// Il banner resta uno spazio sponsor informative: nessun awardPoints, nessuna conversione 1000 pt = 1π.
export const TerritorialAdBanner: React.FC<TerritorialAdBannerProps> = ({
  onOpenRewardsHub,
  variant = 'feed_inline'
}) => {
  if (variant === 'top_strip') {
    return (
      <div className="w-full bg-gradient-to-r from-amber-950/40 via-zinc-950 to-amber-950/40 border-b border-amber-500/30 px-3 py-1.5 flex items-center justify-between text-xs text-amber-200">
        <div className="flex items-center gap-2 truncate">
          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-[9px] font-bold uppercase">
            Sponsor
          </span>
          <span className="truncate text-[11px]">
            Spazio sponsor territoriale HAVE2WANT · La pubblicazione annunci è sempre gratuita.
          </span>
        </div>
        {onOpenRewardsHub && (
          <button
            onClick={onOpenRewardsHub}
            className="ml-2 px-2.5 py-0.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-300 font-bold text-[10px] shrink-0 cursor-pointer transition-all flex items-center gap-1"
          >
            <span>Apri Hub Pi</span>
            <Sparkles className="w-3 h-3 text-amber-400" />
          </button>
        )}
      </div>
    );
  }

  // Variant default: feed_inline (card pulita nel feed)
  return (
    <div className="p-4 rounded-2xl bg-gradient-to-r from-zinc-900/90 via-amber-950/20 to-zinc-900/90 border border-amber-500/30 space-y-2.5 my-2 shadow-lg">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 font-mono text-[10px] font-black uppercase tracking-wider border border-amber-500/30">
            Spazio Sponsor Territoriale & Pi Network
          </span>
        </div>
        {onOpenRewardsHub && (
          <button
            onClick={onOpenRewardsHub}
            className="text-[11px] font-bold text-amber-400 hover:text-amber-300 underline cursor-pointer flex items-center gap-1"
          >
            <span>Gestisci Wallet Pi</span>
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h4 className="text-xs font-black text-white flex items-center gap-1.5">
            <Megaphone className="w-3.5 h-3.5 text-amber-400" />
            <span>Supporta l'Ecosistema P2P</span>
          </h4>
          <p className="text-[11px] text-zinc-400 leading-relaxed">
            Pubblicare annunci è gratuito. I compensi reali generati da ActionFlow e collaborazioni
            restano trasferibili sul tuo <strong>Pi Wallet esterno</strong>.
          </p>
        </div>

        {onOpenRewardsHub && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onOpenRewardsHub}
              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-zinc-950 font-black text-xs transition-all cursor-pointer flex items-center gap-1.5 shadow-md shadow-amber-500/20"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Apri Wallet Pi</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};