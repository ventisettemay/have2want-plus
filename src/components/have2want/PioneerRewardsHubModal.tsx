import React, { useState, useEffect } from 'react';
import {
  Coins,
  ShieldCheck,
  PlayCircle,
  PlusCircle,
  CheckCircle2,
  Clock,
  AlertCircle,
  ExternalLink,
  Sparkles,
  X,
  Flame,
  Wallet,
  Store,
  ArrowRight,
  Award
} from 'lucide-react';
import { toast } from 'sonner';
import {
  getPioneerRewardsState,
  awardPoints,
  pointsToPi,
  piToPoints,
  spendPoints,
  addMerchantPiCredit,
  REWARDS_CONFIG,
  PioneerRewardsState
} from '@/lib/communityRewardsService';

interface PioneerRewardsHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenCreateListing?: () => void;
}

export const PioneerRewardsHubModal: React.FC<PioneerRewardsHubModalProps> = ({
  isOpen,
  onClose,
  onOpenCreateListing
}) => {
  const [rewardsState, setRewardsState] = useState<PioneerRewardsState>(getPioneerRewardsState);
  const [isWatchingAd, setIsWatchingAd] = useState(false);
  const [adCountdown, setAdCountdown] = useState(5);
  const [merchantTopUpPi, setMerchantTopUpPi] = useState<number>(20);
  const [activeTab, setActiveTab] = useState<'earn' | 'history'>('earn');

  useEffect(() => {
    if (isOpen) {
      setRewardsState(getPioneerRewardsState());
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const currentPiValue = pointsToPi(rewardsState.pointsBalance);
  // Ricarica il credito esercente convertendo Punti Comunitari (1.000 punti = 1 π)
  const handleMerchantTopUp = () => {
    const amount = Number(merchantTopUpPi);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error('Inserisci un importo valido in π.');
      return;
    }
    const costPoints = piToPoints(amount);
    const spent = spendPoints(costPoints, `Ricarica credito esercente (${amount} π)`);
    if (!spent.success) {
      toast.error('Punti Comunitari insufficienti', {
        description: `Servono ${costPoints} punti per ricaricare ${amount} π.`,
      });
      return;
    }
    const newBalance = addMerchantPiCredit(amount);
    setRewardsState(getPioneerRewardsState());
    toast.success(`Credito esercente ricaricato: +${amount} π`, {
      description: `Nuovo saldo esercente: ${newBalance.toFixed(2)} π`,
    });
  };

  // Gestione visione sponsor rapido (Pi Ads / Video Sponsor)
  const handleWatchQuickAd = () => {
    setIsWatchingAd(true);
    setAdCountdown(4);

    const interval = setInterval(() => {
      setAdCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setIsWatchingAd(false);
          const result = awardPoints('QUICK_SPONSOR_AD');
          if (result.success) {
            setRewardsState(getPioneerRewardsState());
            toast.success('🎉 Sponsor completato!', {
              description: `Hai guadagnato +${result.pointsEarned} Punti Comunitari (~${pointsToPi(result.pointsEarned)} π).`,
            });
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-2xl bg-zinc-950 border border-amber-500/40 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] text-white">
        
        {/* HEADER DEDICATO PI NETWORK */}
        <div className="px-5 py-4 bg-gradient-to-r from-amber-500/20 via-zinc-900 to-zinc-950 border-b border-amber-500/30 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 via-amber-500 to-yellow-600 flex items-center justify-center text-zinc-950 font-black text-xl shadow-lg shadow-amber-500/30">
              π
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-black text-white">Hub Punti Comunitari</h2>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 text-[10px] font-bold flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> Non-Custodial
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                Trasforma il tuo valore reale comunitario in credito e servizi
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl bg-zinc-900 text-zinc-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* CARD PRINCIPALE: SALDO PUNTI & PROGRESSIONE VERSO SOGLIA MINIMA 0.50 π */}
        <div className="p-5 bg-zinc-900/60 border-b border-zinc-800/80 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-wider text-amber-400 font-bold">
                Saldo Punti Comunitari Accumulati
              </span>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-3xl font-black text-white font-mono">{rewardsState.pointsBalance}</span>
                <span className="text-sm font-bold text-zinc-400">Punti</span>
                <span className="text-xs text-zinc-500 font-mono">≈</span>
                <span className="text-lg font-black text-amber-300 font-mono">{currentPiValue.toFixed(4)} π</span>
              </div>
            </div>

          </div>
        </div>

        {/* CREDITO ESERCENTE: ricarica per abbonamenti e vetrine pubblicitarie */}
        <div className="px-5 py-4 bg-zinc-950/80 border-b border-zinc-800/80">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5">
                <Store className="w-4 h-4 text-emerald-400" />
                <span className="text-[11px] font-black uppercase tracking-wider text-emerald-300">Credito Esercente</span>
              </div>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-xl font-black text-white font-mono">{rewardsState.merchantPiBalance.toFixed(2)} π</span>
                <span className="text-[10px] text-zinc-500">plafond per abbonamenti e vetrine sponsorizzate</span>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={1}
                step={1}
                value={merchantTopUpPi}
                onChange={(e) => setMerchantTopUpPi(Number(e.target.value))}
                className="w-20 px-2 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-white text-xs font-mono focus:outline-none focus:border-emerald-500"
                aria-label="Importo ricarica esercente in Pi"
              />
              <span className="text-xs font-bold text-zinc-400">π</span>
              <button
                type="button"
                onClick={handleMerchantTopUp}
                className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black cursor-pointer transition-all"
                title={`Costo: ${piToPoints(merchantTopUpPi)} Punti Comunitari`}
              >
                Ricarica
              </button>
            </div>
          </div>
          <p className="text-[10px] text-zinc-500 mt-1">
            Conversione 1.000 Punti = 1 π. Il credito esercente alimenta abbonamenti, vetrine e servizi a pagamento.
          </p>
        </div>

        {/* TAB NAVIGATION */}
        <div className="flex border-b border-zinc-800 bg-zinc-950 px-5 gap-2 text-xs font-bold pt-2">
          <button
            onClick={() => setActiveTab('earn')}
            className={`pb-2.5 px-3 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'earn'
                ? 'border-amber-400 text-amber-300 font-black'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Flame className="w-4 h-4" />
            <span>Guadagna Punti</span>
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`pb-2.5 px-3 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'history'
                ? 'border-amber-400 text-amber-300 font-black'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>Registro ({rewardsState.history.length})</span>
          </button>
        </div>

        {/* CONTENUTO TAB */}
        <div className="p-5 flex-1 overflow-y-auto space-y-4 text-xs leading-relaxed">
          
          {/* TAB 2: GUADAGNA PUNTI (ANNUNCI REALI CON VALORE MAGGIORATO & SPONSOR ISTANTANEI) */}
          {activeTab === 'earn' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-zinc-900 border border-zinc-800 text-zinc-300">
                <h3 className="font-black text-white text-xs mb-1 flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-[#00ff66]" />
                  <span>Modello Economico Bilanciato ed Etico</span>
                </h3>
                <p className="text-zinc-400 leading-relaxed">
                  Per garantire la sostenibilità dei Pi distribuiti, gli <strong>annunci reali sul territorio</strong> ricevono il punteggio più alto, mentre le micro-azioni assegnano frazioni calibrate.
                </p>
              </div>

              {/* Box 1: Annunci Reali (Alto Valore) */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-950/40 via-zinc-900 to-zinc-900 border border-emerald-500/40 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
                      <PlusCircle className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="font-black text-white text-xs">Pubblica Annuncio Reale P2P</h4>
                      <p className="text-[10px] text-emerald-300 font-bold">Premio massimo sul valore effettivo</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 font-mono font-black text-xs">
                    +120 Punti (~0.12 π)
                  </span>
                </div>
                <p className="text-zinc-400 text-[11px]">
                  Inserisci un bene o servizio autentico con foto, descrizione accurata e geolocalizzazione sul territorio.
                </p>
                {onOpenCreateListing && (
                  <button
                    onClick={() => {
                      onClose();
                      onOpenCreateListing();
                    }}
                    className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                  >
                    <span>Crea Annuncio Reale Adesso</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Box 2: Sponsor Istantaneo / Pi Ads Video (Valore Calibrato) */}
              <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
                      <PlayCircle className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="font-black text-white text-xs">Sponsor Istantaneo Partner (Pi Ads)</h4>
                      <p className="text-[10px] text-zinc-400">Micro-ricompensa sostenibile</p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-lg bg-zinc-800 text-amber-300 font-mono font-bold text-xs">
                    +{REWARDS_CONFIG.EARN_RATES.QUICK_SPONSOR_AD} Punti (~0.004 π)
                  </span>
                </div>
                <p className="text-zinc-400 text-[11px]">
                  Guarda un annuncio sponsorizzato rapido di pochi secondi per sostenere l'ecosistema e alimentare il tuo saldo punti.
                </p>

                {isWatchingAd ? (
                  <div className="p-4 rounded-xl bg-zinc-950 border border-amber-500/50 text-center space-y-2">
                    <div className="text-xs text-amber-300 font-bold animate-pulse">
                      📺 Visualizzazione Sponsor in corso...
                    </div>
                    <div className="text-2xl font-black text-white font-mono">{adCountdown}s</div>
                    <p className="text-[10px] text-zinc-500">I punti verranno accreditati automaticamente</p>
                  </div>
                ) : (
                  <button
                    onClick={handleWatchQuickAd}
                    className="w-full py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                  >
                    <PlayCircle className="w-3.5 h-3.5" />
                    <span>Guarda Sponsor Rapido (+{REWARDS_CONFIG.EARN_RATES.QUICK_SPONSOR_AD} Punti)</span>
                  </button>
                )}
              </div>

              {/* Box 3: Scambio Reale Concluso (Premio Record) */}
              <div className="p-3.5 rounded-2xl bg-zinc-900/60 border border-zinc-800 flex items-center justify-between">
                <div>
                  <h4 className="font-black text-white text-xs">Stretta di Mano Digitale & Scambio Concluso</h4>
                  <p className="text-[10px] text-zinc-400">Conferma l'incontro e la chiusura positiva dello scambio</p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-teal-500/20 text-teal-300 font-mono font-black text-xs shrink-0">
                  +250 Punti (~0.25 π)
                </span>
              </div>
            </div>
          )}

          {/* TAB 3: REGISTRO STORICO TRANSAZIONI */}
          {activeTab === 'history' && (
            <div className="space-y-2">
              {rewardsState.history.length === 0 ? (
                <div className="p-8 text-center text-zinc-500">Nessuna transazione registrata finora.</div>
              ) : (
                rewardsState.history.map((tx) => (
                  <div
                    key={tx.id}
                    className="p-3 rounded-xl bg-zinc-900/70 border border-zinc-800/80 flex items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <div className="font-bold text-white text-xs flex items-center gap-1.5">
                        <span className={tx.pointsDelta > 0 ? 'text-emerald-400 font-mono' : 'text-rose-400 font-mono'}>
                          {tx.pointsDelta > 0 ? `+${tx.pointsDelta}` : tx.pointsDelta} Punti
                        </span>
                        <span className="text-zinc-400 font-normal">({tx.description})</span>
                      </div>
                      <div className="text-[10px] text-zinc-500 font-mono">
                        {new Date(tx.timestamp).toLocaleString()} {tx.txHash && `• Hash: ${tx.txHash.substring(0, 16)}...`}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold ${
                        tx.type === 'WITHDRAW_PI' ? 'bg-amber-400/20 text-amber-300' : 'bg-zinc-800 text-zinc-300'
                      }`}>
                        {tx.type === 'WITHDRAW_PI' ? 'PRELIEVO PI' : 'ACCREDITO'}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

        </div>

        {/* FOOTER */}
        <div className="px-5 py-3.5 bg-zinc-950 border-t border-zinc-800 flex items-center justify-between text-[11px] text-zinc-400">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            <span>Pi Network Sandbox / Testnet Connesso</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-bold cursor-pointer transition-colors"
          >
            Chiudi
          </button>
        </div>

      </div>
    </div>
  );
};
