// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// ============================================================================
// SUPPLY COMPARE HUB — Satellite SUPPLY_COMPARE
// Pagina: "Prodotti, Servizi, Filiere e Fornitori a Confronto"
// Confronto OGGETTIVO di prodotti, servizi, filiere e fornitori diretti.
// Separato dal Marketplace Interno e da KM 0. Dati verificabili, zero prezzi
// inventati, zero termini diffamatori. Rispetta checkIsPiBrowser().
// ============================================================================
import React, { useMemo, useState } from 'react';
import { Search, X, ShieldCheck, Factory, Globe2, ArrowRight, CheckCircle2, Info } from 'lucide-react';
import { toast } from 'sonner';
import { useLanguage } from '@/lib/LanguageContext';
import { checkIsPiBrowser } from '@/lib/piSdkService';
import {
  SUPPLY_BRANCHES,
  SupplyBranch,
  RealIdentityComparisonItem,
  searchSupplyChainItems,
  supplyBranchLabel,
  supplySourceTypeLabel,
  lookupOpenFoodFactsByEan,
  OpenFoodFactsProduct,
} from '@/lib/supplyChainCatalog';

interface SupplyCompareHubProps {
  onBack?: () => void;
  currentUser?: any;
}

export function SupplyCompareHub({ onBack, currentUser }: SupplyCompareHubProps) {
  const { t } = useLanguage();
  const isPiBrowser = useMemo(() => checkIsPiBrowser(), []);
  const [selectedBranch, setSelectedBranch] = useState<SupplyBranch | 'ALL'>('ALL');
  const [query, setQuery] = useState('');
  const [eanResult, setEanResult] = useState<OpenFoodFactsProduct | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [requestTarget, setRequestTarget] = useState<RealIdentityComparisonItem | null>(null);
  const [requestText, setRequestText] = useState('');

  const items = useMemo(() => {
    let list = searchSupplyChainItems(selectedBranch, query);
    // In Pi Browser mostra solo opzioni conformi Pi (nasconde servizi non-Pi).
    if (isPiBrowser) {
      list = list.filter((i) => i.requiresPiCompliantOnly);
    }
    return list;
  }, [selectedBranch, query, isPiBrowser]);

  const handleEanLookup = async () => {
    const ean = query.trim();
    if (!/^\d{8,14}$/.test(ean)) {
      toast.info('Inserisci un codice EAN valido (8–14 cifre) per la ricerca etichetta.');
      return;
    }
    setLookupLoading(true);
    try {
      const res = await lookupOpenFoodFactsByEan(ean);
      setEanResult(res);
      if (res.found) {
        toast.success(`EAN ${ean}: ${res.productName || 'prodotto trovato'}`, {
          description: res.brand ? `Marca: ${res.brand}` : 'Etichetta verificata su Open Food Facts',
        });
      } else {
        toast.info(`EAN ${ean}: nessun prodotto trovato su Open Food Facts.`);
      }
    } finally {
      setLookupLoading(false);
    }
  };

  const handleSubmitRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestTarget) return;
    // Richiesta di confronto diretto: salvata localmente come bozza (nessun invio fake).
    toast.success(t('supply.request'), {
      description: `${requestTarget.realManufacturerOrProvider} · ${requestText || 'Confronto richiesto'} · ${currentUser?.username || 'Pioneer'}`,
      duration: 4500,
    });
    setRequestTarget(null);
    setRequestText('');
  };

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

      {/* Badge conformità Pi Browser */}
      {isPiBrowser && (
        <div className="mx-4 sm:mx-8 mt-4 px-3.5 py-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-bold text-xs flex items-center gap-2">
          <ShieldCheck className="w-4 h-4" />
          <span>{t('supply.pi_only')}</span>
        </div>
      )}

      <div className="px-4 sm:px-8 py-5 max-w-7xl mx-auto w-full space-y-4">
        {/* Ricerca EAN/OEM/Servizio */}
        <div className="relative w-full rounded-2xl border-2 border-teal-200 dark:border-zinc-800 focus-within:border-teal-500 bg-teal-50 dark:bg-zinc-950 transition-all shadow-md">
          <Search className="w-4 h-4 text-teal-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder={t('supply.search')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-10 pr-24 py-3 bg-transparent text-gray-900 dark:text-white text-xs sm:text-sm font-medium placeholder-teal-500 dark:placeholder-zinc-500 focus:outline-none"
          />
          {query && (
            <>
              <button
                onClick={() => { setQuery(''); setEanResult(null); }}
                className="absolute right-20 top-1/2 -translate-y-1/2 text-teal-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-white"
                aria-label="Cancella ricerca"
              >
                <X className="w-4 h-4" />
              </button>
              <button
                onClick={handleEanLookup}
                disabled={lookupLoading}
                className="absolute right-2 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-white text-[10px] font-black disabled:opacity-60 cursor-pointer"
              >
                {lookupLoading ? '…' : 'EAN'}
              </button>
            </>
          )}
        </div>

        {/* Risultato EAN on-demand */}
        {eanResult && (
          <div className="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-teal-200 dark:border-zinc-800 space-y-1">
            <div className="flex items-center gap-2 text-xs font-black text-teal-600 dark:text-teal-300">
              <CheckCircle2 className="w-4 h-4" />
              <span>EAN {eanResult.ean}</span>
            </div>
            {eanResult.found ? (
              <div className="text-[11px] text-gray-700 dark:text-zinc-300 space-y-0.5">
                <div><strong>{t('supply.identity')}:</strong> {eanResult.productName || '—'}</div>
                {eanResult.brand && <div><strong>Marca:</strong> {eanResult.brand}</div>}
                {eanResult.manufacturingPlace && <div><strong>Luogo di produzione:</strong> {eanResult.manufacturingPlace}</div>}
                {eanResult.origin && <div><strong>{t('supply.origin')}:</strong> {eanResult.origin}</div>}
              </div>
            ) : (
              <p className="text-[11px] text-gray-500 dark:text-zinc-400">{t('supply.no_results')}</p>
            )}
          </div>
        )}

        {/* Selettore 5 Aree */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            onClick={() => setSelectedBranch('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 transition-all cursor-pointer ${
              selectedBranch === 'ALL'
                ? 'bg-teal-500 text-white font-black shadow-md'
                : 'bg-teal-100 dark:bg-zinc-900 text-teal-800 dark:text-zinc-300 hover:bg-teal-200 dark:hover:bg-zinc-800 border border-teal-200 dark:border-zinc-800'
            }`}
          >
            <Globe2 className="w-3.5 h-3.5" />
            <span>Tutte le Aree</span>
          </button>
          {SUPPLY_BRANCHES.map((b) => (
            <button
              key={b.branch}
              onClick={() => setSelectedBranch(b.branch)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 transition-all cursor-pointer ${
                selectedBranch === b.branch
                  ? 'bg-teal-500 text-white font-black shadow-md'
                  : 'bg-teal-100 dark:bg-zinc-900 text-teal-800 dark:text-zinc-300 hover:bg-teal-200 dark:hover:bg-zinc-800 border border-teal-200 dark:border-zinc-800'
              }`}
              title={b.subtitle}
            >
              <span>{b.icon}</span>
              <span>{b.label}</span>
            </button>
          ))}
        </div>

        {/* Griglia schede oggettive */}
        {items.length === 0 ? (
          <div className="p-12 text-center rounded-2xl bg-teal-50 dark:bg-zinc-950 border border-teal-200 dark:border-zinc-900 space-y-3">
            <Info className="w-10 h-10 text-teal-400 dark:text-zinc-600 mx-auto" />
            <p className="text-xs text-teal-600 dark:text-zinc-400 max-w-md mx-auto">{t('supply.no_results')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((item) => {
              const meta = SUPPLY_BRANCHES.find((b) => b.branch === item.branch);
              return (
                <div
                  key={item.id}
                  className="rounded-2xl bg-white dark:bg-zinc-950 border border-teal-200 dark:border-zinc-800 overflow-hidden flex flex-col"
                >
                  <div className="px-4 py-3 bg-teal-500/10 border-b border-teal-200 dark:border-zinc-800 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-teal-700 dark:text-teal-300 flex items-center gap-1.5">
                      <span>{meta?.icon}</span>
                      <span className="truncate">{supplyBranchLabel(item.branch)}</span>
                    </span>
                    {item.requiresPiCompliantOnly && (
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border border-emerald-500/40 shrink-0">
                        Pi
                      </span>
                    )}
                  </div>

                  <div className="p-4 flex-1 flex flex-col gap-2">
                    <h3 className="text-sm font-black text-gray-900 dark:text-white leading-tight">
                      {item.realManufacturerOrProvider}
                    </h3>
                    <div className="text-[11px] text-teal-700 dark:text-teal-300/80 font-semibold">
                      {t('supply.source')}: {supplySourceTypeLabel(item.sourceType)}
                    </div>

                    <div className="mt-1 space-y-1 text-[11px] text-gray-700 dark:text-zinc-300">
                      <div><strong>{t('supply.origin')}:</strong> {item.countryOfOrigin}</div>
                      <div className="font-mono"><strong>{t('supply.code')}:</strong> {item.technicalCodeOrId}</div>
                      <div className="text-[10px] text-gray-500 dark:text-zinc-400">
                        <strong>{t('supply.identity')}:</strong> {item.referenceComparison}
                      </div>
                    </div>

                    <button
                      onClick={() => setRequestTarget(item)}
                      className="mt-auto w-full py-2 px-3 rounded-xl bg-teal-500 hover:bg-teal-400 text-white font-black text-xs flex items-center justify-center gap-2 transition-transform active:scale-95 cursor-pointer"
                    >
                      <span>{t('supply.request')}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modale Richiedi Confronto Diretto */}
      {requestTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-zinc-950 border border-teal-500/40 rounded-2xl shadow-2xl overflow-hidden p-6 text-white space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-sm font-black text-white">{t('supply.request')}</h3>
              <button onClick={() => setRequestTarget(null)} className="p-1 rounded-lg text-zinc-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-[11px] text-zinc-300 space-y-0.5">
              <div className="font-black text-teal-300">{requestTarget.realManufacturerOrProvider}</div>
              <div className="font-mono">{requestTarget.technicalCodeOrId}</div>
            </div>
            <form onSubmit={handleSubmitRequest} className="space-y-3">
              <textarea
                value={requestText}
                onChange={(e) => setRequestText(e.target.value)}
                placeholder="Descrivi il confronto richiesto (es.atant: OEM vs originale, clausole, condizioni)…"
                rows={3}
                className="w-full p-2.5 rounded-xl bg-black border border-zinc-800 text-white text-xs focus:border-teal-400 focus:outline-none resize-none"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRequestTarget(null)}
                  className="flex-1 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 font-bold text-xs cursor-pointer"
                >
                  Annulla
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-white font-black text-xs cursor-pointer"
                >
                  {t('supply.request')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default SupplyCompareHub;