// Aggiornato il: 2026-11-29
import React, { useState, useEffect } from 'react';
import VideoChatModal from './VideoChatModal';
import { toast } from 'sonner';
import { X, Sprout, Navigation, Plus, Video, MessageCircle, MapPin } from 'lucide-react';
import { getCountryAdPricingByType } from '@/lib/countryAdvertisingPricing';
import { getCachedPiMarketData, calculateRealPiEquivalent } from '@/lib/piRealPriceService';
import { spendMerchantPiBalance } from '@/lib/communityRewardsService';

interface VetrinaKmZeroProps {
  currentUser?: any;
  onOpenChat?: (merchantId: string) => void;
  isOpen?: boolean;
  onClose?: () => void;
  onTriggerHandshake?: (listing: any) => void;
  onNavigateToProduct?: (product: any) => void;
}

export default function VetrinaKmZero({
  currentUser,
  onOpenChat,
  isOpen = true,
  onClose,
  onTriggerHandshake,
  onNavigateToProduct
}: VetrinaKmZeroProps) {
  if (!isOpen) return null;

  const [acceptsPi, setAcceptsPi] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [shareLocation, setShareLocation] = useState(() => localStorage.getItem('h2w_share_location') === 'true');
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [selectedVideoProduct, setSelectedVideoProduct] = useState<any>(null);
  const [durationTier, setDurationTier] = useState<'DAILY' | 'WEEKLY' | 'MONTHLY'>('DAILY');
  const [calculatedPricePi, setCalculatedPricePi] = useState(0);
  const [calculatedPriceUsdt, setCalculatedPriceUsdt] = useState(0);

  const [newProduct, setNewProduct] = useState({
    name: '',
    description: '',
    imageUrl: '',
    category: 'ORTOFRUTTA',
    location: '',
    pricePi: ''
  });

  const [products, setProducts] = useState<any[]>([
    {
      id: 1,
      name: "Arance Rosse di Sicilia IGP",
      description: "Raccolte direttamente dal campo al mattino, non trattate con buccia edibile, ideali per spremute.",
      imageUrl: "https://images.unsplash.com/photo-1611080626919-7cf5a9dbab5b?w=600&auto=format&fit=crop&q=80",
      category: "ORTOFRUTTA",
      location: "Lentini (SR)",
      lat: 37.2841,
      lng: 15.0003,
      pricePi: 0.8,
      merchantId: "m_orto",
      isDemo: true,
    },
    {
      id: 2,
      name: "Pescato Locale del Giorno",
      description: "Sbarcato al porto canale all'alba. Consegna immediata al banco ittico di prossimità per i residenti.",
      imageUrl: "https://images.unsplash.com/photo-1534948216015-843149f72be3?w=600&auto=format&fit=crop&q=80",
      category: "PESCHERIA",
      location: "Porto di Mazara del Vallo",
      lat: 37.6500,
      lng: 12.5900,
      pricePi: 2.5,
      merchantId: "m_porto",
      isDemo: true,
    },
    {
      id: 3,
      name: "Caciocavallo Ragusano DOP di Masseria",
      description: "Formaggio tipico a pasta filata prodotto con latte intero crudo di mucche al pascolo naturale.",
      imageUrl: "https://images.unsplash.com/photo-1486297678162-eb2a19b0a32d?w=600&auto=format&fit=crop&q=80",
      category: "CASEIFICIO",
      location: "Ragusa",
      lat: 36.9269,
      lng: 14.7255,
      pricePi: 1.8,
      merchantId: "m_casaro",
      isDemo: true,
    }
  ]);

  useEffect(() => {
    localStorage.setItem('h2w_share_location', String(shareLocation));
  }, [shareLocation]);

  // Calcolo prezzo in base al paese, durata e sconto Pi (50% se accettato)
  // Conversione Pi al cambio reale H24 via piRealPriceService
  useEffect(() => {
    const pricing = getCountryAdPricingByType(currentUser?.countryCode || currentUser?.country || 'GLOBAL', 'INTERNAL_LISTING_AD', durationTier, 0.2);
    let priceFiat = pricing.currentPriceUsdt; // valore reale di mercato in valuta locale
    if (acceptsPi) {
      priceFiat = Math.max(0.1, Math.round(priceFiat * 0.5 * 100) / 100); // Sconto 50% per pagamenti in Pi
    }
    const piEquivalent = calculateRealPiEquivalent(priceFiat, 'USD');
    setCalculatedPricePi(piEquivalent.piAmount);
    setCalculatedPriceUsdt(priceFiat);
  }, [durationTier, acceptsPi]);

  const handlePayAndPublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProduct.name.trim() || !newProduct.location.trim()) {
      toast.error("Compila nome prodotto e località");
      return;
    }
    const costPi = calculatedPricePi > 0 ? calculatedPricePi : 5;
    // Addebito prezzo calcolato dall'esercente (zero punti, pagamento in Pi)
    const payment = spendMerchantPiBalance(costPi, `Vetrina Km0 ${newProduct.name} (${durationTier})`);
    if (!payment.success) {
      toast.error("Saldo Pi insufficiente per pubblicare la locandina.", {
        description: `Servono ${costPi} π. Saldo disponibile: ${payment.newBalance ?? 0} π.`,
      });
      return;
    }
    const productToAdd = {
      ...newProduct,
      id: Date.now(),
      pricePi: costPi,
      priceUsdt: calculatedPriceUsdt,
      durationTier,
      acceptsPi,
      merchantId: currentUser?.id || "m_local",
      publishedAt: new Date().toISOString()
    };
    setProducts([productToAdd, ...products]);
    setShowUploadForm(false);
    setIsSubscribed(true);
    toast.success("Locandina pubblicata con successo!", {
      description: `Pagato ${costPi} π / $${calculatedPriceUsdt} USDT (${durationTier})${acceptsPi ? ' • Sconto 50% Pi applicato' : ''}`,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl max-h-[92vh] rounded-2xl bg-zinc-950 border border-zinc-800 shadow-2xl flex flex-col text-white overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-zinc-800 bg-zinc-950 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-950/80 border border-emerald-500/40 text-emerald-400 flex items-center justify-center">
              <Sprout className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-white">
                  FILIERA AGRICOLA LOCALE (KM 0)
                </h2>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-950 text-emerald-400 border border-emerald-800">
                  SENTINEL-2
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                Vendita diretta dal produttore: ortofrutta, cascine e produzioni agricole del territorio
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowUploadForm(!showUploadForm)}
              className="px-3 py-1.5 rounded-xl text-xs font-black bg-[#00ff66] hover:bg-[#00e65c] text-black flex items-center gap-1.5 cursor-pointer transition-all shrink-0"
            >
              <Plus className="w-3.5 h-3.5 stroke-[3]" />
              <span className="hidden sm:inline">Nuova Produzione</span>
            </button>
            {onClose && (
              <button
                onClick={onClose}
                className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors cursor-pointer border border-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Corpo scorrevole */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {showUploadForm && (
            <form onSubmit={handlePayAndPublish} className="bg-zinc-900 p-4 sm:p-5 rounded-2xl border border-zinc-800 space-y-4">
              <h3 className="text-sm font-black text-[#00ff66] uppercase">
                Inserisci Locandina di Vendita Diretta dal Produttore
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-white">
                <input
                  type="text"
                  placeholder="Nome Prodotto o Raccolto"
                  required
                  value={newProduct.name}
                  onChange={e => setNewProduct({...newProduct, name: e.target.value})}
                  className="p-2.5 rounded-xl text-sm bg-zinc-950 border border-zinc-700 focus:outline-none focus:border-[#00ff66]"
                />
                <select
                  value={newProduct.category}
                  onChange={e => setNewProduct({...newProduct, category: e.target.value})}
                  className="p-2.5 rounded-xl text-sm bg-zinc-950 border border-zinc-700 text-white focus:outline-none focus:border-[#00ff66]"
                >
                  <option value="ORTOFRUTTA">🥦 Ortofrutta Diretta dal Campo</option>
                  <option value="PESCHERIA">🐟 Pescato Locale di Banchina</option>
                  <option value="CASEIFICIO">🧀 Formaggi e Latticini di Masseria</option>
                  <option value="MACELLERIA">🥩 Macelleria Tradizionale & Allevamenti</option>
                  <option value="MIELE_OLIO">🍯 Miele, Olio e Conserve Artigianali</option>
                </select>
                <input
                  type="text"
                  placeholder="Località / Comune del fondo agricolo"
                  required
                  value={newProduct.location}
                  onChange={e => setNewProduct({...newProduct, location: e.target.value})}
                  className="p-2.5 rounded-xl text-sm bg-zinc-950 border border-zinc-700 focus:outline-none focus:border-[#00ff66]"
                />
                <input
                  type="number"
                  placeholder="Prezzo al pubblico (π)"
                  required
                  value={newProduct.pricePi}
                  onChange={e => setNewProduct({...newProduct, pricePi: e.target.value})}
                  className="p-2.5 rounded-xl text-sm bg-zinc-950 border border-zinc-700 focus:outline-none focus:border-[#00ff66]"
                />
                <select
                  value={durationTier}
                  onChange={e => setDurationTier(e.target.value)}
                  className="p-2.5 rounded-xl text-sm bg-zinc-950 border border-zinc-700 text-white focus:outline-none focus:border-[#00ff66]"
                >
                  <option value="DAILY">Durata: Giornaliero</option>
                  <option value="WEEKLY">Durata: Settimanale</option>
                  <option value="MONTHLY">Durata: Mensile</option>
                </select>
              </div>

              {calculatedPricePi > 0 && (
                <div className="flex items-center justify-between bg-zinc-950 p-3 rounded-xl border border-zinc-800 text-xs">
                  <span className="font-bold text-zinc-300">Prezzo calcolato ({durationTier})</span>
                  <span className="font-black text-[#00ff66]">{calculatedPricePi} π ≈ ${calculatedPriceUsdt} USDT{acceptsPi ? ' • Sconto 50% Pi' : ''}</span>
                </div>
              )}

              <div className="flex items-center justify-between bg-zinc-950 p-3 rounded-xl border border-zinc-800 text-xs">
                <span className="font-bold text-zinc-300">Accetti pagamenti diretti in Pi Network? (Tariffa agevolata)</span>
                <input
                  type="checkbox"
                  checked={acceptsPi}
                  onChange={(e) => setAcceptsPi(e.target.checked)}
                  className="w-4 h-4 accent-[#00ff66] cursor-pointer"
                />
              </div>

              <div className="flex justify-end gap-2 text-xs font-bold pt-2">
                <button
                  type="button"
                  onClick={() => setShowUploadForm(false)}
                  className="px-4 py-2 rounded-xl bg-zinc-800 text-zinc-300 hover:text-white cursor-pointer"
                >
                  Annulla
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#00ff66] text-black font-black uppercase cursor-pointer hover:bg-[#00e65c]"
                >
                  Paga {calculatedPricePi} π e Pubblica
                </button>
              </div>
            </form>
          )}

          {/* Griglia Prodotti a Km 0 */}
          <div className="grid grid-cols-1 gap-3">
            {products.map(product => (
              <div
                key={product.id}
                className="bg-zinc-900 border border-zinc-800 hover:border-zinc-700 p-4 rounded-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 transition-colors"
              >
                <div className="flex items-start sm:items-center gap-3">
                  {product.imageUrl ? (
                    <img
                      src={product.imageUrl}
                      alt={product.name}
                      className="w-14 h-14 rounded-xl object-cover border border-emerald-500/30 shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-emerald-950/60 border border-emerald-500/30 flex items-center justify-center text-xl shrink-0">
                      🌱
                    </div>
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-black text-white text-sm sm:text-base">{product.name}</h4>
                      {product.isDemo && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-zinc-800 text-amber-300 border border-amber-500/30">
                          Esempio Dimostrativo
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-400 mt-0.5">{product.description}</p>
                    <div className="flex items-center gap-2 text-[11px] text-[#00ff66] mt-1 font-mono">
                      <MapPin className="w-3 h-3 text-[#00ff66]" />
                      <span>{product.location} • Categoria: {product.category}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end pt-2 sm:pt-0 border-t sm:border-t-0 border-zinc-800">
                  <div className="text-right">
                    <span className="text-base sm:text-lg font-black text-white">{product.pricePi} π</span>
                    <span className="text-[10px] text-zinc-400 block">Prezzo diretto</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => onOpenChat && onOpenChat(product.merchantId)}
                      className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-zinc-200 cursor-pointer flex items-center gap-1"
                      title="Contatta il produttore"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Contatta</span>
                    </button>
                    <button
                      onClick={() => setSelectedVideoProduct(product)}
                      className="px-2.5 py-1.5 rounded-lg bg-sky-950 hover:bg-sky-900 border border-sky-800 text-sky-400 text-xs font-bold cursor-pointer flex items-center gap-1"
                      title="Ispezione video del fondo agricolo"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Video Live</span>
                    </button>
                    <button
                      onClick={() => {
                        if (typeof product.lat === 'number' && typeof product.lng === 'number') {
                          if (onNavigateToProduct) {
                            onNavigateToProduct(product);
                          } else {
                            window.open(
                              `https://www.openstreetmap.org/directions?to=${product.lat},${product.lng}`,
                              '_blank',
                              'noopener,noreferrer'
                            );
                          }
                          toast.info(`Percorso per il ritiro di ${product.name} a ${product.location}`);
                        } else {
                          toast.info(`Coordinate non disponibili per ${product.name}: contatta il produttore per il ritiro.`);
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-[#00ff66] hover:bg-[#00e65c] text-black text-xs font-black cursor-pointer flex items-center gap-1"
                      title="Calcola percorso per il ritiro diretto sul posto"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>Ritiro Km 0</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {selectedVideoProduct && (
          <VideoChatModal
            currentUserId={currentUser?.id || "u1"}
            listingId={`km0_${selectedVideoProduct.id}`}
            onClose={() => setSelectedVideoProduct(null)}
          />
        )}
      </div>
    </div>
  );
}
