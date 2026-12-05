// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
import React, { useState, useMemo } from 'react';
import {
  Search,
  ExternalLink,
  ShoppingBag,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Truck,
  Repeat,
  Wallet,
  CheckCircle2,
  X,
  SlidersHorizontal,
  Star,
  Settings,
  Briefcase,
  Handshake,
  MapPin,
  Map
} from 'lucide-react';
import { toast } from 'sonner';
import {
  GlobalProduct,
  searchGlobalProducts,
  getPartnerWalletConfig,
  savePartnerWalletConfig,
  buildMonetizedProductUrl,
  PartnerWalletConfig,
  isValidWalletAddress,
  getWalletAddressError,
} from '@/lib/globalProductsCatalog';
import { HaveWantListing, PioneerUser, RealCategoryKey, RealSubcategoryKey } from '@/types';
import { calculateRealPiEquivalent, getCachedPiRealPrice } from '@/lib/piRealPriceService';
import { checkIsPiBrowser } from '@/lib/piSdkService';

interface GlobalMarketplaceViewProps {
  onBack?: () => void;
  onAddWantListing?: (listing: HaveWantListing) => void;
  currentUser?: PioneerUser;
}

export function GlobalMarketplaceView({
  onBack,
  onAddWantListing,
  currentUser
}: GlobalMarketplaceViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [internalTab, setInternalTab] = useState<'PRODOTTI' | 'BARATTO' | 'LAVORO' | 'PUNTI_SICURI'>('PRODOTTI');
  const [proximityPreference, setProximityPreference] = useState<'NEAR_YOU' | 'COMMUNITY' | 'EVERYWHERE'>('EVERYWHERE');
  const [walletConfig, setWalletConfig] = useState<PartnerWalletConfig>(getPartnerWalletConfig());
  const [showWalletModal, setShowWalletModal] = useState(false);
  const [tempWalletAddress, setTempWalletAddress] = useState(walletConfig.payoutWalletAddress);
  const [tempPartnerId, setTempPartnerId] = useState(walletConfig.partnerTrackingId);
  // [H2W-1.1] Separazione netta Pi Browser vs Browser Esterno.
  // In Pi Browser sono consentiti SOLO pagamenti/wallet Pi Network (conformità Pi Browser).
  // Fuori da Pi Browser sono abilitati anche i wallet self-custody USDT (TRC20/Polygon).
  const isPiBrowser = useMemo(() => checkIsPiBrowser(), []);
  const walletAddressError = tempWalletAddress
    ? getWalletAddressError(tempWalletAddress, walletConfig.network)
    : null;

  const categories = [
    { id: 'ALL', label: 'Tutti i Prodotti', icon: '🌐' },
    { id: 'tecnologia', label: 'Tech & Smartphone', icon: '📱' },
    { id: 'bricolage', label: 'Bricolage & Attrezzi', icon: '🛠️' },
    { id: 'mobilita', label: 'Bici & Mobilità', icon: '🚲' },
    { id: 'motori', label: 'Ricambi Auto & Moto', icon: '🔧' },
    { id: 'moda', label: 'Moda & Outdoor', icon: '🧥' },
    { id: 'casa', label: 'Casa & Pulizia Smart', icon: '🏠' },
  ];

  const products = useMemo(() => {
    return searchGlobalProducts(searchQuery, selectedCategory);
  }, [searchQuery, selectedCategory]);

  const handleSaveWalletConfig = (e: React.FormEvent) => {
    e.preventDefault();
    // [H2W-1.1] In Pi Browser i wallet crypto esterni non-Pi sono disabilitati.
    if (isPiBrowser) {
      toast.info('In Pi Browser è consentito solo Pi Network. I wallet USDT esterni sono disponibili nel browser web standard.');
      return;
    }
    const address = tempWalletAddress?.trim() || '';
    const addressError = getWalletAddressError(address, walletConfig.network);
    if (addressError) {
      toast.error('Indirizzo wallet non valido', { description: addressError });
      return;
    }
    const updated: PartnerWalletConfig = {
      ...walletConfig,
      payoutWalletAddress: address,
      partnerTrackingId: tempPartnerId?.trim() || walletConfig.partnerTrackingId,
    };
    savePartnerWalletConfig(updated);
    setWalletConfig(updated);
    setShowWalletModal(false);
    toast.success('✅ Configurazione Wallet e Codice Partner salvata con successo!', {
      description: `Indirizzo accredito commissioni: ${updated.payoutWalletAddress?.slice(0, 14)}...`,
      duration: 3500,
    });
  };

  const handleCreateWantFromProduct = (product: GlobalProduct) => {
    // Map category loosely to real category key
    let catKey: RealCategoryKey = 'elettronica_informatica';
    let subKey: RealSubcategoryKey = 'telefonia_smartphone';

    if (product.category === 'bricolage') {
      catKey = 'attrezzi_lavoro';
      subKey = 'elettroutensili_professionali';
    } else if (product.category === 'mobilita' || product.category === 'motori') {
      catKey = 'auto_moto_veicoli';
      subKey = 'componenti_meccanici_ricambi';
    } else if (product.category === 'moda') {
      catKey = 'abbigliamento_accessori';
      subKey = 'vestiario_abiti';
    } else if (product.category === 'casa') {
      catKey = 'arredamento_casa';
      subKey = 'illuminazione_complementi';
    }

    const wantItem: any = {
      id: `want_${Date.now()}`,
      title: `CERCO: ${product.title}`,
      description: `Cerco questo prodotto o modello equivalente per baratto o scambio in Pi Coin. Valore di mercato indicativo: ${product.formattedPrice}.`,
      have_description: 'Offro baratto con altri oggetti o accordo in Pi Coin.',
      want_description: product.title,
      category: catKey,
      subcategory: subKey,
      intent: 'ACQUISTO_CERCO',
      action_type: 'acquisto_cerco',
      originType: 'REAL_P2P',
      isExternal: false,
      piPrice: calculateRealPiEquivalent(product.priceEur, 'EUR').piAmount,
      imageUrl: product.imageUrl,
      images: [product.imageUrl],
      created_at: new Date().toISOString(),
      city: currentUser?.city || 'Roma',
      author: {
        name: currentUser?.name || 'Pioneer User',
        username: currentUser?.username || 'pioneer_me',
        avatar: currentUser?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
        city: currentUser?.city || 'Roma',
        reputation: 5.0,
        isPioneerVerified: true,
      },
    };

    if (onAddWantListing) {
      onAddWantListing(wantItem);
    }
    toast.success(`✨ Annuncio 'CERCO' pubblicato su Have2Want!`, {
      description: `La tua richiesta per "${product.title.slice(0, 35)}..." è ora attiva nella bacheca per scambi con altri Pioneer.`,
      duration: 4500,
    });
  };

  return (
    <div className="w-full min-h-screen bg-amber-50 dark:bg-amber-950/20 text-gray-900 dark:text-white flex flex-col">
      {/* Header Catalogo Globale */}
      <div className="px-4 sm:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div>
            <h1 className="text-base sm:text-lg font-black flex items-center gap-2">
              <span>MERCATO GLOBALE</span>
            </h1>
          </div>
        </div>

        {/* Pulsante Impostazioni Wallet Partner Crypto — solo Browser Esterno (non-Pi) */}
        {!isPiBrowser && (
          <button
            onClick={() => setShowWalletModal(true)}
            className="w-full sm:w-auto px-3.5 py-2 rounded-xl bg-amber-100 dark:bg-zinc-900 hover:bg-amber-200 dark:hover:bg-zinc-850 border border-amber-300 dark:border-zinc-700 hover:border-amber-400 text-amber-700 dark:text-amber-300 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm active:scale-95"
            title="Imposta il tuo indirizzo wallet crypto esterno (USDT TRC20/Polygon) per ricevere le commissioni degli ordini"
          >
            <Wallet className="w-4 h-4 text-amber-500 dark:text-amber-400" />
            <span className="truncate max-w-[200px]">
              Wallet: {(walletConfig.payoutWalletAddress || '').slice(0, 8)}...{(walletConfig.payoutWalletAddress || '').slice(-4)}
            </span>
            <Settings className="w-3.5 h-3.5 text-amber-500 dark:text-zinc-400" />
          </button>
        )}
        {isPiBrowser && (
          <div className="w-full sm:w-auto px-3.5 py-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-bold text-xs flex items-center justify-center gap-2">
            <ShieldCheck className="w-4 h-4" />
            <span>Pi Browser · Solo pagamenti Pi Network</span>
          </div>
        )}
      </div>

      {/* Area Ricerca e Filtri per Categoria */}
      <div className="px-4 sm:px-8 py-5 max-w-7xl mx-auto w-full space-y-4">
        {/* Barra di Ricerca */}
        <div className="relative w-full rounded-2xl border-2 border-amber-200 dark:border-zinc-800 focus-within:border-[#00ff66] bg-amber-50 dark:bg-zinc-950 transition-all shadow-md">
          <Search className="w-4 h-4 text-[#00ff66] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Cerca prodotti fisici (es. iPhone, trapano, mountain bike, attrezzi, giacca...)"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-10 py-3 bg-transparent text-gray-900 dark:text-white text-xs sm:text-sm font-medium placeholder-amber-500 dark:placeholder-zinc-500 focus:outline-none"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-amber-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Categorie Orizzontali a Scorrimento */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 transition-all cursor-pointer ${
                selectedCategory === cat.id
                  ? 'bg-[#00ff66] text-black font-black shadow-md shadow-[#00ff66]/20'
                  : 'bg-amber-100 dark:bg-zinc-900 text-amber-800 dark:text-zinc-300 hover:text-gray-900 dark:hover:text-white hover:bg-amber-200 dark:hover:bg-zinc-800 border border-amber-200 dark:border-zinc-800'
              }`}
            >
              <span>{cat.icon}</span>
              <span>{cat.label}</span>
            </button>
          ))}
        </div>

        {/* SOTTO-TAB INTERNI MARKETPLACE INTERNO: PRODOTTI / BARATTO / LAVORO / PUNTI SICURI */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {[
            { id: 'PRODOTTI', label: 'Prodotti', icon: '📦' },
            { id: 'BARATTO', label: 'Baratto', icon: '🔄' },
            { id: 'LAVORO', label: 'Lavoro', icon: '💼' },
            { id: 'PUNTI_SICURI', label: 'Punti Sicuri', icon: '🛡️' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setInternalTab(tab.id as 'PRODOTTI' | 'BARATTO' | 'LAVORO' | 'PUNTI_SICURI')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 transition-all cursor-pointer ${
                internalTab === tab.id
                  ? 'bg-[#00ff66] text-black font-black shadow-md shadow-[#00ff66]/20'
                  : 'bg-amber-100 dark:bg-zinc-900 text-amber-800 dark:text-zinc-300 hover:text-gray-900 dark:hover:text-white hover:bg-amber-200 dark:hover:bg-zinc-800 border border-amber-200 dark:border-zinc-800'
              }`}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* SELETTORE DISTANZA / VICINANZA */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => {
              const next = proximityPreference === 'EVERYWHERE'
                ? 'COMMUNITY'
                : proximityPreference === 'COMMUNITY'
                ? 'NEAR_YOU'
                : 'EVERYWHERE';
              setProximityPreference(next);
              toast.info(
                next === 'NEAR_YOU'
                  ? '📍 Vicinanza: Near You (entro 25 km)'
                  : next === 'COMMUNITY'
                  ? '🏘️ Vicinanza: Community (entro 80 km)'
                  : '🌍 Vicinanza: Everywhere (Globale)'
              );
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-50 dark:bg-zinc-950 hover:bg-amber-100 dark:hover:bg-zinc-800 text-amber-700 dark:text-zinc-200 border border-sky-300 dark:border-sky-400/60 shadow-[0_0_10px_rgba(56,189,248,0.2)] flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 whitespace-nowrap"
            title="Cambia raggio di vicinanza ricerca (Mondo / ≤80km / ≤25km)"
          >
            <MapPin className="w-3.5 h-3.5 text-[#00ff66]" />
            <span>
              {proximityPreference === 'NEAR_YOU'
                ? 'Vicinanza: ≤25km'
                : proximityPreference === 'COMMUNITY'
                ? 'Vicinanza: ≤80km'
                : 'Vicinanza: Mondo'}
            </span>
          </button>
        </div>

        {/* Griglia Prodotti Fisici Reali con Foto ad Alta Definizione */}
        {products.length === 0 ? (
          <div className="p-12 text-center rounded-2xl bg-amber-50 dark:bg-zinc-950 border border-amber-200 dark:border-zinc-900 space-y-3">
            <ShoppingBag className="w-10 h-10 text-amber-400 dark:text-zinc-600 mx-auto" />
            <h3 className="text-base font-bold text-gray-900 dark:text-white">Nessun prodotto trovato per questa ricerca</h3>
            <p className="text-xs text-amber-600 dark:text-zinc-400 max-w-md mx-auto">
              Non trovi quello che cerchi? Puoi pubblicare subito una richiesta "CERCO" nella bacheca per chiedere alla community Pi!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-6">
            {products.map((item) => {
              const buyUrl = buildMonetizedProductUrl(item, walletConfig);
              const piEquiv = calculateRealPiEquivalent(item.priceEur, 'EUR');

              return (
                <div
                  key={item.id}
                  className="rounded-3xl bg-amber-50 dark:bg-zinc-950 border border-amber-200 dark:border-zinc-800/90 hover:border-amber-300 dark:hover:border-zinc-700 overflow-hidden flex flex-col justify-between transition-all duration-300 hover:shadow-2xl hover:shadow-emerald-500/10 group"
                >
                  {/* Foto Prodotto Fisico in Alta Definizione */}
                  <div className="relative h-60 w-full overflow-hidden bg-amber-100 dark:bg-zinc-900">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/40" />

                    {/* Badge Condizione e Negozio Fornitore */}
                    <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2">
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-emerald-500 text-black shadow-md">
                        {item.condition}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-black/85 text-zinc-300 border border-zinc-700 backdrop-blur-md">
                          {item.store}
                        </span>
                      </div>
                    </div>

                    {/* Prezzo Reale di Vendita & Controvalore Pi Reale */}
                    <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between bg-black/85 p-2 rounded-xl backdrop-blur-md border border-zinc-800">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-base font-black text-white">
                            {item.formattedPrice}
                          </span>
                          <span className="text-xs font-mono font-black text-amber-300 px-2 py-0.5 rounded-lg bg-amber-500/20 border border-amber-400/40">
                            ~ {piEquiv.formattedPi}
                          </span>
                        </div>
                        <span className="text-[9px] text-zinc-400 block font-mono">
                          Tasso reale: 1 π = {piEquiv.rateUsed.toFixed(2)} €
                        </span>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-[10px] text-emerald-400 font-bold flex items-center gap-1">
                          <Truck className="w-3 h-3" />
                          24-48h
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Dettagli e Specifiche Tecniche */}
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5 text-xs text-amber-500 dark:text-amber-400 font-bold">
                        <Star className="w-3.5 h-3.5 fill-amber-400" />
                        <span>{item.rating}</span>
                        <span className="text-amber-500 dark:text-zinc-500 font-normal">({item.reviewsCount} recensioni verificate)</span>
                      </div>
                      <h3 className="text-sm font-bold text-gray-900 dark:text-white group-hover:text-[#00ff66] transition-colors line-clamp-2 leading-snug">
                        {item.title}
                      </h3>

                      {/* Pillole Specifiche Tecniche */}
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {Object.entries(item.specifications).map(([k, v]) => (
                          <span
                            key={k}
                            className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-amber-100 dark:bg-zinc-900 border border-amber-200 dark:border-zinc-800 text-amber-700 dark:text-zinc-300"
                          >
                            <strong className="text-amber-500 dark:text-zinc-400">{k}:</strong> {v}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* I DUE PULSANTI CHIAVE: ACQUISTO CON COMMISSIONE O BARATTO HAVE2WANT */}
                    <div className="space-y-2 pt-2 border-t border-amber-200 dark:border-zinc-900">
                      {/* Pulsante 1: Ordina dal Negozio Ufficiale (Spedizione a casa + Guadagno per te) */}
                      <a
                        href={buyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-2.5 px-3 rounded-xl bg-[#00ff66] hover:bg-[#00e65c] text-black font-black text-xs flex items-center justify-center gap-2 transition-transform active:scale-95 shadow-md shadow-[#00ff66]/15 cursor-pointer"
                      >
                        <ShoppingBag className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>Ordina Online con Spedizione</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>

                      {/* Pulsante 2: Trattenimento su Have2Want (Pubblica WANT per Baratto o Pi Coin) */}
                      <button
                        type="button"
                        onClick={() => handleCreateWantFromProduct(item)}
                        className="w-full py-2 px-3 rounded-xl bg-amber-100 dark:bg-zinc-900 hover:bg-amber-200 dark:hover:bg-amber-400/10 text-amber-700 dark:text-amber-300 hover:text-amber-800 dark:hover:text-amber-200 border border-amber-200 dark:border-zinc-800 hover:border-amber-400/50 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-95"
                        title="Pubblica una richiesta di baratto o acquisto in Pi Coin nella bacheca di Have2Want"
                      >
                        <Repeat className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                        <span>Cerco in Baratto su Have2Want (WANT)</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* MODALE DI CONFIGURAZIONE WALLET PARTNER & PAYOUT CRYPTO */}
      {showWalletModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden p-6 text-white space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-900 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-400/20 text-amber-400 flex items-center justify-center">
                  <Wallet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white">Configurazione Payout Crypto</h3>
                  <p className="text-[11px] text-zinc-400">Accredito delle commissioni generate dalle vendite</p>
                </div>
              </div>
              <button
                onClick={() => setShowWalletModal(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveWalletConfig} className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className="font-bold text-zinc-200 block text-[11px]">
                  Indirizzo Pubblico Wallet Ricezione (USDT / TRC20 o Polygon)
                </label>
                <input
                  type="text"
                  value={tempWalletAddress}
                  onChange={(e) => setTempWalletAddress(e.target.value)}
                  placeholder={
                    walletConfig.network === 'USDT_TRC20'
                      ? 'Es. TFrw8xP2qM3Zk1B5vE8nH7yJ4cL9wD6sA1...'
                      : 'Es. 0x71C7656EC7ab88b098defB751B64401f5f6d8976...'
                  }
                  className={`w-full p-2.5 rounded-xl bg-black border text-white font-mono text-xs focus:outline-none ${
                    walletAddressError ? 'border-red-500 focus:border-red-400' : 'border-zinc-800 focus:border-amber-400'
                  }`}
                  required
                />
                {walletAddressError ? (
                  <p className="text-[10px] text-red-400">{walletAddressError}</p>
                ) : (
                  <p className="text-[10px] text-zinc-400">
                    Inserisci l&apos;indirizzo pubblico del tuo wallet non-custodial (TRC20 richiede formato T…34, Polygon/EVM richiede 0x…40).
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-zinc-200 block text-[11px]">
                  Codice Partner Affiliate / Tracking Tag
                </label>
                <input
                  type="text"
                  value={tempPartnerId}
                  onChange={(e) => setTempPartnerId(e.target.value)}
                  placeholder="have2want_global"
                  className="w-full p-2.5 rounded-xl bg-black border border-zinc-800 text-white font-mono text-xs focus:border-amber-400 focus:outline-none"
                  required
                />
                <p className="text-[10px] text-zinc-400">
                  Il codice univoco associato ai link per tracciare le commissioni dei marketplace.
                </p>
              </div>

              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowWalletModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 font-bold"
                >
                  Annulla
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-black"
                >
                  Salva Configurazione
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
