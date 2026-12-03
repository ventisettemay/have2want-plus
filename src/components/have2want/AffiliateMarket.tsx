// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// ============================================================================
// AffiliateMarket — MarketEsterni geo-localizzato, ordinato per commissione.
// Doppio canale: 'pi' (solo conformi Pi, gift card in Pi senza link crypto)
// e 'external' (partner esterni con subId del canale di arrivo).
// ============================================================================
import React, { useMemo } from 'react';
import { ExternalLink, Gift, ShieldCheck, Wallet, Smartphone, Store } from 'lucide-react';
import {
  getAffiliateOffers,
  buildAffiliateLink,
  categoryLabel,
  commissionLabel,
  piCostForFaceValue,
  PI_GIFT_CARD_RATE_EUR,
  AffiliateChannel,
  AffiliateOffer,
} from '@/config/affiliateConfig';

const CATEGORY_ICON: Record<string, React.ReactNode> = {
  gift_card_crypto: <Gift className="w-4 h-4" />,
  gift_card_pi: <Gift className="w-4 h-4" />,
  esim: <Smartphone className="w-4 h-4" />,
  telecom: <Smartphone className="w-4 h-4" />,
  hardware_wallet: <Wallet className="w-4 h-4" />,
  partner_offer: <Store className="w-4 h-4" />,
};

export interface AffiliateMarketProps {
  countryCode?: string | null;
  channel: AffiliateChannel;
  subId?: string | null;
}

const OfferCard: React.FC<{ offer: AffiliateOffer; channel: AffiliateChannel; subId?: string | null }> = ({ offer, channel, subId }) => {
  const href = buildAffiliateLink(offer, subId);
  const isPiGift = offer.category === 'gift_card_pi';
  const piCost = isPiGift && offer.faceValueEur ? piCostForFaceValue(offer.faceValueEur) : null;
  return (
    <div className="relative overflow-hidden rounded-2xl bg-amber-50 dark:bg-zinc-950 border border-amber-200 dark:border-zinc-800">
      <div className="relative h-28 w-full overflow-hidden">
        {offer.image && <img src={offer.image} alt="" loading="lazy" className="w-full h-full object-cover opacity-70" />}
        <div className="absolute inset-0 bg-gradient-to-t from-amber-50 dark:from-zinc-950 via-amber-50/40 dark:via-zinc-950/40 to-transparent" />
        <div className="absolute top-2 left-2 flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-black/60 backdrop-blur text-[9px] font-black uppercase tracking-wider text-white border border-white/20">
          {CATEGORY_ICON[offer.category]}
          <span>{categoryLabel(offer.category)}</span>
        </div>
        <div className="absolute top-2 right-2 px-1.5 py-0.5 rounded-full bg-emerald-500/20 backdrop-blur text-[9px] font-black text-emerald-300 border border-emerald-500/40">
          {commissionLabel(offer.commissionRate)}
        </div>
      </div>
      <div className="p-3 space-y-1.5">
        <div className="text-sm font-black text-gray-900 dark:text-white leading-tight">{offer.name}</div>
        <p className="text-[11px] text-amber-700 dark:text-zinc-400 line-clamp-2">{offer.description}</p>
        {isPiGift && piCost !== null && (
          <div className="flex items-center justify-between text-[10px] px-2 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30">
            <span className="text-amber-200">Valore facciale € {offer.faceValueEur}</span>
            <span className="font-black text-amber-300">{piCost} π</span>
          </div>
        )}
        {isPiGift ? (
          <div className="flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-300">
            <ShieldCheck className="w-3.5 h-3.5" /> Conforme Pi · 1 π = {PI_GIFT_CARD_RATE_EUR} EUR
          </div>
        ) : (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1 w-full px-2 py-1.5 rounded-lg bg-amber-100 dark:bg-white/10 hover:bg-amber-200 dark:hover:bg-white/20 text-amber-800 dark:text-white text-[11px] font-bold border border-amber-200 dark:border-white/20 cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Apri partner
          </a>
        )}
      </div>
    </div>
  );
};

export const AffiliateMarket: React.FC<AffiliateMarketProps> = ({ countryCode, channel, subId }) => {
  const offers = useMemo(
    () => getAffiliateOffers({ countryCode, channel, sortByCommission: true }),
    [countryCode, channel]
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1.5 text-[10px] uppercase font-black tracking-wider text-amber-700 dark:text-zinc-400">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
        <span>{channel === 'pi' ? 'Opzioni in Pi' : 'Partner selezionati'}</span>
      </div>
      {offers.length === 0 ? (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-zinc-950 border border-amber-200 dark:border-zinc-800 text-center text-xs text-amber-700 dark:text-zinc-400">
          Nessuna offerta disponibile per questo Paese nel canale selezionato.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {offers.map((o) => (
            <OfferCard key={o.id} offer={o} channel={channel} subId={subId} />
          ))}
        </div>
      )}
    </div>
  );
};

export default AffiliateMarket;