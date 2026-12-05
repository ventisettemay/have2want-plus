// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
import React from 'react';
import { Info, Shield, AlertCircle } from 'lucide-react';

// [H2W-1.1] HUB PUBBLICITÀ — NESSUNA ricompensa in punti per la visualizzazione di annunci.
// La logica di accumulo punti e la conversione 1000 pt = 1π legata agli ads è stata rimossa.
// La pubblicazione annunci resta completamente gratuita (zero deduzioni punti).
// Nota: Pi Ads SDK non è ufficialmente documentato nella Pi Network SDK pubblica.
// L'integrazione Pi Ads resta DISABILITATA fino a conferma ufficiale da Pi Network.

export default function AdRewardHub() {
  return (
    <div className="flex flex-col gap-4 p-5 sm:p-6 bg-[#0f172a] text-slate-100 rounded-2xl border border-slate-700/80 shadow-2xl w-full max-w-md mx-auto">
      {/* Intestazione */}
      <div className="flex justify-between items-center bg-[#1e293b] p-4 rounded-xl border border-slate-700">
        <div>
          <div className="flex items-center gap-1.5 text-emerald-400 font-black text-sm uppercase tracking-wider">
            <Shield className="w-4 h-4" />
            <span>HUB PUBBLICITÀ & INSERZIONI</span>
          </div>
          <p className="text-[11px] text-slate-300 mt-0.5">
            Spazio informativo · Nessuna ricompensa in punti
          </p>
        </div>
      </div>

      {/* Spiegazione trasparente */}
      <div className="bg-emerald-950/30 border border-emerald-500/30 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-emerald-200">
        <Info className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-emerald-300">Pubblicazione sempre gratuita</p>
          <p className="text-[11px] text-emerald-200/80 leading-relaxed">
            Pubblicare annunci non costa punti. La visualizzazione di pubblicità non genera punti
            né conversioni in Pi Network.
          </p>
        </div>
      </div>

      {/* Avviso Pi Ads disabilitati */}
      <div className="p-3.5 rounded-xl bg-amber-950/30 border border-amber-500/40 flex items-start gap-2.5 text-xs text-amber-200">
        <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <div className="text-xs text-amber-200 leading-relaxed">
          <b>Pi Ads SDK disabilitato</b>: Il Pi Network Ads SDK non è ufficialmente documentato nella
          SDK pubblica Pi Network. L&apos;integrazione rewarded video/interstitial è disabilitata per
          evitare integrazioni ipotetiche. Nessun accredito alternativo simulato.
        </div>
      </div>
    </div>
  );
}