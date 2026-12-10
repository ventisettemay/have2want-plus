// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// ============================================================================
// SUPPLY COMPARE HUB — Satellite SUPPLY_COMPARE
// Pagina: "Prodotti, Servizi, Filiere e Fornitori a Confronto"
// Interfaccia a 2 LIVELLI sulle 10 Voci Essenziali + 7 Canali Incrociati On-Demand.
// Dati oggettivi/verificabili, zero prezzi inventati, zero termini diffamatori.
// Dicitura di tutela sempre visibile. Rispetta checkIsPiBrowser().
// ============================================================================
import React, { useMemo, useState } from 'react';
import { Search, X, ShieldCheck, Factory, ArrowLeft, ArrowRight, CheckCircle2, Info, AlertTriangle, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useLanguage } from '@/lib/LanguageContext';
import { checkIsPiBrowser } from '@/lib/piSdkService';
import {
  ESSENTIAL_ITEMS,
  EssentialItem,
  SUPPLY_CHANNELS,
  CrossChannelResult,
  ChannelStatus,
  runCrossChannelVerification,
} from '@/lib/supplyChainCatalog';

interface SupplyCompareHubProps {
  onBack?: () => void;
  currentUser?: any;
}

const STATUS_LABEL: Record<ChannelStatus, string> = {
  verified: 'Verified',
  reference: 'Reference',
  info_only: 'Info',
  unavailable: 'N/A',
  not_applicable: '—',
};

const STATUS_CLASS: Record<ChannelStatus, string> = {
  verified: 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border-emerald-500/40',
  reference: 'bg-sky-500/20 text-sky-600 dark:text-sky-300 border-sky-500/40',
  info_only: 'bg-amber-500/20 text-amber-600 dark:text-amber-300 border-amber-500/40',
  unavailable: 'bg-zinc-500/20 text-zinc-500 dark:text-zinc-400 border-zinc-500/40',
  not_applicable: 'bg-zinc-100 text-zinc-400 border-zinc-200 dark:bg-zinc-900 dark:border-zinc-800',
};

export function SupplyCompareHub({ onBack, currentUser }: SupplyCompareHubProps) {
  const { t } = useLanguage();
  const isPiBrowser = useMemo(() => checkIsPiBrowser(), []);
  const [activeItem, setActiveItem] = useState<EssentialItem | null>(null);
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<CrossChannelResult | null>(null);
  const [loading, setLoading] = useState(false);

  const runVerification = async (item: EssentialItem, q: string) => {
    setLoading(true);
    try {
      const res = await runCrossChannelVerification(item, q);
      setResult(res);
      if (res.verifiedCount === 0) {
        toast.info(t('supply.no_results'));
      }
    } catch {
      toast.error('Errore durante la verifica dei canali.');
    } finally {
      setLoading(false);
    }
  };

  const handleItemClick = (item: EssentialItem) => {
    setActiveItem(item);
    setResult(null);
    if (query.trim()) {
      void runVerification(item, query);
    }
  };

  const handleBackToAll = () => {
    setActiveItem(null);
    setResult(null);
  };

  const handleVerify = () => {
    if (!activeItem) return;
    if (!query.trim()) {
      toast.info(t('supply.search'));
      return;
    }
    void runVerification(activeItem, query);
  };

  const handleRequest = (item: EssentialItem) => {
    toast.success(t('supply.request'), {
      description: `${t(item.labelKey)} · ${query || '—'} · ${currentUser?.username || 'Pioneer'}`,
      duration: 4500,
    });
  };

  const live = result?.live;

  return (
    <div className="w-full min-h-screen bg-teal-50 dark:bg-teal-950/20 text-gray-900 dark:text-white flex flex-col">
      {/* Header */}
      <div className="px-4 sm:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 border-b border-teal-200 dark:border-teal-900/50">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="w-11 h-11 rounded-2xl bg-teal-500/20 border border-teal-400/50 flex items-center justify-center shrink-0">
            <Factory className="w-5 h-5 text-teal-500 dark:text-teal-300" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-black flex items-center gap-2 leading-tight">
              <span>{t('supply.title')}</span>
            </h1>
            <p className="text-[11px] sm:text-xs text-teal-700 dark:text-teal-300/80">
              {t('supply.subtitle')}
            </p>
          </div>
        </div>
        {onBack && (
          <button
            onClick={onBack}
            className="w-full sm:w-auto px-3.5 py-2 rounded-xl bg-teal-100 dark:bg-zinc-900 hover:bg-teal-200 dark:hover:bg-zinc-800 border border-teal-300 dark:border-zinc-700 text-teal-700 dark:text-teal-300 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>{t('nav.back')}</span>
          </button>
        )}
      </div>

      {/* Dicitura di tutela — SEMPRE VISIBILE */}
      <div className="mx-4 sm:mx-8 mt-4 px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-500/40 text-amber-800 dark:text-amber-200 text-[11px] leading-relaxed flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        <span>{t('supply.disclaimer')}</span>
      </div>

      {/* Badge conformità Pi Browser */}
      {isPiBrowser && (
        <div className="mx-4 sm:mx-8 mt-3 px-3.5 py-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-bold text-xs flex items-center gap-2">
          <ShieldCheck className="w-4 h-4" />
          <span>{t('supply.pi_only')}</span>
        </div>
      )}

      <div className="px-4 sm:px-8 py-5 max-w-7xl mx-auto w-full space-y-4">
        {/* ======= LIVELLO 1: 10 bottoni-etichetta puri + barra centrale ======= */}
        {!activeItem && (
          <>
            <div className="relative w-full rounded-2xl border-2 border-teal-200 dark:border-zinc-800 focus-within:border-teal-500 bg-teal-50 dark:bg-zinc-950 transition-all shadow-md">
              <Search className="w-4 h-4 text-teal-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder={t('supply.search')}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full pl-10 pr-10 py-3 bg-transparent text-gray-900 dark:text-white text-xs sm:text-sm font-medium placeholder-teal-500 dark:placeholder-zinc-500 focus:outline-none"
              />
              {query && (
                <button
                  onClick={() => setQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-teal-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-white"
                  aria-label="Cancella ricerca"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {ESSENTIAL_ITEMS.map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleItemClick(item)}
                  className="flex flex-col items-center justify-center gap-2 p-4 rounded-2xl bg-white dark:bg-zinc-950 border border-teal-200 dark:border-zinc-800 hover:border-teal-400 dark:hover:border-teal-500 hover:shadow-lg transition-all cursor-pointer active:scale-95"
                >
                  <span className="text-2xl">{item.icon}</span>
                  <span className="text-[11px] sm:text-xs font-black text-gray-900 dark:text-white text-center leading-tight">
                    {t(item.labelKey)}
                  </span>
                  <span
                    className={`text-[8px] font-black px-1.5 py-0.5 rounded-full border ${
                      item.isInfoOnly
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30'
                        : 'bg-teal-500/15 text-teal-600 dark:text-teal-300 border-teal-500/30'
                    }`}
                  >
                    {item.isInfoOnly ? t('supply.info_only') : t('supply.big_expense')}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}

        {/* ======= LIVELLO 2: dettaglio voce + risultati 7 canali ======= */}
        {activeItem && (
          <div className="space-y-4">
            <button
              onClick={handleBackToAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-100 dark:bg-zinc-900 hover:bg-teal-200 dark:hover:bg-zinc-800 border border-teal-300 dark:border-zinc-700 text-teal-700 dark:text-teal-300 font-black text-xs cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t('supply.all_items')}</span>
            </button>

            {/* Titolo voce + badge tipo */}
            <div className="flex items-center gap-3">
              <span className="text-3xl">{activeItem.icon}</span>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-black leading-tight">{t(activeItem.labelKey)}</h2>
                <span
                  className={`inline-block mt-0.5 text-[9px] font-black px-2 py-0.5 rounded-full border ${
                    activeItem.isInfoOnly
                      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30'
                      : 'bg-teal-500/15 text-teal-600 dark:text-teal-300 border-teal-500/30'
                  }`}
                >
                  {activeItem.isInfoOnly ? t('supply.info_only') : t('supply.big_expense')}
                </span>
              </div>
            </div>

            {/* Barra di ricerca + Verifica */}
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1 rounded-2xl border-2 border-teal-200 dark:border-zinc-800 focus-within:border-teal-500 bg-teal-50 dark:bg-zinc-950 transition-all">
                <Search className="w-4 h-4 text-teal-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder={t('supply.search')}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleVerify(); }}
                  className="w-full pl-10 pr-10 py-3 bg-transparent text-gray-900 dark:text-white text-xs sm:text-sm font-medium placeholder-teal-500 dark:placeholder-zinc-500 focus:outline-none"
                />
                {query && (
                  <button
                    onClick={() => setQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-teal-500 dark:text-zinc-400"
                    aria-label="Cancella ricerca"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                onClick={handleVerify}
                disabled={loading}
                className="px-4 py-3 rounded-2xl bg-teal-500 hover:bg-teal-400 text-white font-black text-xs flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                <span>{t('supply.verify')}</span>
              </button>
            </div>

            {/* Contatore canali + etichette interne */}
            {result && (
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-3 py-1.5 rounded-xl bg-teal-500 text-white font-black text-xs">
                  {t('supply.channels_verified', { n: result.verifiedCount })}
                </span>
                {result.channels
                  .filter((c) => c.status !== 'not_applicable')
                  .map((c) => (
                    <span
                      key={c.id}
                      className={`px-2 py-1 rounded-lg text-[9px] font-bold border ${STATUS_CLASS[c.status]}`}
                    >
                      {t(`supply.ch.${c.id}`)}
                    </span>
                  ))}
              </div>
            )}

            {/* Live data summary */}
            {live && (
              <div className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-teal-200 dark:border-zinc-800 space-y-1">
                <div className="flex items-center gap-2 text-xs font-black text-teal-600 dark:text-teal-300">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{t('supply.identity')}</span>
                </div>
                <div className="text-[11px] text-gray-700 dark:text-zinc-300 space-y-0.5">
                  {'productName' in live && live.productName && (
                    <div><strong>Prodotto:</strong> {live.productName}</div>
                  )}
                  {'brandName' in live && live.brandName && (
                    <div><strong>Brand:</strong> {live.brandName}</div>
                  )}
                  {'genericName' in live && live.genericName && (
                    <div><strong>Principio attivo:</strong> {live.genericName}</div>
                  )}
                  {'brand' in live && live.brand && (
                    <div><strong>Marca:</strong> {live.brand}</div>
                  )}
                  {'manufacturer' in live && live.manufacturer && (
                    <div><strong>Fabbricante:</strong> {live.manufacturer}</div>
                  )}
                  {'manufacturingPlace' in live && live.manufacturingPlace && (
                    <div><strong>Luogo di produzione:</strong> {live.manufacturingPlace}</div>
                  )}
                </div>
              </div>
            )}

            {/* Griglia risultati 7 canali */}
            {result && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {SUPPLY_CHANNELS.map((ch) => {
                  const v = result.channels.find((c) => c.id === ch.id);
                  const status = v?.status || 'not_applicable';
                  return (
                    <div
                      key={ch.id}
                      className={`rounded-2xl border p-3.5 flex flex-col gap-1.5 ${
                        status === 'not_applicable'
                          ? 'bg-zinc-50 dark:bg-zinc-900/40 border-zinc-200 dark:border-zinc-800 opacity-70'
                          : 'bg-white dark:bg-zinc-950 border-teal-200 dark:border-zinc-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-gray-900 dark:text-white leading-tight">
                          {t(`supply.ch.${ch.id}`)}
                        </span>
                        <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full border shrink-0 ${STATUS_CLASS[status]}`}>
                          {status === 'not_applicable' ? '—' : STATUS_LABEL[status]}
                        </span>
                      </div>
                      <p className="text-[10px] text-gray-500 dark:text-zinc-400 leading-snug">
                        {v?.detail || ch.description}
                      </p>
                      {ch.isInfoOnly && (
                        <span className="text-[8px] font-black text-amber-600 dark:text-amber-300 uppercase tracking-wider">
                          {t('supply.info_only')}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Richiedi Confronto Diretto */}
            <button
              onClick={() => handleRequest(activeItem)}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-white font-black text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{t('supply.request')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {isPiBrowser && activeItem.id === 'BANKING_CARDS' && (
              <div className="px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[11px] flex items-center gap-2">
                <Info className="w-4 h-4" />
                <span>{t('supply.pi_only')}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default SupplyCompareHub;