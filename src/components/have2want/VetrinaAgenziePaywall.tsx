// Aggiornato il: 2026-11-29
import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { getCountryAdPricingByType } from '@/lib/countryAdvertisingPricing';
import { calculateRealPiEquivalent } from '@/lib/piRealPriceService';
import { spendMerchantPiBalance } from '@/lib/communityRewardsService';

export default function VetrinaAgenziePaywall({ currentUser }) {
  const [acceptsPi, setAcceptsPi] = useState(false);
  const [shareLocation, setShareLocation] = useState(() => localStorage.getItem('h2w_share_location') === 'true');
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [durationTier, setDurationTier] = useState<'DAILY' | 'WEEKLY' | 'MONTHLY'>('DAILY');
  const [calculatedPricePi, setCalculatedPricePi] = useState(0);
  const [calculatedPriceUsdt, setCalculatedPriceUsdt] = useState(0);

  const [newLocandina, setNewLocandina] = useState({ titolo: '', agenzia: '', descrizione: '', location: '', tariffaPeriodo: 'DAILY' });
  const [locandine, setLocandine] = useState([]);

  // Calcolo prezzo in base al paese, durata e sconto Pi (50% se accettato)
  // Conversione Pi al cambio reale H24 via piRealPriceService
  useEffect(() => {
    const pricing = getCountryAdPricingByType(currentUser?.countryCode || currentUser?.country || 'GLOBAL', 'INTERNAL_LISTING_AD', durationTier, 0.2);
    let priceFiat = pricing.currentPriceUsdt;
    if (acceptsPi) {
      priceFiat = Math.max(0.1, Math.round(priceFiat * 0.5 * 100) / 100);
    }
    const piEquivalent = calculateRealPiEquivalent(priceFiat, 'USD');
    setCalculatedPricePi(piEquivalent.piAmount);
    setCalculatedPriceUsdt(priceFiat);
  }, [durationTier, acceptsPi]);

  useEffect(() => {
    localStorage.setItem('h2w_share_location', String(shareLocation));
  }, [shareLocation]);

  const handlePayAndPublish = async (e) => {
    e.preventDefault();
    if (!newLocandina.titolo.trim() || !newLocandina.location.trim()) {
      toast.error("Compila titolo e località");
      return;
    }
    const costPi = calculatedPricePi > 0 ? calculatedPricePi : 5;
    // Addebito prezzo calcolato dall'esercente/agenzia (zero punti, pagamento in Pi)
    const payment = spendMerchantPiBalance(costPi, `Vetrina Agenzie ${newLocandina.titolo} (${durationTier})`);
    if (!payment.success) {
      toast.error("Saldo Pi insufficiente per pubblicare la locandina.", {
        description: `Servono ${costPi} π. Saldo disponibile: ${payment.newBalance ?? 0} π.`,
      });
      return;
    }
    setLocandine([{ ...newLocandina, id: Date.now(), durationTier, acceptsPi, pricePi: costPi, priceUsdt: calculatedPriceUsdt, publishedAt: new Date().toISOString() }, ...locandine]);
    setShowUploadForm(false);
    toast.success("Locandina Agenzia pubblicata con successo!", {
      description: `Pagato ${costPi} π / $${calculatedPriceUsdt} USDT (${durationTier})${acceptsPi ? ' • Sconto 50% Pi applicato' : ''}`,
    });
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white p-4">
      <div className="flex justify-between items-center border-b border-slate-700 pb-4 mb-6">
        <div>
          <h1 className="text-2xl font-black text-rose-500">🏢 AREA COMMERCIALIZZAZIONE AGENZIE INTERINALI</h1>
          <p className="text-slate-400 text-xs">Pagina a pagamento separata. Stesse identiche tariffe e condizioni dei commercianti.</p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-700 text-xs font-bold cursor-pointer">
            📡 Georadar Sede:
            <input type="checkbox" checked={shareLocation} onChange={(e) => setShareLocation(e.target.checked)} className="sr-only peer" />
            <div className="w-8 h-4 bg-slate-600 rounded-full peer peer-checked:bg-emerald-500 relative after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:after:translate-x-full"></div>
          </label>
          <button onClick={() => setShowUploadForm(!showUploadForm)} className="bg-rose-500 text-white font-black px-4 py-2 rounded-xl text-xs uppercase">🏢 CREA LOCANDINA AGENZIA</button>
        </div>
      </div>

      {showUploadForm && (
        <form onSubmit={handlePayAndPublish} className="bg-slate-800 p-5 rounded-2xl border border-slate-700 mb-6 max-w-xl mx-auto space-y-4">
          <h3 className="text-sm font-black text-rose-400 uppercase">Generatore Locandine Sponsorizzate Agenzia</h3>
          <div className="grid grid-cols-2 gap-3 text-slate-900">
            <input type="text" placeholder="Titolo Annuncio Lavoro" required value={newLocandina.titolo} onChange={e => setNewLocandina({...newLocandina, titolo: e.target.value})} className="p-2 rounded-xl text-sm" />
            <input type="text" placeholder="Nome Agenzia Interinale" required value={newLocandina.agenzia} onChange={e => setNewLocandina({...newLocandina, agenzia: e.target.value})} className="p-2 rounded-xl text-sm" />
            <input type="text" placeholder="Ufficio / Città di selezione" required value={newLocandina.location} onChange={e => setNewLocandina({...newLocandina, location: e.target.value})} className="p-2 rounded-xl text-sm" />
            <select
              value={durationTier}
              onChange={e => setDurationTier(e.target.value)}
              className="p-2 rounded-xl text-sm"
            >
              <option value="DAILY">Abbonamento Giornaliero</option>
              <option value="WEEKLY">Abbonamento Settimanale</option>
              <option value="MONTHLY">Abbonamento Mensile</option>
            </select>
          </div>

          {calculatedPricePi > 0 && (
            <div className="flex items-center justify-between bg-slate-950 p-3 rounded-xl border border-slate-800 text-xs">
              <span className="font-bold text-zinc-300">Prezzo calcolato ({durationTier})</span>
              <span className="font-black text-rose-400">{calculatedPricePi} π ≈ ${calculatedPriceUsdt} USDT{acceptsPi ? ' • Sconto 50% Pi' : ''}</span>
            </div>
          )}

          <label className="flex items-center justify-between bg-slate-900/60 p-3 rounded-xl cursor-pointer">
            <span className="text-xs font-bold text-slate-300">🤝 Accetti Pi Coin? (Sconto 50% Tariffa)</span>
            <input type="checkbox" checked={acceptsPi} onChange={(e) => setAcceptsPi(e.target.checked)} className="bg-emerald-500" />
          </label>
          <button type="submit" className="bg-rose-500 text-white font-black px-4 py-2 rounded-xl text-xs uppercase">Paga {calculatedPricePi} π e Pubblica</button>
        </form>
      )}

      <div className="space-y-3">
        {locandine.map((loc) => (
          <div key={loc.id} className="bg-slate-800 p-4 rounded-xl border border-slate-700">
            <h3 className="font-bold text-white">{loc.titolo}</h3>
            <p className="text-slate-400 text-sm">{loc.agenzia} • {loc.location}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
