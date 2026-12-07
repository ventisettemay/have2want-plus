import { vaultSet } from '@/lib/vaultStorage';
// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// Aggiornato il: 2026-11-29
import React, { useState, useEffect, useMemo, useRef, useCallback, useLayoutEffect } from 'react';
import { flushSync } from 'react-dom';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import { Toaster, toast } from 'sonner';
import MapView3DContainer from '@/components/have2want/MapView3DContainer';
import Urbano3D from '@/components/have2want/Urbano3D';
import { CreativeStudio } from '@/components/have2want/CreativeStudio';
import { VideoCreator } from '@/components/have2want/VideoCreator';
import ProfileWalletModal from '@/components/have2want/ProfileWalletModal';
import { CreateListingModal } from '@/components/CreateListingModal';
import { CertifiedMeetingPointsModal } from '@/components/CertifiedMeetingPointsModal';
import ListingDetailModal from '@/components/have2want/ListingDetailModal';
import { DiscreetAIAssistant } from '@/components/DiscreetAIAssistant';
import { ConoscenzeMestieriArchive as SalvavatuttoArchive } from '@/components/SalvavatuttoArchive';
import { DriveExporter } from '@/components/DriveExporter';
import { LegalWelcomeShield } from '@/components/LegalWelcomeShield';
import { AuthorshipCertificateModal } from '@/components/AuthorshipCertificateModal';
import { PiVerificationModal } from '@/components/PiVerificationModal';
import WorldEmergencyModal from '@/components/have2want/WorldEmergencyModal';
import InterruttoriRapidiModal from '@/components/have2want/InterruttoriRapidiModal';
import AutoTutorPill from '@/components/have2want/AutoTutorPill';
import OrbitalSatellitesHub from '@/components/have2want/OrbitalSatellitesHub';
import SupplyCompareHub from '@/components/have2want/SupplyCompareHub';
import { TerritorialAdBanner } from '@/components/have2want/TerritorialAdBanner';

import PiChatUnifiedHub from '@/components/have2want/PiChatUnifiedHub';
import DefiancePulseHub, { AI_DEMO_CONTENT } from '@/components/have2want/DefiancePulseHub';
import BusinessSponsorModal from '@/components/have2want/BusinessSponsorModal';
import VetrinaKmZero from '@/components/have2want/VetrinaKmZero';
import { GlobalMarketplaceView } from '@/components/have2want/GlobalMarketplaceView';
import PioneerRewardsHubModal from '@/components/have2want/PioneerRewardsHubModal';
import { COUNTRIES, getCountryForListing } from '@/data/countries';
import { CHANNEL_TO_COLOR } from '@/lib/satelliteModularEngine';
import {
  findCountryByNameOrCode,
  WORLD_COUNTRIES,
  isValidCoord,
  searchAnyWorldPlace,
} from '@/lib/worldAtlas';
import {
  calculateMunicipalityCentroid,
  applyGeoPrivacy,
  haversineDistanceKm,
  passesModerationFilter,
  isWithinProximityPreference,
  filterVisibleListings,
} from '@/lib/geoPrivacy';
import { INITIAL_LISTINGS, SALVAVATUTTO_GUIDES } from '@/data';

// Helper: valida coordinate geografiche reali (no Null Island, no fallback Roma)
const geoOk = (c) => !!c && Number.isFinite(c.lat) && Number.isFinite(c.lng) &&
  Math.abs(c.lat) <= 90 && Math.abs(c.lng) <= 180;


import { subscribeToCloudListings, publishShopToCloud, publishCreatorPromoToCloud, saveGuideToCloud, upvoteGuideInCloud } from '@/lib/firestoreService';

import LiveWeatherModal from '@/components/have2want/LiveWeatherModal';
import { AdBannerSlot } from '@/components/ads/AdBannerSlot';
import { AffiliateMarket } from '@/components/have2want/AffiliateMarket';
import { ActionFlowAirdrops } from '@/components/have2want/ActionFlowAirdrops';
import { captureArrivalChannel, getSubId, isPiBrowser, openInPiBrowser } from '@/lib/channelTracking';
import { createChat } from '@/lib/chatApi';
import { FloatingMenu } from '@/components/ui/FloatingMenu';
import { ThemeProvider, useTheme } from '@/lib/ThemeContext';
import { LanguageProvider, useLanguage } from '@/lib/LanguageContext';
import LanguageSelectorModal from '@/components/LanguageSelectorModal';


export {
  calculateMunicipalityCentroid,
  applyGeoPrivacy,
  haversineDistanceKm,
  passesModerationFilter,
  isWithinProximityPreference,
  filterVisibleListings,
};

import {
  Globe,
  Globe2,
  Languages,
  Building2,
  Plus,
  Archive,
  Shield,
  BookOpen,
  CloudUpload,
  MapPin,
  SlidersHorizontal,
  ExternalLink,
  ArrowLeft,
  CloudSun,
  Sun,
  Moon,
  MessageSquare,
  MessageCircle,
  Video,
  Film,
  Megaphone,
  AlertTriangle,
  Wallet,
  Map,
  TreePine,
  ShoppingBag,
  Gamepad2,
  Heart,
  Share2,
  RotateCw,
} from 'lucide-react';

const MASTER_SPEC_DOCUMENT = `# HAVE2WANT PLUS — MANIFESTO & SPECIFICHE TECNICHE COMPLETE
Denominazione Ufficiale: HAVE2WANT PLUS
Ideatore e Paternità: brandoriginalword@gmail.com
Slogan Identitario: \"Molto di più di una bacheca: L'Ecosistema P2P Territoriale & Pi Network\"
Flusso Fondamentale: WHAT YOU HAVE → WHAT YOU WANT

## IL MANIFESTO: PERCHÉ PLUS? (I 5 PILASTRI FONDAMENTALI)
1. NON UNA BACHECA, MA IL TUO TERRITORIO 3D
   Non una lista fredda di annunci: vedi il tuo quartiere, la tua città e il mondo in 3D con ciò che accade realmente intorno a te (Globo astronomico, Urbano 3D, botteghe locali).

2. RECIPROCITÀ UMANA INTEGRALE (Cosa Ho ➔ Cosa Cerco)
   Non solo compravendita: scambio diretto di beni inutilizzati, attrezzi, libri, competenze artigiane, passaggi in auto (carpooling) e tempo condiviso.

3. ZERO BANCHE & ECONOMIA PI NETWORK (π)
   Libertà totale da commissioni parassitarie e costi di transazione tradizionali: scambi P2P diretti a costo zero o valorizzati tramite la criptovaluta sociale Pi Network.

4. SALVAVATUTTO & MEMORIA COLLETTIVA
   Rigenerare anziché gettare. Guide pratiche comunitarie di autoproduzione, riparazione, ecologia applicata e conservazione dei saperi artigiani locali.

5. SICUREZZA REALE & GEOPRIVACY ASSOLUTA
   Nessun indirizzo privato esposto (sfocatura centroide protetto ~2.5km). Punti d'incontro pubblici certificati, firma della Conferma di Acquisto e codice PIN a 4 cifre per la massima serenità.

---\nSpecifiche Moduli di Sicurezza e Privacy:\n- geoPrivacy: Posizionamento su centroide comunale (~2.5km) in Modalità Discreta.\n- Visibility Manager: Filtro moderazione integrato + preferenze di vicinanza (Near You / Community / Everywhere).\n- Conferma di Acquisto: Accordo sicuro e riservato con protocollo crittografico, PIN e conferma dal vivo.`;

// ============================================================================
// COMPONENTI PAGINA A LIVELLO SUPERIORE (estritti da Have2WantPlusMain)
// Corpi identici all'originale, solo aggiunta di props esatte per stabilità React.
// ============================================================================

const MeteoPage = ({ selectedCountry, targetCoords, sponsoredBusinesses = [], onAlertToEmergency }) => (
  <div className="w-full h-full flex flex-col min-h-screen bg-sky-50 dark:bg-sky-950/20">
    <div className="relative shrink-0 px-4 py-6 sm:px-6 sm:py-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 rounded-2xl bg-sky-500/20 text-sky-600 dark:text-sky-400">
            <CloudSun className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">Meteo Live</h1>
            <p className="text-sm text-sky-600/80 dark:text-sky-400/80">Previsioni Open-Meteo, radar 3D, allerte mondiali</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-full bg-sky-100 dark:bg-sky-900/30 text-sky-700 dark:text-sky-300 border border-sky-300 dark:border-sky-700">🌤️ Previsioni 14 giorni</span>
          <span className="px-2.5 py-1 rounded-full bg-sky-100 dark:bg-sky-900/30 text-sky-700 dark:text-sky-300 border border-sky-300 dark:border-sky-700">🌧️ Radar precipitazioni</span>
          <span className="px-2.5 py-1 rounded-full bg-sky-100 dark:bg-sky-900/30 text-sky-700 dark:text-sky-300 border border-sky-300 dark:border-sky-700">🌊 Meteo marino</span>
          <span className="px-2.5 py-1 rounded-full bg-sky-100 dark:bg-sky-900/30 text-sky-700 dark:text-sky-300 border border-sky-300 dark:border-sky-700">⚠️ Allerte</span>
        </div>
      </div>
    </div>
    <div className="flex-1 overflow-y-auto px-4 py-6">
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="p-4 rounded-2xl bg-sky-100 dark:bg-sky-900/30 border border-sky-300 dark:border-sky-700">
          <h3 className="text-lg font-black text-gray-900 dark:text-white mb-3">🌍 Seleziona un territorio per il meteo locale</h3>
          <p className="text-sky-700 dark:text-sky-300">Tocca un paese sul globo o usa il selettore nazione per vedere le condizioni meteo in tempo reale, radar precipitazioni, vento, mare e allerte per quella zona.</p>
        </div>
        <LiveWeatherModal
          inline
          place={targetCoords && isValidCoord(targetCoords.lat, targetCoords.lng) ? { name: selectedCountry?.capital || selectedCountry?.name || 'Destinazione', countryName: selectedCountry?.name || 'Mondo', lat: targetCoords.lat, lng: targetCoords.lng, timezone: selectedCountry?.timezone || 'UTC' } : selectedCountry ? { name: selectedCountry.name, countryName: selectedCountry.name, lat: selectedCountry.lat, lng: selectedCountry.lng, timezone: selectedCountry.timezone || 'UTC' } : null}
          country={selectedCountry || null}
          weatherEffectsEnabled={true}
          onAlertToEmergency={onAlertToEmergency}
        />
      </div>
    </div>
  </div>
);

const ChatPage = ({ currentUser, activeChat, active = false, sponsoredBusinesses = [] }) => (
  <div className="w-full h-full flex flex-col min-h-screen bg-green-50 dark:bg-green-950/20">
    <div className="relative shrink-0 px-4 py-4 sm:px-6 sm:py-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 rounded-2xl bg-green-500/20 text-green-600 dark:text-green-400">
            <MessageSquare className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">Chat & Videochat</h1>
            <p className="text-sm text-green-600/80 dark:text-green-400/80">Messaggistica privata, note vocali, videochiamate P2P</p>
          </div>
        </div>
      </div>
    </div>
    <div className="flex-1 overflow-y-auto px-4 pb-16">
      <PiChatUnifiedHub
        currentUserId={currentUser?.id}
        isOpen={active}
        onClose={() => setVerticalLevel(0)}
        recipientName={activeChat?.participantName}
        chatId={activeChat?.chatId}
        participantUid={activeChat?.participantUid}
      />
    </div>
  </div>
);

const DefiancePage = ({ currentUser, publishCreatorPromoToCloud, setCreatorPromos, creatorPromos = [], sponsoredBusinesses = [], targetCoords, navigateToPage, setVerticalLevel, selectedCountry }) => {
  const [showTopBar, setShowTopBar] = useState(true);
  const [showBottomAd, setShowBottomAd] = useState(false);
  const [videoIndex, setVideoIndex] = useState(0);
  const [showVideoCreator, setShowVideoCreator] = useState(false);
  const [activeTab, setActiveTab] = useState<'feed' | 'create'>('feed');
  const topBarTimerRef = useRef(null);
  const bottomAdTimerRef = useRef(null);
  const videoRefs = useRef([]);

  // Feed data: combina demo AI + contenuti creator reali
  const feedItems = useMemo(() => [
    ...AI_DEMO_CONTENT.map(item => ({ ...item, isAd: false })),
    ...creatorPromos.map(item => ({ ...item, isAd: false })),
  ], [creatorPromos]);

  // Ogni 5 video, inserisci un rewarded video ad (simulato)
  const getFeedWithAds = useCallback(() => {
    const result = [];
    feedItems.forEach((item, idx) => {
      result.push(item);
      // Dopo ogni 5 video, aggiungi slot per rewarded ad
      if ((idx + 1) % 5 === 0 && idx < feedItems.length - 1) {
        result.push({ id: `rewarded-ad-${idx}`, isRewardedAd: true, isAd: true });
      }
    });
    return result;
  }, [feedItems]);

  const feedWithAds = getFeedWithAds();

  const resetTopBarTimer = useCallback(() => {
    setShowTopBar(true);
    if (topBarTimerRef.current) clearTimeout(topBarTimerRef.current);
    topBarTimerRef.current = setTimeout(() => setShowTopBar(false), 3000);
  }, []);

  const showBottomAdFor = useCallback((duration = 5000) => {
    setShowBottomAd(true);
    if (bottomAdTimerRef.current) clearTimeout(bottomAdTimerRef.current);
    bottomAdTimerRef.current = setTimeout(() => setShowBottomAd(false), duration);
  }, []);

  const handleVideoEnd = useCallback((index) => {
    const nextIndex = index + 1;
    if (nextIndex < feedWithAds.length) {
      setVideoIndex(nextIndex);
      // Mostra banner ad al cambio video
      const nextItem = feedWithAds[nextIndex];
      if (nextItem.isRewardedAd) {
        showBottomAdFor(8000); // Banner ad più lungo per rewarded
      } else {
        showBottomAdFor(3000);
      }
    }
  }, [feedWithAds, showBottomAdFor]);

  const handleVideoClick = useCallback((index) => {
    const item = feedWithAds[index];
    if (item.isRewardedAd) {
      toast.info('Guarda questo spot per sbloccare creazione AI gratuita', { duration: 3000 });
      // Trigger rewarded ad logic here
    }
    showBottomAdFor(3000);
  }, [feedWithAds, showBottomAdFor]);

  // Reset timers on mount
  useEffect(() => {
    resetTopBarTimer();
    return () => {
      if (topBarTimerRef.current) clearTimeout(topBarTimerRef.current);
      if (bottomAdTimerRef.current) clearTimeout(bottomAdTimerRef.current);
    };
  }, [resetTopBarTimer]);

  const openCreateVideo = () => {
    setActiveTab('create');
    resetTopBarTimer();
  };

  return (
    <div className="w-full h-full flex flex-col min-h-screen bg-black">
      {/* TOP BAR - Filtri e + Carica/Crea (auto-hide 3s) */}
      <div className={`fixed top-0 left-0 right-0 z-40 px-4 py-3 transition-all duration-300 flex items-center justify-between gap-4 ${
        showTopBar ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-full pointer-events-none'
      }`} onMouseEnter={resetTopBarTimer} onTouchStart={resetTopBarTimer}>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {['Tutti', 'Musica', 'Creator / Video', 'Vicini'].map((filter) => (
            <button key={filter} className="shrink-0 px-3 py-1.5 rounded-full text-xs font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30 hover:bg-rose-500/30 transition-colors whitespace-nowrap">
              {filter}
            </button>
          ))}
        </div>
        <button
          onClick={openCreateVideo}
          className="shrink-0 px-4 py-2 rounded-xl bg-rose-500 text-white font-black text-sm flex items-center gap-2 shadow-lg shadow-rose-500/30 hover:bg-rose-600 transition-colors"
        >
          <Plus className="w-4 h-4" /> Carica / Crea
        </button>
      </div>

      {/* TAB SEPARATOR - Feed vs Creazione */}
      <div className="fixed top-12 left-0 right-0 z-30 px-4 pointer-events-auto">
        <div className="max-w-5xl mx-auto">
          <div className="flex gap-1 bg-zinc-900/50 rounded-xl p-1 border border-zinc-800">
            <button
              onClick={() => setActiveTab('feed')}
              className={`flex-1 py-2 px-4 rounded-lg text-xs font-black transition-all ${
                activeTab === 'feed'
                  ? 'bg-rose-500 text-black shadow-lg'
                  : 'text-rose-300 hover:text-white'
              }`}
            >
              <Video className="w-4 h-4 inline mr-1" /> Feed Video
            </button>
            <button
              onClick={() => setActiveTab('create')}
              className={`flex-1 py-2 px-4 rounded-lg text-xs font-black transition-all ${
                activeTab === 'create'
                  ? 'bg-rose-500 text-black shadow-lg'
                  : 'text-rose-300 hover:text-white'
              }`}
            >
              <Plus className="w-4 h-4 inline mr-1" /> Crea Contenuti
            </button>
          </div>
        </div>
      </div>

      {/* FEED VERTICALE A SCHERMO INTERO */}
      {activeTab === 'feed' && (
        <div className="flex-1 overflow-y-scroll snap-y mandatory scroll-snap-type-y pt-20" style={{ scrollSnapType: 'y mandatory' }}>
          {feedWithAds.map((item, idx) => (
            <div
              key={item.id}
              ref={(el) => { videoRefs.current[idx] = el; }}
              className="relative w-full h-screen snap-center flex-shrink-0"
              style={{ minHeight: '100vh' }}
            >
              {item.isRewardedAd ? (
                // REWARDED VIDEO AD SLOT (ogni 5 video)
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-b from-rose-950/50 to-black p-6">
                  <div className="text-center max-w-md">
                    <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-rose-500/20 border border-rose-500/40 flex items-center justify-center animate-pulse">
                      <Video className="w-10 h-10 text-rose-400" />
                    </div>
                    <h3 className="text-xl font-black text-white mb-2">Spot Rewarded</h3>
                    <p className="text-rose-300/80 mb-4 text-sm">Guarda questo spot per supportare i creator e sbloccare template AI gratuiti</p>
                    <button
                      onClick={() => handleVideoClick(idx)}
                      className="px-6 py-3 rounded-xl bg-rose-500 text-white font-bold hover:bg-rose-600 transition-colors"
                    >
                      Guarda spot (2 spot rewarded)
                    </button>
                  </div>
                </div>
              ) : (
                // VIDEO CONTENT
                <>
                  <video
                    className="w-full h-full object-cover"
                    playsInline
                    muted
                    loop
                    preload="metadata"
                    poster={item.mediaUrl?.replace('archive.org/details/', 'images.unsplash.com/photo-') || 'https://images.unsplash.com/photo-1611162617474-5b21e879e113?w=1080&auto=format&fit=crop&q=60'}
                    onEnded={() => handleVideoEnd(idx)}
                    onClick={() => handleVideoClick(idx)}
                  >
                    <source src={item.mediaUrl || 'https://archive.org/details/ai-demo-mestieri-fabbro'} type="video/mp4" />
                  </video>

                  {/* OVERLAY INFO - Basso sinistra: autore, titolo, località */}
                  <div className="absolute bottom-20 left-4 right-16 z-30 pointer-events-none">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="w-10 h-10 rounded-full bg-rose-500/30 border border-rose-500/50 flex items-center justify-center text-white font-bold text-lg">
                        {item.creatorName?.charAt(0) || 'C'}
                      </div>
                      <div className="text-white min-w-0">
                        <p className="font-black text-base truncate">{item.creatorName || 'Creator'}</p>
                        <p className="text-rose-200/80 text-xs truncate">{item.title || 'Untitled'}</p>
                      </div>
                    </div>
                    {item.pinCoords?.lat != null && item.pinCoords?.lng != null && (
                      <div className="flex items-center gap-1.5 text-rose-200/80 text-xs">
                        <MapPin className="w-3 h-3" />
                        <span>{item.pinCoords.lat.toFixed(4)}, {item.pinCoords.lng.toFixed(4)}</span>
                        <span className="text-rose-500/50">•</span>
                        <span className="font-mono text-[10px]">{item.isAiGenerated ? 'AI' : 'Creator'}</span>
                      </div>
                    )}
                  </div>

                  {/* OVERLAY ACTIONS - Colonna destra: ❤️ 🔗 💬 🌍 */}
                  <div className="absolute bottom-20 right-4 z-30 flex flex-col items-end gap-3 pointer-events-none">
                    <button
                      className="group pointer-events-auto p-2 rounded-full bg-black/40 backdrop-blur text-white hover:bg-rose-500/50 transition-colors"
                      onClick={() => toast.success('Like aggiunto!', { duration: 1500 })}
                    >
                      <Heart className="w-7 h-7" />
                      <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-xs font-bold text-white opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">Like</span>
                    </button>
                    <button
                      className="group pointer-events-auto p-2 rounded-full bg-black/40 backdrop-blur text-white hover:bg-rose-500/50 transition-colors"
                      onClick={() => {
                        navigator.clipboard.writeText(window.location.href + '#' + item.id);
                        toast.success('Link copiato!', { duration: 1500 });
                      }}
                    >
                      <Share2 className="w-7 h-7" />
                      <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-xs font-bold text-white opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">Condividi</span>
                    </button>
                    <button
                      className="group pointer-events-auto p-2 rounded-full bg-black/40 backdrop-blur text-white hover:bg-rose-500/50 transition-colors"
                      onClick={() => toast.info('Commenti disponibili presto', { duration: 1500 })}
                    >
                      <MessageCircle className="w-7 h-7" />
                      <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-xs font-bold text-white opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">Commenti</span>
                    </button>
                    <button
                      className="group pointer-events-auto p-2 rounded-full bg-black/40 backdrop-blur text-white hover:bg-rose-500/50 transition-colors"
                      onClick={() => {
                        setVerticalLevel(0);
                        // Il PIN rosa DEFIANCE_PULSE apparirà sul Globo
                        toast.success('Vai su HOME → Globo per vedere il PIN rosa', { duration: 2000 });
                      }}
                    >
                      <Globe className="w-7 h-7" />
                      <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-xs font-bold text-white opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">Vedi sul Globo</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}
          {feedWithAds.length === 0 && (
            <div className="w-full h-screen flex flex-col items-center justify-center text-white p-8">
              <Video className="w-20 h-20 text-rose-500/50 mb-4" />
              <h3 className="text-xl font-black mb-2">Nessun video nel feed</h3>
              <p className="text-rose-300/70 text-center mb-6 max-w-md">Carica il tuo primo video o crea contenuti con AI toccando "+ Carica / Crea"</p>
              <button onClick={openCreateVideo} className="px-6 py-3 rounded-xl bg-rose-500 text-white font-bold hover:bg-rose-600 transition-colors">
                <Plus className="w-5 h-5 inline mr-2" /> Crea il tuo primo video
              </button>
            </div>
          )}
        </div>
      )}

      {/* CREATION SECTIONS - Tab Crea Contenuti */}
      {activeTab === 'create' && (
        <div className="flex-1 overflow-y-auto pt-20 px-4 pb-16">
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30">
              <h3 className="text-lg font-black text-white mb-2 flex items-center gap-2">
                <Video className="w-5 h-5" /> Defiance Pulse Hub
              </h3>
              <p className="text-rose-300/80 text-sm mb-4">Crea e pubblica video con AI, musica e contenuti creator. Nessuna pubblicità commerciale.</p>
            </div>
            <DefiancePulseHub
              isOpen={true}
              onClose={() => setVerticalLevel(0)}
              currentUser={{ id: currentUser?.id || 'current_user', name: currentUser?.name }}
              onPublishPromo={async (item) => {
                const ok = await publishCreatorPromoToCloud({
                  creatorName: item.creatorName,
                  format: item.format,
                  title: item.title,
                  mediaUrl: item.mediaUrl,
                  placement: item.placement,
                  pinCoords: item.pinCoords,
                });
                if (ok) {
                  setCreatorPromos((prev) => [item, ...prev]);
                }
              }}
              sponsoredBusinesses={sponsoredBusinesses}
              userCoords={targetCoords ? { lat: targetCoords.lat, lng: targetCoords.lng } : (selectedCountry ? { lat: selectedCountry.lat, lng: selectedCountry.lng } : null)}
              inline={true}
              onCreateVideo={() => setShowVideoCreator(true)}
            />
            {showVideoCreator && (
              <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30">
                <h3 className="text-lg font-black text-white mb-2 flex items-center gap-2">
                  <Film className="w-5 h-5" /> Video Creator AI
                </h3>
              </div>
            )}
            <VideoCreator
              isOpen={showVideoCreator}
              onClose={() => setShowVideoCreator(false)}
              sponsoredBusinesses={sponsoredBusinesses}
              userCoords={targetCoords ? { lat: targetCoords.lat, lng: targetCoords.lng } : (selectedCountry ? { lat: selectedCountry.lat, lng: selectedCountry.lng } : null)}
            />
          </div>
        </div>
      )}

      {/* BOTTOM BANNER AD - Auto-hide, appare al cambio video/tocco */}
      <div className={`fixed bottom-0 left-0 right-0 z-40 px-4 pb-6 transition-all duration-300 ${
        showBottomAd ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-full pointer-events-none'
      }`}>
        <div className="max-w-2xl mx-auto">
          <AdBannerSlot placement="defiance-feed-bottom" variant="leaderboard" />
        </div>
      </div>
    </div>
  );
};

const PubblicitaPage = ({ currentUser, selectedCountry, publishShopToCloud, setSponsoredBusinesses, sponsoredBusinesses = [], targetCoords, navigateToPage }) => {
  const [activeTab, setActiveTab] = useState<'create' | 'manage'>('create');

  return (
    <div className="w-full h-full flex flex-col min-h-screen bg-amber-50 dark:bg-amber-950/20">
      <div className="relative shrink-0 px-4 py-4 sm:px-6 sm:py-6">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 rounded-2xl bg-amber-500/20 text-amber-600 dark:text-amber-400">
              <Megaphone className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">Creatore Pubblicità</h1>
              <p className="text-sm text-amber-600/80 dark:text-amber-400/80">Creazione spot, immagini, video con AI</p>
            </div>
          </div>
        </div>
      </div>
      {/* TAB NAVIGATION */}
      <div className="px-4 border-b border-amber-200 dark:border-amber-800">
        <div className="max-w-5xl mx-auto">
          <div className="flex gap-1 bg-amber-100 dark:bg-amber-900/30 rounded-xl p-1">
            <button
              onClick={() => setActiveTab('create')}
              className={`flex-1 py-2 px-4 rounded-lg text-xs font-black transition-all ${
                activeTab === 'create'
                  ? 'bg-amber-500 text-white shadow'
                  : 'text-amber-700 dark:text-amber-300 hover:text-amber-900 dark:hover:text-amber-100'
              }`}
            >
              <Sparkles className="w-4 h-4 inline mr-1" /> Crea Campagna
            </button>
            <button
              onClick={() => setActiveTab('manage')}
              className={`flex-1 py-2 px-4 rounded-lg text-xs font-black transition-all ${
                activeTab === 'manage'
                  ? 'bg-amber-500 text-white shadow'
                  : 'text-amber-700 dark:text-amber-300 hover:text-amber-900 dark:hover:text-amber-100'
              }`}
            >
              <Store className="w-4 h-4 inline mr-1" /> Gestisci Sponsor
            </button>
          </div>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-4 pb-16 pt-2">
        <div className="max-w-5xl mx-auto space-y-4">
          <AdBannerSlot placement="pubblicita-top" variant="leaderboard" />

          {activeTab === 'create' && (
            <CreativeStudio
              isOpen={true}
              onClose={() => setVerticalLevel(0)}
              currentUserId={currentUser?.id}
              sponsoredBusinesses={sponsoredBusinesses}
              userCoords={targetCoords ? { lat: targetCoords.lat, lng: targetCoords.lng } : (selectedCountry ? { lat: selectedCountry.lat, lng: selectedCountry.lng } : null)}
              inline={true}
            />
          )}
          {activeTab === 'manage' && (
            <BusinessSponsorModal
              isOpen={true}
              onClose={() => setVerticalLevel(0)}
              onAddSponsoredBusiness={(newBiz) => {
                publishShopToCloud(newBiz).then((ok) => {
                  if (ok) {
                    setSponsoredBusinesses((prev) => [...prev, newBiz]);
                    toast.success(`Sponsorizzazione "${newBiz.name}" attivata`, {
                      description: `Vetrina pubblicata su ${newBiz.city || newBiz.countryCode || 'Mondo'}`,
                    });
                  }
                });
              }}
              currentLocation={{
                lat: selectedCountry?.lat || 0,
                lng: selectedCountry?.lng || 0,
                city: selectedCountry?.name || '',
                region: selectedCountry?.name || '',
                countryCode: selectedCountry?.code || ''
              }}
              inline={true}
            />
          )}
        </div>
      </div>
    </div>
  );
};

const VetrinaPinPage = ({ currentUser, sponsoredBusinesses = [] }) => (
  <div className="w-full h-full flex flex-col min-h-screen bg-amber-50 dark:bg-amber-950/20">
    <div className="relative shrink-0 px-4 py-4 sm:px-6 sm:py-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 rounded-2xl bg-amber-500/20 text-amber-600 dark:text-amber-400">
            <MapPin className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">Visualizzazione Pubblicità & PIN Globo</h1>
            <p className="text-sm text-amber-600/80 dark:text-amber-400/80">Satelliti CREATOR_ADS, banner territoriali, vetrina PIN attivi</p>
          </div>
        </div>
      </div>
    </div>
    <div className="flex-1 overflow-y-auto px-4 pb-16 pt-2">
      <div className="max-w-5xl mx-auto space-y-4">
        <TerritorialAdBanner
          onOpenRewardsHub={() => {}}
          variant="feed_inline"
        />
        <OrbitalSatellitesHub inline={true} />
      </div>
    </div>
  </div>
);

const SoccorsoPage = ({ selectedCountry, sponsoredBusinesses = [], weatherAlerts = [], navigateToPage }) => (
  <div className="w-full h-full flex flex-col min-h-screen bg-rose-50 dark:bg-rose-950/20">
    <div className="relative shrink-0 px-4 py-4 sm:px-6 sm:py-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 rounded-2xl bg-rose-500/20 text-rose-600 dark:text-rose-400">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">Soccorso</h1>
            <p className="text-sm text-rose-600/80 dark:text-rose-400/80">Emergenze mondiali, mutuo aiuto, presidi civici</p>
          </div>
        </div>
      </div>
    </div>
    <div className="flex-1 overflow-y-auto px-4 pb-16">
      <WorldEmergencyModal
        isOpen={true}
        onClose={() => setVerticalLevel(0)}
        defaultCountryCode={selectedCountry?.code || 'GLOBAL'}
        weatherAlerts={weatherAlerts}
        inline={true}
      />
    </div>
  </div>
);

const ProfiloPage = ({ currentUser, savedCity, onSaveCity, onOpenPiVerification, onOpenZoneListings, setShowGuides, setShowDriveExport, setShowAuthorshipModal, sponsoredBusinesses = [], t = (k) => k, navigateToPage }) => {
  const [activeTab, setActiveTab] = useState<'wallet' | 'rewards' | 'settings'>('wallet');

  return (
    <div className="w-full h-full flex flex-col min-h-screen bg-emerald-50 dark:bg-emerald-950/20">
      <div className="relative shrink-0 px-4 py-4 sm:px-6 sm:py-6">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 rounded-2xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
              <Wallet className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">Profilo & Wallet</h1>
              <p className="text-sm text-emerald-600/80 dark:text-emerald-400/80">Pi Studio Hub, Impostazioni, Modalità Discreta</p>
            </div>
          </div>
        </div>
      </div>
      {/* TAB NAVIGATION */}
      <div className="px-4 border-b border-emerald-200 dark:border-emerald-800">
        <div className="max-w-5xl mx-auto">
          <div className="flex gap-1 bg-emerald-100 dark:bg-emerald-900/30 rounded-xl p-1">
            <button
              onClick={() => setActiveTab('wallet')}
              className={`flex-1 py-2 px-4 rounded-lg text-xs font-black transition-all ${
                activeTab === 'wallet'
                  ? 'bg-emerald-500 text-white shadow'
                  : 'text-emerald-700 dark:text-emerald-300 hover:text-emerald-900 dark:hover:text-emerald-100'
              }`}
            >
              <Wallet className="w-4 h-4 inline mr-1" /> Wallet
            </button>
            <button
              onClick={() => setActiveTab('rewards')}
              className={`flex-1 py-2 px-4 rounded-lg text-xs font-black transition-all ${
                activeTab === 'rewards'
                  ? 'bg-emerald-500 text-white shadow'
                  : 'text-emerald-700 dark:text-emerald-300 hover:text-emerald-900 dark:hover:text-emerald-100'
              }`}
            >
              <Heart className="w-4 h-4 inline mr-1" /> Rewards
            </button>
            <button
              onClick={() => setActiveTab('settings')}
              className={`flex-1 py-2 px-4 rounded-lg text-xs font-black transition-all ${
                activeTab === 'settings'
                  ? 'bg-emerald-500 text-white shadow'
                  : 'text-emerald-700 dark:text-emerald-300 hover:text-emerald-900 dark:hover:text-emerald-100'
              }`}
            >
              <Settings className="w-4 h-4 inline mr-1" /> Impostazioni
            </button>
          </div>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-4 pb-16">
        <div className="max-w-5xl mx-auto space-y-6">
          {activeTab === 'wallet' && (
            <ProfileWalletModal
              isOpen={true}
              onClose={() => setVerticalLevel(0)}
              savedCity={savedCity}
              onSaveCity={onSaveCity}
              onOpenPiVerification={onOpenPiVerification}
              onOpenZoneListings={onOpenZoneListings}
              onOpenCreatorSpace={() => navigateToPage(3)}
              inline={true}
            />
          )}
          {activeTab === 'rewards' && (
            <PioneerRewardsHubModal
              isOpen={true}
              onClose={() => setVerticalLevel(0)}
              inline={true}
            />
          )}
          {activeTab === 'settings' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  onClick={() => setShowGuides(true)}
                  className="w-full py-3 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 hover:bg-emerald-200 dark:hover:bg-emerald-800/50 text-left text-xs font-bold flex items-center justify-center gap-2 text-emerald-800 dark:text-emerald-200"
                >
                  <Archive className="w-4 h-4" /> <span>Salvavatutto Archive</span>
                </button>
                <button
                  onClick={() => setShowDriveExport(true)}
                  className="w-full py-3 rounded-xl bg-sky-100 dark:bg-sky-900/30 hover:bg-sky-200 dark:hover:bg-sky-800/50 text-left text-xs font-bold flex items-center justify-center gap-2 text-sky-800 dark:text-sky-200"
                >
                  <CloudUpload className="w-4 h-4" /> <span>Drive Exporter</span>
                </button>
                <button
                  onClick={() => setShowAuthorshipModal(true)}
                  className="w-full py-3 rounded-xl bg-violet-100 dark:bg-violet-900/30 hover:bg-violet-200 dark:hover:bg-violet-800/50 text-left text-xs font-bold flex items-center justify-center gap-2 text-violet-800 dark:text-violet-200"
                >
                  <Shield className="w-4 h-4" /> <span>Certificato Autore</span>
                </button>
              </div>
              {/* Privacy: uso della posizione (testo semplice, tradotto) */}
              <div className="p-4 rounded-2xl bg-emerald-100 dark:bg-emerald-900/30 border border-emerald-300 dark:border-emerald-700 space-y-1.5">
                <p className="text-sm font-black text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                  <Shield className="w-4 h-4" /> {t('privacy.title')}
                </p>
                <p className="text-xs text-emerald-700 dark:text-emerald-300 leading-relaxed">{t('privacy.location_use')}</p>
                <p className="text-[11px] text-emerald-600 dark:text-emerald-400">{t('privacy.no_store')}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const HomePage = ({
  listings,
  currentUser,
  activeFilter,
  setActiveFilter,
  searchQuery,
  setSearchQuery,
  viewMode,
  setViewMode,
  resetWorldCount,
  handleResetToWorld,
  focusItalyCount,
  selectedCountry,
  setSelectedCountry,
  countrySelectCount,
  openPiHubCount,
  openAdModalCount,
  openVoiceChatCount,
  isDiscreetMode,
  handleToggleDiscreetMode,
  proximityPreference,
  setProximityPreference,
  handleTriggerHandshake,
  handleBuildingSelect,
  handleOpenAdHub,
  setShowTutorModal,
  activeSatelliteChannel,
  setActiveSatelliteChannel,
  focusedSatelliteId,
  setFocusedSatelliteId,
  focusSatelliteTrigger,
  setFocusSatelliteTrigger,
  setShowCreateModal,
  globeAction,
  sponsoredBusinesses = [],
  verticalLevel = 0,
}) => {
  const globeRef = React.useRef(null);
  return (
    <div className="w-full h-full flex flex-col bg-black">
      {/* Globo a schermo pieno edge-to-edge (nessun header) */}
      <div className="flex-1 min-h-0 w-full relative">
        <MapView3DContainer
          ref={globeRef}
          hideOverlayBars={true}
          globeAction={globeAction}
          listings={listings}
          currentProfile={currentUser}
          filter={activeFilter}
          searchQuery={searchQuery}
          viewMode="GLOBO"
          onViewModeChange={setViewMode}
          onResetFilter={() => { setActiveFilter(null); setSearchQuery(''); }}
          resetWorldTrigger={resetWorldCount}
          onResetToWorld={handleResetToWorld}
          focusItalyTrigger={focusItalyCount}
          selectedCountryId={selectedCountry?.id || null}
          countrySelectTrigger={countrySelectCount}
          onSelectCountry={setSelectedCountry}
          openPiHubTrigger={openPiHubCount}
          openAdModalTrigger={openAdModalCount}
          openVoiceChatTrigger={openVoiceChatCount}
          isDiscreetMode={isDiscreetMode}
          onToggleDiscreetMode={handleToggleDiscreetMode}
          proximityPreference={proximityPreference}
          onProximityPreferenceChange={setProximityPreference}
          onTriggerHandshake={handleTriggerHandshake}
          onSelectListing={handleBuildingSelect}
          onOpenAdHub={handleOpenAdHub}
          onOpenCreateListing={() => setShowCreateModal(true)}
          onOpenTutor={() => setShowTutorModal(true)}
          activeSatelliteChannel={activeSatelliteChannel}
          onActiveSatelliteChannelChange={setActiveSatelliteChannel}
          focusedSatelliteId={focusedSatelliteId}
          focusSatelliteTrigger={focusSatelliteTrigger}
          isActiveLevel={verticalLevel === 0}
          onOpenSatellite={(channel) => setActiveSatelliteChannel(channel)}
        />
      </div>
    </div>
  );
};

const MappaPage = ({
  targetCoords,
  selectedCountry,
  handleBuildingSelect,
  isFullscreenMap,
  handleToggleFullscreen,
  activeSatelliteChannel,
  handleOpenVoiceChatForStore,
  setSelectedExternalPlace,
  activeFilter,
  listings,
  sponsoredBusinesses,
  creatorPromos,
  goVerticalDown,
  onLocationChange,
}) => {
  const [pendingRoute, setPendingRoute] = React.useState(null);
  React.useEffect(() => {
    try {
      const pending = sessionStorage.getItem('pendingRoute');
      if (pending) {
        setPendingRoute(JSON.parse(pending));
        sessionStorage.removeItem('pendingRoute');
      }
    } catch {}
  }, []);
  return (
  <div className="w-full h-full flex flex-col min-h-screen bg-cyan-50 dark:bg-cyan-950/20">
    <div className="relative shrink-0 px-4 py-4 sm:px-6 sm:py-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 rounded-2xl bg-cyan-500/20 text-cyan-600 dark:text-cyan-400">
            <Map className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">Mappa 3D</h1>
            <p className="text-sm text-cyan-600/80 dark:text-cyan-400/80">GPS, Strade/Edifici Reali, OSRM, Meteo Integrato, Webcam</p>
          </div>
        </div>
      </div>
    </div>
    <div className="flex-1 overflow-y-auto px-4 pb-16">
      <Urbano3D
        centroLat={targetCoords?.lat ?? selectedCountry?.lat}
        centroLng={targetCoords?.lng ?? selectedCountry?.lng}
        lat={targetCoords?.lat ?? selectedCountry?.lat}
        lng={targetCoords?.lng ?? selectedCountry?.lng}
        onBazarSelect={handleBuildingSelect}
        countryName={selectedCountry?.name || 'Territorio'}
        isFullscreen={isFullscreenMap}
        onToggleFullscreen={handleToggleFullscreen}
        activeChannel={activeSatelliteChannel}
        placeData={selectedCountry && geoOk(selectedCountry) ? {
          name: selectedCountry.capital || selectedCountry.name,
          displayName: selectedCountry.capital ? `${selectedCountry.capital}, ${selectedCountry.name}` : selectedCountry.name,
          countryName: selectedCountry.name,
          countryCode: selectedCountry.code || 'GLOBO',
          flag: selectedCountry.flag,
          language: selectedCountry.language || { name: selectedCountry.lang || 'Lingua Locale' },
          currency: selectedCountry.currencyData || { code: selectedCountry.currency || 'EUR', symbol: '€' },
          lat: selectedCountry.lat,
          lng: selectedCountry.lng,
          timezone: selectedCountry.timezone,
        } : null}
        onLocationChange={(place) => {
          if (place && isValidCoord(place.lat, place.lng)) {
            if (onLocationChange) onLocationChange(place);
          }}
        }
        pendingRoute={pendingRoute}
        filter={activeFilter}
        filteredListings={listings}
        onSelectListing={handleBuildingSelect}
        selectedListing={null}
        onBackToGlobe={() => { goVerticalDown(); }}
        sponsoredBusinesses={sponsoredBusinesses}
        creatorPromos={creatorPromos}
        onOpenVoiceChat={handleOpenVoiceChatForStore}
        onSelectExternalPlace={setSelectedExternalPlace}
      />
    </div>
  </div>
  );
};

const Km0Page = ({ listings, currentUser, activeFilter, searchQuery, isDiscreetMode, handleToggleDiscreetMode, sponsoredBusinesses = [] }) => (
  <div className="w-full h-full flex flex-col min-h-screen bg-emerald-50 dark:bg-emerald-950/20">
    <div className="relative shrink-0 px-4 py-4 sm:px-6 sm:py-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 rounded-2xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
            <TreePine className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">Km 0</h1>
            <p className="text-sm text-emerald-600/80 dark:text-emerald-400/80">Agricoltura, macelleria, ittico e produttori locali a filiera corta</p>
          </div>
        </div>
      </div>
    </div>
    <div className="flex-1 overflow-y-auto px-4 pb-16">
      <VetrinaKmZero
        listings={listings}
        currentProfile={currentUser}
        filter={activeFilter}
        searchQuery={searchQuery}
        onResetFilter={() => { }}
        isDiscreetMode={isDiscreetMode}
        onToggleDiscreetMode={handleToggleDiscreetMode}
      />
    </div>
  </div>
);

const MarketplacePage = ({ listings, currentUser, activeFilter, searchQuery, isDiscreetMode, handleToggleDiscreetMode, selectedCategory, setSelectedCategory, viewMode, setViewMode, proximityPreference, setProximityPreference, sponsoredBusinesses = [] }) => (
  <div className="w-full h-full flex flex-col min-h-screen bg-purple-50 dark:bg-purple-950/20">
    <div className="relative shrink-0 px-4 py-4 sm:px-6 sm:py-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 rounded-2xl bg-purple-500/20 text-purple-600 dark:text-purple-400">
            <ShoppingBag className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">Marketplace Interno</h1>
            <p className="text-sm text-purple-600/80 dark:text-purple-400/80">Merce comune, baratto e lavoro</p>
          </div>
        </div>
      </div>
    </div>
    <div className="flex-1 overflow-y-auto px-4 pb-16">
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="flex flex-wrap gap-2 mb-4">
          {['NEAR_YOU', 'COMMUNITY', 'EVERYWHERE'].map((pref) => (
            <button
              key={pref}
              onClick={() => setProximityPreference(pref)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                proximityPreference === pref
                  ? 'bg-[#00ff66] text-black font-black'
                  : 'bg-purple-100 dark:bg-purple-900/30 hover:bg-purple-200 dark:hover:bg-purple-800/50 text-purple-800 dark:text-purple-200'
              }`}
            >
              <span>{pref === 'NEAR_YOU' ? '📍 ≤25km' : pref === 'COMMUNITY' ? '🏘️ ≤80km' : '🌍 Mondo'}</span>
            </button>
          ))}
        </div>
        <GlobalMarketplaceView
          listings={listings}
          currentProfile={currentUser}
          filter={activeFilter}
          searchQuery={searchQuery}
          onResetFilter={() => { }}
          isDiscreetMode={isDiscreetMode}
          onToggleDiscreetMode={handleToggleDiscreetMode}
        />
      </div>
    </div>
  </div>
);

const MarketEsterniPage = ({ currentUser, selectedCountry }) => {
  const [channel, setChannel] = React.useState(() => (isPiBrowser() ? 'pi' : 'external'));
  const countryCode = selectedCountry?.code || 'GLOBAL';
  const subId = getSubId();
  return (
    <div className="w-full h-full flex flex-col min-h-screen bg-orange-50 dark:bg-orange-950/20">
      <div className="relative shrink-0 px-4 py-4 sm:px-6 sm:py-6">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-3 rounded-2xl bg-orange-500/20 text-orange-600 dark:text-orange-400">
              <ExternalLink className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">Market Esterni</h1>
              <p className="text-sm text-orange-600/80 dark:text-orange-400/80">Partner, Gift Card, eSIM, Wallet</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setChannel('pi')}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition-all ${channel === 'pi' ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700' : 'bg-orange-100 dark:bg-orange-900/30 text-orange-800 dark:text-orange-200 border-orange-300 dark:border-orange-700'}`}
            >
              π Canale Pi
            </button>
            <button
              onClick={() => setChannel('external')}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition-all ${channel === 'external' ? 'bg-orange-100 dark:bg-orange-900/30 text-orange-800 dark:text-orange-200 border-orange-300 dark:border-orange-700' : 'bg-orange-100 dark:bg-orange-900/30 text-orange-800 dark:text-orange-200 border-orange-300 dark:border-orange-700'}`}
            >
              🌐 Canale Esterno
            </button>
            <span className="px-2 py-1 rounded-full text-[10px] text-orange-700 dark:text-orange-300 bg-orange-100 dark:bg-orange-900/30 border border-orange-300 dark:border-orange-700">
              {countryCode}
            </span>
          </div>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-4 pb-16 pt-2">
        <div className="max-w-5xl mx-auto">
          <AffiliateMarket countryCode={countryCode} channel={channel} subId={subId} />
        </div>
      </div>
    </div>
  );
};

const ActionFlowPage = ({ sponsoredBusinesses = [] }) => (
  <div className="w-full h-full flex flex-col min-h-screen bg-violet-50 dark:bg-violet-950/20">
    <div className="relative shrink-0 px-4 py-4 sm:px-6 sm:py-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-violet-500/20 text-violet-600 dark:text-violet-400">
            <Gamepad2 className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">ActionFlow · Airdrop</h1>
            <p className="text-sm text-violet-600/80 dark:text-violet-400/80">Solo campagne ufficiali verificate · blocco link non certificati</p>
          </div>
        </div>
      </div>
    </div>
    <div className="flex-1 overflow-y-auto px-4 pb-16 pt-2">
      <div className="max-w-5xl mx-auto">
        <ActionFlowAirdrops />
      </div>
    </div>
  </div>
);

// ============================================================================
// PageShell: contenitore pagina a schermo pieno (nessuna barra fissa).
// La navigazione (Indietro / Home / Esci) è demandata al FloatingMenu globale.
// ============================================================================
const PageShell = ({ onBack, onHome, children, active = true }) => (
  <div className="relative w-full h-full flex flex-col bg-black">{children}</div>
);

function Have2WantPlusMain() {
  const { user, updateUser } = useAuth();
  const { t, lang, selection, setLang, setGeoCountry } = useLanguage();
  const [showLangModal, setShowLangModal] = useState(false);

  const [activeFilter, setActiveFilter] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isDiscreetMode, setIsDiscreetMode] = useState(true);
  const [proximityPreference, setProximityPreference] = useState('EVERYWHERE');
  const [showProximityMenu, setShowProximityMenu] = useState(false);
  const [showFilterMenu, setShowFilterMenu] = useState(false);

  const [viewMode, setViewMode] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const v = (params.get('view') || params.get('tab') || '').toLowerCase();
      if (v === 'bacheca' || v === 'home' || window.location.hash === '#home' || window.location.hash === '#bacheca') {
        return 'BACHECA';
      }
    }
    return 'GLOBO';
  });
  const [resetWorldCount, setResetWorldCount] = useState(0);

  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [selectedDedicatedCategory, setSelectedDedicatedCategory] = useState(null);

  const [isClassicMode, setIsClassicMode] = useState(false);

  const [listings, setListings] = useState(INITIAL_LISTINGS);
  const [guides, setGuides] = useState(SALVAVATUTTO_GUIDES);

  useEffect(() => {
    const unsubscribe = subscribeToCloudListings((cloudListings) => {
      if (cloudListings && cloudListings.length > 0) {
        setListings((prev) => {
          const cloudIds = new Set(cloudListings.map((c) => c.id));
          const localRemaining = prev.filter((p) => !cloudIds.has(p.id));
          return [...cloudListings, ...localRemaining];
        });
      }
    });
    return () => unsubscribe();
  }, []);

  // Tracciamento multicanale: salva il canale di arrivo (?ch=tg1,tg2,wa1,wa2,wechat)
  useEffect(() => {
    captureArrivalChannel();
  }, []);

  const listingsCountsByCategory = useMemo(() => {
    const counts = {};
    listings.forEach((item) => {
      const cat = item.category || item.category_key;
      if (cat) counts[cat] = (counts[cat] || 0) + 1;
    });
    return counts;
  }, [listings]);

  const [selectedHandshakeListing, setSelectedHandshakeListing] = useState(null);
  const [selectedListingForDetail, setSelectedListingForDetail] = useState(null);
  // Chat attiva (T rovesciata) con UID Pi reale del venditore
  const [activeChat, setActiveChat] = useState(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showAIAssistant, setShowAIAssistant] = useState(false);
  const [showMeetingPoints, setShowMeetingPoints] = useState(false);
  const [showGuides, setShowGuides] = useState(false);
  const [showDriveExport, setShowDriveExport] = useState(false);
  const [showLegalShield, setShowLegalShield] = useState(false);
  const [showAdHub, setShowAdHub] = useState(false);
  const [showProfileWalletModal, setShowProfileWalletModal] = useState(false);
  const [showCreativeStudio, setShowCreativeStudio] = useState(false);
  const [showVideoCreator, setShowVideoCreator] = useState(false);
  const [showPiAds, setShowPiAds] = useState(false);
  const [showAuthorshipModal, setShowAuthorshipModal] = useState(false);
  const [showEmergencyModal, setShowEmergencyModal] = useState(false);
  const [showCarpoolModal, setShowCarpoolModal] = useState(false);
  const [showCraftMemoryModal, setShowCraftMemoryModal] = useState(false);
  const [activeSatelliteChannel, setActiveSatelliteChannel] = useState(null);
  const [focusedSatelliteId, setFocusedSatelliteId] = useState(null);
  const [focusSatelliteTrigger, setFocusSatelliteTrigger] = useState(0);
  const [showPiVerification, setShowPiVerification] = useState(false);
  const [savedCity, setSavedCity] = useState(user?.city || '');
  const [sponsoredBusinesses, setSponsoredBusinesses] = useState([]);
  const [creatorPromos, setCreatorPromos] = useState([]);
  const [shops, setShops] = useState([]);
  const [activeCategoryKey, setActiveCategoryKey] = useState('ALL');

  // publishCreatorPromoToCloud è fornito da firestoreService.ts (Firestore reale)
  // upvoteGuideInCloud è importato da firestoreService.ts (Firestore reale)

  const PAGE_ORDER = [
    // 11 pagine in un anello circolare (HOME è separata, non nel carousel)
    { id: 'soccorso', label: 'Soccorso', icon: AlertTriangle, color: '#ef4444', channel: 'EMERGENCY', branch: 'left' },
    { id: 'pubblicita', label: 'Crea Pubblicità', icon: Megaphone, color: '#ffd700', channel: 'CREATOR_ADS', branch: 'left' },
    { id: 'vetrina_pin', label: 'Pubblicità sul Territorio', icon: MapPin, color: '#ffd700', channel: null, branch: 'left' },
    { id: 'defiance', label: 'Defiance Pulse', icon: Film, color: '#ec4899', channel: 'DEFIANCE_PULSE', branch: 'left' },
    { id: 'chat', label: 'Chat & Videochat', icon: MessageSquare, color: '#22c55e', channel: 'CHAT', branch: 'left' },
    { id: 'marketplace', label: 'Marketplace Interno', icon: ShoppingBag, color: '#a855f7', channel: 'SUPERMARKET', branch: 'right' },
    { id: 'market_esterni', label: 'Marketplace Esterno', icon: ExternalLink, color: '#f97316', channel: 'EXTERNAL', branch: 'right' },
    { id: 'km0', label: 'Km 0', icon: TreePine, color: '#10b981', channel: 'KMZERO', branch: 'right' },
    { id: 'actionflow', label: 'ActionFlow Hub', icon: Gamepad2, color: '#8b5cf6', channel: 'ACTIONFLOW', branch: 'right' },
    { id: 'supply_compare', label: 'Confronta & Risparmia', icon: Building2, color: '#14b8a6', channel: 'SUPPLY_COMPARE', branch: 'right' },
    { id: 'profilo', label: 'Profilo & Wallet', icon: Wallet, color: '#10b981', channel: 'PROFILE', branch: 'right' },
  ];
  // HOME è separata dal carousel - gestita tramite verticalLevel
  // Percorso di navigazione Meteo (Livello 3): il PIN/destinazione selezionato sulla mappa WEATHER alimenta i dati meteo
  const METEO_NAV = 3;
  const [currentPageIndex, setCurrentPageIndex] = useState(0); // Partiamo dalla prima pagina (Soccorso)
  const [verticalLevel, setVerticalLevel] = useState(0); // 0=Home, 1=GEO, 2=MAPPA, 3=METEO
  // homeActive: true quando l'utente è su HOME (verticalLevel 0) -> globo riceve touch, carousel no
  const homeActive = verticalLevel === 0;
  /** @type {{ lat: number; lng: number } | null} */
  const [targetCoords, setTargetCoords] = useState(null);
  // Allerte meteo inoltrate al canale EMERGENCY / Soccorso (pagina 0)
  const [weatherAlerts, setWeatherAlerts] = useState([]);
  // Azione comando per il Globo (eseguita da MapView3DContainer)
  const [globeAction, setGlobeAction] = useState(null);
  const globeActionSeq = useRef(0);
  const dispatchGlobeAction = (id) => {
    globeActionSeq.current += 1;
    setGlobeAction({ id, seq: globeActionSeq.current });
  };
  const scrollContainerRef = useRef(null);
  const touchStartXRef = useRef(null);
  const touchLastXRef = useRef(null);
  const currentPageIndexRef = useRef(currentPageIndex);
  // Lock durante lo scorrimento smooth programmatico: evita che i listener di scroll
  // (syncPageFromScroll / handleScroll) sovrascrivano l'indice a metà animazione.
  const isProgrammaticScrollRef = useRef(false);
  const programmaticScrollTimerRef = useRef(null);
  const scrollTimeoutRef = useRef(null);
  const globeRef = React.useRef(null);
  // Riferimenti diretti agli elementi pagina per aggiornamento class sincrono (guard-check)
  const pageElementsRef = useRef([]);

  // Sync DOM classes for guard-check - useLayoutEffect for synchronous DOM updates
  useLayoutEffect(() => {
    pageElementsRef.current.forEach((el, i) => {
      if (!el) return;
      if (i === currentPageIndex) {
        el.classList.add('pointer-events-auto', 'z-20');
        el.classList.remove('invisible', 'pointer-events-none');
      } else {
        el.classList.add('invisible', 'pointer-events-none');
        el.classList.remove('pointer-events-auto', 'z-20');
      }
    });
  }, [currentPageIndex]);

  // Helper: valida coordinate geografiche reali (no Null Island, no fallback Roma)
  const geoOk = (c) => !!c && Number.isFinite(c.lat) && Number.isFinite(c.lng) &&
    Math.abs(c.lat) <= 90 && Math.abs(c.lng) <= 180;

  // Geolocalizzazione reale dell'utente (sostituisce fallback silenzioso su Roma)
  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setTargetCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        },
        (err) => {
          console.info('[Geolocation] Non disponibile o negata:', err.message);
          // Non impostiamo fallback - l'utente selezionerà il paese dal globo o dal profilo
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 5 * 60 * 1000 }
      );
    }
  }, []);

  // Touch swipe state (funziona su tutte le pagine)
  const [touchStart, setTouchStart] = useState(null);
  const [isSwiping, setIsSwiping] = useState(false);
  const swipeThreshold = 200;
  const verticalSwipeThreshold = 200;
  const swipeCooldown = 800;
  const lastSwipeTimeRef = useRef(0);

  // Auto-rotation state
  const [isAutoRotating, setIsAutoRotating] = useState(false);
  const autoRotateTimerRef = useRef(null);
  const AUTO_ROTATE_INTERVAL = 6000;

  // Auto-hide controls state
  const [showControls, setShowControls] = useState(true);
  const controlHideTimerRef = useRef(null);

  // Theme context
  const { theme, resolvedTheme, setTheme, toggleTheme } = useTheme();

const TOTAL_PAGES = PAGE_ORDER.length; // 11

// Helper per rotazione circolare infinita (modulo 11)
const wrapIndex = (index) => ((index % TOTAL_PAGES) + TOTAL_PAGES) % TOTAL_PAGES;

const navigateToPage = useCallback((rawIndex, { fromAutoRotate = false } = {}) => {
  const targetIndex = wrapIndex(rawIndex);

  // Stop auto-rotation only on manual navigation
  if (isAutoRotating && !fromAutoRotate) {
    setIsAutoRotating(false);
    if (autoRotateTimerRef.current) {
      clearInterval(autoRotateTimerRef.current);
      autoRotateTimerRef.current = null;
    }
  }

  // flushSync forces synchronous state update AND DOM class updates
  flushSync(() => {
    setCurrentPageIndex(targetIndex);
    setVerticalLevel(0);
    // Sync DOM classes immediately for guard check
    pageElementsRef.current.forEach((el, i) => {
      if (!el) return;
      if (i === targetIndex) {
        el.classList.add('pointer-events-auto', 'z-20');
        el.classList.remove('invisible', 'pointer-events-none');
      } else {
        el.classList.add('invisible', 'pointer-events-none');
        el.classList.remove('pointer-events-auto', 'z-20');
      }
    });
  });
  const page = PAGE_ORDER[targetIndex];
  if (page.channel) {
    setActiveSatelliteChannel(page.channel);
  } else {
    setActiveSatelliteChannel(null);
  }

  // Scroll istantaneo per triggerare syncPageFromScroll sincronamente
  const el = scrollContainerRef.current;
  if (!el) return;

  el.scrollLeft = targetIndex * el.clientWidth;
}, [isAutoRotating]);

  // Auto-rotation effect - stops on any user interaction
  useEffect(() => {
    if (isAutoRotating) {
      autoRotateTimerRef.current = setInterval(() => {
        const nextIndex = (currentPageIndex + 1) % PAGE_ORDER.length;
        navigateToPage(nextIndex, { fromAutoRotate: true });
      }, AUTO_ROTATE_INTERVAL);
    } else {
      if (autoRotateTimerRef.current) {
        clearInterval(autoRotateTimerRef.current);
        autoRotateTimerRef.current = null;
      }
    }
    return () => {
      if (autoRotateTimerRef.current) {
        clearInterval(autoRotateTimerRef.current);
        autoRotateTimerRef.current = null;
      }
    };
  }, [isAutoRotating, currentPageIndex]);

  const syncPageFromScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el || el.clientWidth === 0) return;

    const rawIndex = Math.round(el.scrollLeft / el.clientWidth);
    const nextIndex = wrapIndex(rawIndex);

    setCurrentPageIndex((prev) => (prev !== nextIndex ? nextIndex : prev));
  }, []);

  const handleCarouselTouchStart = (e) => {
    // Stop auto-rotation on manual carousel interaction
    if (isAutoRotating) {
      setIsAutoRotating(false);
      if (autoRotateTimerRef.current) {
        clearInterval(autoRotateTimerRef.current);
        autoRotateTimerRef.current = null;
      }
    }
    if (e.touches && e.touches[0]) {
      touchStartXRef.current = e.touches[0].clientX;
      touchLastXRef.current = e.touches[0].clientX;
    }
  };

  const handleCarouselTouchMove = (e) => {
    if (e.touches && e.touches[0]) {
      touchLastXRef.current = e.touches[0].clientX;
    }
  };

  const handleCarouselTouchEnd = () => {
    if (touchStartXRef.current === null || touchLastXRef.current === null) return;
    const deltaX = touchStartXRef.current - touchLastXRef.current;
    touchStartXRef.current = null;
    touchLastXRef.current = null;
    if (Math.abs(deltaX) < 40) return;
    const c = scrollContainerRef.current;
    if (!c) return;
    const cur = currentPageIndexRef.current;
    const scrolledIdx = wrapIndex(Math.round(c.scrollLeft / Math.max(1, c.clientWidth)));
    if (scrolledIdx === cur) {
      const targetIdx = deltaX > 0 ? wrapIndex(cur + 1) : wrapIndex(cur - 1);
      if (targetIdx !== cur) {
        isProgrammaticScrollRef.current = true;
        c.scrollTo({ left: targetIdx * c.clientWidth, behavior: 'smooth' });
        currentPageIndexRef.current = targetIdx;
        setCurrentPageIndex(targetIdx);
        window.clearTimeout(programmaticScrollTimerRef.current);
        programmaticScrollTimerRef.current = window.setTimeout(() => {
          isProgrammaticScrollRef.current = false;
        }, 500);
      }
    }
  };

  useEffect(() => {
    currentPageIndexRef.current = currentPageIndex;
  }, [currentPageIndex]);

  useEffect(() => {
    const c = scrollContainerRef.current;
    if (!c) return;

    const syncIndex = (i) => {
      // Update DOM classes directly - try ref first, fallback to querySelector
      for (let idx = 0; idx <= 10; idx++) {
        const el = pageElementsRef.current[idx] || document.querySelector('[data-page-index="' + idx + '"]');
        if (!el) continue;
        if (idx === i) {
          el.classList.add('pointer-events-auto', 'z-20');
          el.classList.remove('invisible', 'pointer-events-none');
        } else {
          el.classList.add('invisible', 'pointer-events-none');
          el.classList.remove('pointer-events-auto', 'z-20');
        }
      }
      flushSync(() => setCurrentPageIndex(prev => prev === i ? prev : i));
    };

    const syncIndexFromScroll = () => {
      const i = Math.max(0, Math.min(10, Math.round(c.scrollLeft / Math.max(1, c.clientWidth))));
      syncIndex(i);
    };

    const handleScroll = () => {
      syncIndexFromScroll();
    };

    const handleScrollEnd = () => {
      requestAnimationFrame(() => {
        syncIndexFromScroll();
      });
    };

    c.addEventListener('scroll', handleScroll, { passive: true });
    c.addEventListener('scrollend', handleScrollEnd, { passive: true });

    return () => {
      c.removeEventListener('scroll', handleScroll);
      c.removeEventListener('scrollend', handleScrollEnd);
    };
  }, []);

  useEffect(() => {
    const c = scrollContainerRef.current;
    if (!c) return;

    // Native touch listeners for CDP compatibility (bypass React synthetic events)
    const onTouchStart = (e) => {
      if (isAutoRotating) {
        setIsAutoRotating(false);
        if (autoRotateTimerRef.current) {
          clearInterval(autoRotateTimerRef.current);
          autoRotateTimerRef.current = null;
        }
      }
      if (e.touches && e.touches[0]) {
        touchStartXRef.current = e.touches[0].clientX;
        touchLastXRef.current = e.touches[0].clientX;
      }
    };

    const onTouchMove = (e) => {
      if (e.touches && e.touches[0]) {
        touchLastXRef.current = e.touches[0].clientX;
      }
    };

    const onTouchEnd = () => {
      if (touchStartXRef.current === null || touchLastXRef.current === null) return;
      const deltaX = touchStartXRef.current - touchLastXRef.current;
      touchStartXRef.current = null;
      touchLastXRef.current = null;
      if (Math.abs(deltaX) < 40) return;
      const el = scrollContainerRef.current;
      if (!el) return;
      const cur = currentPageIndexRef.current;
      const scrolledIdx = wrapIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
      if (scrolledIdx === cur) {
        const targetIdx = deltaX > 0 ? wrapIndex(cur + 1) : wrapIndex(cur - 1);
        if (targetIdx !== cur) {
          isProgrammaticScrollRef.current = true;
          el.scrollTo({ left: targetIdx * el.clientWidth, behavior: 'smooth' });
          currentPageIndexRef.current = targetIdx;
          setCurrentPageIndex(targetIdx);
          window.clearTimeout(programmaticScrollTimerRef.current);
          programmaticScrollTimerRef.current = window.setTimeout(() => {
            isProgrammaticScrollRef.current = false;
          }, 450);
        }
      }
    };

    c.addEventListener('touchstart', onTouchStart, { passive: true });
    c.addEventListener('touchmove', onTouchMove, { passive: true });
    c.addEventListener('touchend', onTouchEnd, { passive: true });
    c.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      c.removeEventListener('touchstart', onTouchStart);
      c.removeEventListener('touchmove', onTouchMove);
      c.removeEventListener('touchend', onTouchEnd);
      c.removeEventListener('touchcancel', onTouchEnd);
    };
  }, []);

  const goVerticalUp = () => {
    flushSync(() => setVerticalLevel((prev) => Math.min(prev + 1, 3)));
  };

  const goVerticalDown = () => {
    flushSync(() => setVerticalLevel((prev) => Math.max(prev - 1, 0)));
  };

  const [resolvingCoords, setResolvingCoords] = useState(false);

  const resolveCountryFromCoords = useCallback((lat, lng) => {
    if (!isValidCoord(lat, lng)) return null;
    let best = null;
    let bestDist = Infinity;
    for (const c of WORLD_COUNTRIES) {
      if (isValidCoord(c.lat, c.lng)) {
        const d = haversineDistanceKm(lat, lng, c.lat, c.lng);
        if (d < bestDist) {
          bestDist = d;
          best = c;
        }
      }
    }
    return bestDist < 800 ? best : null;
  }, []);

  const [selectedCountry, setSelectedCountry] = useState(null);

  // Sincronizza il Paese GEO per la deduzione automatica della lingua
  useEffect(() => {
    setGeoCountry(selectedCountry?.code || null);
  }, [selectedCountry?.code, setGeoCountry]);

  useEffect(() => {
    if (!targetCoords || resolvingCoords) return;
    setResolvingCoords(true);
    const country = resolveCountryFromCoords(targetCoords.lat, targetCoords.lng);
    setResolvingCoords(false);
    if (country && (!selectedCountry || selectedCountry.code !== country.code)) {
      setSelectedCountry(country);
    }
  }, [targetCoords, resolvingCoords, resolveCountryFromCoords, selectedCountry]);

  // Aggiorna targetCoords + selectedCountry dalla selezione punto sulla Mappa 3D
  const handleMapLocationChange = (place) => {
    if (!place || !isValidCoord(place.lat, place.lng)) return;
    setTargetCoords({
      lat: place.lat,
      lng: place.lng,
      countryName: place.countryName || place.name || '',
      countryCode: place.countryCode || 'GLOBAL',
    });
    const country = resolveCountryFromCoords(place.lat, place.lng);
    if (country) setSelectedCountry(country);
  };

  // METEO_NAV: collega il PIN/destinazione del Livello 3 (WEATHER) ai dati meteo e al percorso meteo.
  // Aggiorna solo targetCoords (il PIN) per non ri-triggerare l'effetto [selectedCountryId] (no loop di render).
  const handleMeteoNav = (place) => {
    if (!place || !isValidCoord(place.lat, place.lng)) return;
    setTargetCoords({
      lat: place.lat,
      lng: place.lng,
      countryName: place.countryName || place.name || '',
      countryCode: place.countryCode || 'GLOBAL',
    });
    setCurrentPageIndex(0);
    setVerticalLevel(METEO_NAV);
  };

  const onSaveCity = (city) => {
    const cleaned = city.trim();
    setSavedCity(cleaned);
    if (updateUser && user) {
      updateUser({ ...user, city: cleaned });
    }
    toast.success(
      cleaned
        ? `📍 Zona salvata nel profilo: ${cleaned}`
        : '📍 Zona del profilo rimossa'
    );
  };

  const onOpenPiVerification = () => {
    setShowPiVerification(true);
  };

  const onOpenZoneListings = () => {
    if (!savedCity) {
      toast.info('Nessuna zona salvata nel profilo');
      return;
    }
    navigateToPage(5);
    toast.info(`📍 Apertura annunci per: ${savedCity}`);
  };

  useEffect(() => {
    setActiveSatelliteChannel(null);
  }, [verticalLevel]);

  const shouldMountPage = (index) => true;

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'ArrowLeft') {
        navigateToPage(currentPageIndex - 1);
      } else if (e.key === 'ArrowRight') {
        navigateToPage(currentPageIndex + 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentPageIndex]);

  useEffect(() => {
    if (scrollContainerRef.current) {
      const targetElement = scrollContainerRef.current.children[0];
      if (targetElement) {
        // Forza lo scroll immediato e preciso al primo elemento del carousel
        targetElement.scrollIntoView({ behavior: 'auto', block: 'nearest', inline: 'start' });
      }
    }
  }, []);

  // Scroll listener DISABILITATO: causava salti multi-pagina durante lo swipe.
  // La navigazione è ora gestita esclusivamente dal touch handler globale (sopra).
  // useEffect(() => { ... }, [currentPageIndex]);

  // Touch swipe handler - Browser-driven axis routing via touch-action CSS
  // Vertical stack: touch-action pan-y. Carousel: touch-action pan-x.
  // NO JS arbitration of axes, NO modulo 11 wrap.
  useEffect(() => {
    const isSwipingRef = { current: false };
    const SWIPE_COOLDOWN_MS = 500;

    const handleTouchStart = (e) => {
      // Pausa auto-rotazione al tocco
      if (isAutoRotating) {
        setIsAutoRotating(false);
        if (autoRotateTimerRef.current) {
          clearInterval(autoRotateTimerRef.current);
          autoRotateTimerRef.current = null;
        }
      }
      // Ignora se il tocco è su un elemento interattivo
      const target = e.target;
      if (target instanceof HTMLElement) {
        const tag = target.tagName.toLowerCase();
        const isInteractive = ['button', 'input', 'select', 'textarea', 'a'].includes(tag) ||
          target.closest('button, [role="button"], .no-swipe, input, select, textarea, a, [data-no-swipe]');
        if (isInteractive) return;
      }
      const touch = e.touches[0];
      setTouchStart({ x: touch.clientX, y: touch.clientY });
      setIsSwiping(false);
      setShowControls(true);
      resetControlHideTimer();
    };

    const handleTouchMove = (e) => {
      if (!touchStart) return;
      const touch = e.touches[0];
      const deltaX = touch.clientX - touchStart.x;
      const deltaY = touch.clientY - touchStart.y;
      const absDeltaX = Math.abs(deltaX);
      const absDeltaY = Math.abs(deltaY);

      // Mark as swiping if any axis exceeds threshold
      if (absDeltaX > swipeThreshold || absDeltaY > swipeThreshold) {
        setIsSwiping(true);
      }
    };

    const handleTouchEnd = (e) => {
      if (!touchStart) return;
      const now = Date.now();
      if (now - lastSwipeTimeRef.current < SWIPE_COOLDOWN_MS) {
        setTouchStart(null);
        setIsSwiping(false);
        return;
      }
      if (isSwipingRef.current) {
        setTouchStart(null);
        setIsSwiping(false);
        return;
      }
      isSwipingRef.current = true;

      const touch = e.changedTouches[0];
      const deltaX = touch.clientX - touchStart.x;
      const deltaY = touch.clientY - touchStart.y;
      const absDeltaX = Math.abs(deltaX);
      const absDeltaY = Math.abs(deltaY);

      // Vertical UP on level 0 (HOME) -> go to GEO (level 1)
      if (verticalLevel === 0 && absDeltaY > verticalSwipeThreshold && deltaY < 0) {
        lastSwipeTimeRef.current = now;
        goVerticalUp();
      }
      // Vertical DOWN on levels 1-3 -> go back to HOME (level 0)
      else if (verticalLevel > 0 && absDeltaY > verticalSwipeThreshold && deltaY > 0) {
        lastSwipeTimeRef.current = now;
        goVerticalDown();
      }
      // Horizontal navigation fallback for CDP/events not caught by carousel handlers
      else if (verticalLevel === 0 && absDeltaX > swipeThreshold) {
        lastSwipeTimeRef.current = now;
        if (deltaX < 0) {
          const nextIndex = wrapIndex(currentPageIndex + 1);
          navigateToPage(nextIndex);
        } else {
          const prevIndex = wrapIndex(currentPageIndex - 1);
          navigateToPage(prevIndex);
        }
      }

      setTouchStart(null);
      setIsSwiping(false);
      isSwipingRef.current = false;
      resetControlHideTimer();
    };

    // Global listeners on window - NO canvas exclusion, let touch-action CSS handle routing
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });

    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
    };
  }, [currentPageIndex, verticalLevel, touchStart, navigateToPage, goVerticalUp, goVerticalDown]);

  // Auto-hide controls timer
  const resetControlHideTimer = useCallback(() => {
    if (controlHideTimerRef.current) {
      clearTimeout(controlHideTimerRef.current);
    }
    setShowControls(true);
    controlHideTimerRef.current = setTimeout(() => {
      setShowControls(false);
    }, 3000);
  }, []);

  // Mostra controlli su interazione mouse/tastiera
  useEffect(() => {
    const handleUserInteraction = () => {
      setShowControls(true);
      resetControlHideTimer();
    };
    window.addEventListener('mousemove', handleUserInteraction, { passive: true });
    window.addEventListener('keydown', handleUserInteraction, { passive: true });
    window.addEventListener('click', handleUserInteraction, { passive: true });
    return () => {
      window.removeEventListener('mousemove', handleUserInteraction);
      window.removeEventListener('keydown', handleUserInteraction);
      window.removeEventListener('click', handleUserInteraction);
      if (controlHideTimerRef.current) clearTimeout(controlHideTimerRef.current);
    };
  }, [resetControlHideTimer]);

  const pioneerUser = {
    name: user?.name || 'Utente Have2Want',
    username: user?.username || '@utente_locale',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    piBalance: typeof user?.credit_balance === 'number' ? user.credit_balance : 12.5,
    reputation: typeof user?.trust_rating === 'number' ? user.trust_rating : 4.9,
    city: user?.city || 'Territorio Globale',
    verifiedKYC: true,
  };

  const handleFilterClick = (filterName) => {
    if (activeFilter === filterName) {
      setActiveFilter(null);
      toast.info('🌍 Filtro rimosso: Mostro tutti gli annunci');
    } else {
      setActiveFilter(filterName);
      if (filterName === 'VENDO') toast.success('🟢 Filtro attivo: Annunci e oggetti disponibili');
      else if (filterName === 'SCAMBIO' || filterName === 'BARATTO') toast.success('🟡 Filtro attivo: Baratto e scambi diretti');
      else if (filterName === 'CERCO') toast.success('🔵 Filtro attivo: Richieste di cose cercate');
      else if (filterName === 'TRASFERTE') toast.success('🚗 Filtro attivo: Passaggi auto e viaggi condivisi');
      else if (filterName === 'SERVIZI') toast.success('🛠️ Filtro attivo: Servizi, manodopera e riparazioni');
      else if (filterName === 'LIBRI') toast.success('📚 Filtro attivo: Libri e testi scolastici');
    }
  };

  const { matchedListings, vendoCount, scambioCount, cercoCount } = useMemo(() => {
    let pool = listings;
    if (selectedCategory && selectedCategory !== 'ALL') {
      pool = pool.filter((item) => {
        const catKey = item.category_key || item.category || '';
        return catKey === selectedCategory;
      });
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      pool = pool.filter((item) => {
        const title = (item.title || '').toLowerCase();
        const desc = (item.description || '').toLowerCase();
        const city = (item.city || item.location_name || '').toLowerCase();
        const category = (item.category || item.category_label || '').toLowerCase();
        const tags = Array.isArray(item.tags) ? item.tags.join(' ').toLowerCase() : '';
        return title.includes(q) || desc.includes(q) || city.includes(q) || category.includes(q) || tags.includes(q);
      });
    }
    const vendo = pool.filter((item) => item.action_type === 'vendo' || item.intent === 'VENDO');
    const scambio = pool.filter((item) =>
      item.action_type === 'baratto_scambio' ||
      item.intent === 'BARATTO_SCAMBIO' ||
      item.action_type === 'scambio' ||
      item.action_type === 'baratto'
    );
    const cerco = pool.filter((item) => item.action_type === 'cerco' || item.intent === 'ACQUISTO_CERCO' || item.intent === 'CERCO');
    return { matchedListings: pool, vendoCount: vendo.length, scambioCount: scambio.length, cercoCount: cerco.length };
  }, [listings, selectedCategory, searchQuery]);

  const handlePublishTripToListing = async (trip) => {
    const originRaw = (trip.originCity || '').trim();
    const originLower = originRaw.toLowerCase();
    let resolvedLat;
    let resolvedLng;
    let resolvedCountryCode;
    const directCountry = originRaw ? findCountryByNameOrCode(originRaw) : null;
    if (directCountry) {
      resolvedCountryCode = directCountry.code;
      if (isValidCoord(directCountry.lat, directCountry.lng)) {
        resolvedLat = directCountry.lat;
        resolvedLng = directCountry.lng;
      }
    }
    if (originLower) {
      for (const c of WORLD_COUNTRIES) {
        if (c.capital && c.capital.toLowerCase() === originLower && isValidCoord(c.lat, c.lng)) {
          resolvedLat = c.lat;
          resolvedLng = c.lng;
          resolvedCountryCode = c.code;
          break;
        }
        const reg = c.regions?.find(
          (r) => r.name.toLowerCase() === originLower || (r.capital && r.capital.toLowerCase() === originLower)
        );
        if (reg && isValidCoord(reg.lat, reg.lng)) {
          resolvedLat = reg.lat;
          resolvedLng = reg.lng;
          resolvedCountryCode = c.code;
          break;
        }
      }
    }
    if (!isValidCoord(resolvedLat, resolvedLng) && originRaw.length >= 2) {
      try {
        const hits = await searchAnyWorldPlace(originRaw);
        const validHit = hits.find((h) => isValidCoord(h.lat, h.lng));
        if (validHit) {
          resolvedLat = validHit.lat;
          resolvedLng = validHit.lng;
          resolvedCountryCode = resolvedCountryCode || validHit.countryCode;
        }
      } catch {}
    }
    if (!isValidCoord(resolvedLat, resolvedLng) && isValidCoord(selectedCountry?.lat, selectedCountry?.lng)) {
      resolvedLat = selectedCountry.lat;
      resolvedLng = selectedCountry.lng;
      resolvedCountryCode = resolvedCountryCode || selectedCountry.id?.toUpperCase();
    }
    const newListing = {
      id: `carpool-${Date.now()}`,
      title: `Trasferta ${trip.originCity} ➔ ${trip.destinationCity}`,
      description: `${trip.notes} • Partenza: ${trip.departureDate} ore ${trip.departureTime} • Posti liberi: ${trip.availableSeats} • Accordo: ${trip.suggestedPiContribution}`,
      category: 'auto_moto_veicoli',
      subcategory: 'trasferte_passaggi_carpool',
      intent: 'OFFRO_SERVIZIO',
      action_type: 'vendo',
      ...(isValidCoord(resolvedLat, resolvedLng) ? { lat: resolvedLat, lng: resolvedLng } : {}),
      ...(resolvedCountryCode ? { countryCode: resolvedCountryCode } : {}),
      city: trip.originCity,
      locationArea: `${trip.originCity} ➔ ${trip.destinationCity}`,
      price: 0,
      tags: ['trasferte', 'carpool', 'passaggi', trip.originCity.toLowerCase(), trip.destinationCity.toLowerCase()],
      author: {
        id: 'usr-pioneer',
        name: trip.driverName || 'Pioniere Conducente',
        trustRating: trip.driverRating || 5.0,
        city: trip.originCity,
      },
      created_at: new Date().toISOString(),
    };
    setListings((prev) => [newListing, ...prev]);
    setActiveFilter('TRASFERTE');
    toast.success(`🚗 Nuova trasferta ${trip.originCity} ➔ ${trip.destinationCity} pubblicata con successo!`);
  };

  const [showCountrySelector, setShowCountrySelector] = useState(false);
  const [countrySelectCount, setCountrySelectCount] = useState(0);

  const handleSelectCountry = (country) => {
    setSelectedCountry(country);
    setCountrySelectCount((prev) => prev + 1);
    if (viewMode !== 'GLOBO') setViewMode('GLOBO');
    if (country) {
      toast.success(`${country.flag} Destinazione selezionata: ${country.name}`);
    } else {
      setResetWorldCount((prev) => prev + 1);
      toast.info('🌍 Vista globale: Tutto il Mondo');
    }
  };

  const listingsCountsByCountry = useMemo(() => {
    const counts = {};
    listings.forEach((item) => {
      const country = getCountryForListing(item, COUNTRIES);
      if (country && country.id) {
        const id = country.id.toLowerCase();
        counts[id] = (counts[id] || 0) + 1;
      }
    });
    return counts;
  }, [listings]);

  const handleResetToWorld = () => {
    setSelectedCountry(null);
    setCountrySelectCount((prev) => prev + 1);
    if (viewMode !== 'GLOBO') setViewMode('GLOBO');
    setResetWorldCount((prev) => prev + 1);
    toast.info('🌍 Vista Macro Globale (Tutto il Mondo)');
  };

  const [focusItalyCount, setFocusItalyCount] = useState(0);
  const handleFocusItaly = () => {
    const italy = COUNTRIES.find((c) => c.id === 'it');
    setSelectedCountry(italy || null);
    setCountrySelectCount((prev) => prev + 1);
    if (viewMode !== 'GLOBO') setViewMode('GLOBO');
    setFocusItalyCount((prev) => prev + 1);
    toast.success('🇮🇹 Centratura istantanea su Italia e 20 Regioni');
  };

  const [openPiHubCount, setOpenPiHubCount] = useState(0);
  const [openAdModalCount, setOpenAdModalCount] = useState(0);
  const [openVoiceChatCount, setOpenVoiceChatCount] = useState(0);

  const [showTutorModal, setShowTutorModal] = useState(false);
  const [showInterruttoriModal, setShowInterruttoriModal] = useState(false);
  const [isAutoTutorActive, setIsAutoTutorActive] = useState(true);

  const handleOpenPiHub = () => setOpenPiHubCount((prev) => prev + 1);
  const handleOpenAdModal = () => setOpenAdModalCount((prev) => prev + 1);
  const handleOpenVoiceChat = () => setOpenVoiceChatCount((prev) => prev + 1);
  const [isFullscreenMap, setIsFullscreenMap] = useState(false);
  const handleToggleFullscreen = () => setIsFullscreenMap((prev) => !prev);
  const handleOpenVoiceChatForStore = () => setOpenVoiceChatCount((prev) => prev + 1);
  const [selectedExternalPlace, setSelectedExternalPlace] = useState(null);

  const handleToggleDiscreetMode = () => {
    const nextState = !isDiscreetMode;
    setIsDiscreetMode(nextState);
    if (nextState) {
      toast.success('🔒 Modalità Discreta Attiva', {
        description: 'Gli annunci sono posizionati sul centroide del comune con raggio approssimato (~2.5km) per tutelare la privacy.',
      });
    } else {
      toast.warning('📍 Modalità Esatta Attiva', {
        description: 'La mappa visualizza le coordinate specifiche ove fornite.',
      });
    }
  };

  const handleTriggerHandshake = (listing) => {
    setSelectedHandshakeListing(listing);
    toast.info('🤝 Inizializzazione Conferma di Acquisto Protetta', {
      description: `Accordo sicuro di persona con ${listing?.author?.name || "l'offerente"}.`,
    });
  };

  const handleBuildingSelect = (listing) => {
    setSelectedHandshakeListing(listing);
    setSelectedListingForDetail(listing);
    toast.info('📍 Annuncio selezionato sulla mappa', {
      description: `${listing?.title || 'Annuncio'} • ${listing?.author?.name || 'Venditore'}`,
    });
  };

  const handleNavigateToMap = (listing, profile) => {
    if (!listing) return;
    const isHandshakeConfirmed = listing.handshake_confirmed || listing.handshakeConfirmed || false;
    // Coordinate: applyGeoPrivacy(listing, !isHandshakeConfirmed) → centroide protetto se non confermato
    const masked = applyGeoPrivacy(listing, !isHandshakeConfirmed);
    const targetLat = masked.lat;
    const targetLng = masked.lng;
    if (!Number.isFinite(targetLat) || !Number.isFinite(targetLng)) {
      toast.error('Coordinate non disponibili per questo annuncio.');
      return;
    }
    setTargetCoords({
      lat: targetLat,
      lng: targetLng,
      countryName: listing.city || '',
      countryCode: listing.countryCode || 'GLOBAL',
    });
    setVerticalLevel(1);
    try {
      sessionStorage.setItem('pendingRoute', JSON.stringify({
        destLat: targetLat,
        destLng: targetLng,
        destName: listing.title,
        profile: profile || 'driving',
        destCity: listing.city,
        isCentroid: !isHandshakeConfirmed,
      }));
    } catch {}
    toast.info(profile === 'walking' ? '🚶 Apertura percorso a piedi' : '🚗 Apertura percorso in auto', {
      description: isHandshakeConfirmed ? 'Coordinate esatte autorizzate (Conferma di Acquisto completata)' : 'Posizione approssimata (centroide ~2.5km - Privacy attiva)',
    });
  };

  const handleAddListing = (listing) => {
    setListings((prev) => [listing, ...prev]);
    setShowCreateModal(false);
    toast.success('🎉 Annuncio pubblicato!', {
      description: `${listing?.title || 'Nuovo annuncio'} è ora online.` ,
    });
  };

  // Apre la pagina Chat della T rovesciata con l'UID Pi reale del venditore
  const handleContactSeller = async (listing) => {
    const uid = listing?.authorUid || listing?.author?.uid;
    if (!uid) {
      toast.error('UID Pi del venditore non disponibile.');
      return;
    }
    const res = await createChat(uid, listing?.id);
    if (res.success && res.chatId) {
      setActiveChat({
        chatId: res.chatId,
        participantUid: uid,
        participantName: listing?.authorName || 'Venditore',
      });
      navigateToPage(3); // pagina Chat (T rovesciata)
      toast.success('💬 Chat aperta con il venditore');
    } else {
      toast.error('Impossibile aprire la chat', { description: res.error || 'Riprova.' });
    }
  };

  const handleFlyToTarget = (target) => {
    toast.info(`🎯 Volo verso: ${target.name || target.query}`, {
      description: `${target.type} • ${target.description || ''}`,
    });
  };

  const handleCategorySelect = (item) => {
    setActiveCategoryKey(item.key);
    toast.info(`📂 Categoria: ${item.title}`, {
      description: item.subtitle || '',
    });
  };

  const handleOpenAdHub = () => {
    setShowAdHub(true);
    toast.info('🏪 Apertura Ad Reward Hub');
  };

  const hasActiveModal = Boolean(
    showCreateModal ||
    showCarpoolModal ||
    showEmergencyModal ||
    showAdHub ||
    showProfileWalletModal ||
    showCreativeStudio ||
    showVideoCreator ||
    showPiAds ||
    showAIAssistant ||
    showMeetingPoints ||
    showGuides ||
    showDriveExport ||
    showLegalShield ||
    showAuthorshipModal ||
    showPiVerification ||
    showCountrySelector ||
    showInterruttoriModal ||
    showTutorModal ||
    showCraftMemoryModal ||
    showLangModal ||
    selectedHandshakeListing ||
    selectedListingForDetail ||
    Boolean(activeSatelliteChannel)
  );

  const goToPage = (rawIndex) => {
    const container = scrollContainerRef.current;
    const target = Math.max(0, Math.min(10, rawIndex));
    setCurrentPageIndex(target);
    setVerticalLevel(0);
    if (container) container.scrollTo({ left: target * container.clientWidth, behavior: 'smooth' });
  };

  const renderPage = (index) => {
    const goHome = () => { setVerticalLevel(0); setCurrentPageIndex(index); };
    const goBack = () => { setVerticalLevel(0); setCurrentPageIndex(index); };
    const shell = (node) => (
      <PageShell onBack={goBack} onHome={goHome} active={index === currentPageIndex}>{node}</PageShell>
    );

    switch (index) {
      case 0: return shell(<SoccorsoPage selectedCountry={selectedCountry} sponsoredBusinesses={sponsoredBusinesses} weatherAlerts={weatherAlerts} navigateToPage={navigateToPage} />);
      case 1: return shell(<PubblicitaPage currentUser={user} selectedCountry={selectedCountry} publishShopToCloud={publishShopToCloud} setSponsoredBusinesses={setSponsoredBusinesses} sponsoredBusinesses={sponsoredBusinesses} targetCoords={targetCoords} navigateToPage={navigateToPage} />);
      case 2: return shell(<VetrinaPinPage currentUser={user} sponsoredBusinesses={sponsoredBusinesses} />);
      case 3: return shell(<DefiancePage
        currentUser={user}
        publishCreatorPromoToCloud={publishCreatorPromoToCloud}
        setCreatorPromos={setCreatorPromos}
        creatorPromos={creatorPromos}
        sponsoredBusinesses={sponsoredBusinesses}
        targetCoords={targetCoords}
        navigateToPage={navigateToPage}
        setVerticalLevel={setVerticalLevel}
        selectedCountry={selectedCountry}
      />);
      case 4: return shell(<ChatPage currentUser={user} activeChat={activeChat} active={index === currentPageIndex} sponsoredBusinesses={sponsoredBusinesses} />);
      case 5: return shell(<MarketplacePage
        listings={listings}
        currentUser={user}
        activeFilter={activeFilter}
        searchQuery={searchQuery}
        isDiscreetMode={isDiscreetMode}
        handleToggleDiscreetMode={handleToggleDiscreetMode}
        selectedCategory={selectedCategory}
        setSelectedCategory={setSelectedCategory}
        viewMode={viewMode}
        setViewMode={setViewMode}
        proximityPreference={proximityPreference}
        setProximityPreference={setProximityPreference}
        sponsoredBusinesses={sponsoredBusinesses}
      />);
      case 6: return shell(<MarketEsterniPage currentUser={user} selectedCountry={selectedCountry} sponsoredBusinesses={sponsoredBusinesses} />);
      case 7: return shell(<Km0Page
        listings={listings}
        currentUser={user}
        activeFilter={activeFilter}
        searchQuery={searchQuery}
        isDiscreetMode={isDiscreetMode}
        handleToggleDiscreetMode={handleToggleDiscreetMode}
        sponsoredBusinesses={sponsoredBusinesses}
      />);
      case 8: return shell(<ActionFlowPage sponsoredBusinesses={sponsoredBusinesses} />);
      case 9: return shell(<SupplyCompareHub currentUser={user} />);
      case 10: return shell(<ProfiloPage
        currentUser={user}
        savedCity={savedCity}
        onSaveCity={onSaveCity}
        onOpenPiVerification={onOpenPiVerification}
        onOpenZoneListings={onOpenZoneListings}
        setShowGuides={setShowGuides}
        setShowDriveExport={setShowDriveExport}
        setShowAuthorshipModal={setShowAuthorshipModal}
        sponsoredBusinesses={sponsoredBusinesses}
        t={t}
        navigateToPage={navigateToPage}
      />);
      default: return null;
    }
  };

  const prevIndex = currentPageIndex - 1;
  const nextIndex = currentPageIndex + 1;
  const hasPrev = prevIndex >= 0;
  const hasNext = nextIndex < PAGE_ORDER.length;
  const prevPage = hasPrev ? PAGE_ORDER[prevIndex] : null;
  const nextPage = hasNext ? PAGE_ORDER[nextIndex] : null;
  const prevColor = prevPage ? (CHANNEL_TO_COLOR[prevPage.channel] || prevPage.color || '#00ff66') : null;
  const nextColor = nextPage ? (CHANNEL_TO_COLOR[nextPage.channel] || nextPage.color || '#00ff66') : null;
  const prevLabel = prevPage ? prevPage.label : null;
  const nextLabel = nextPage ? nextPage.label : null;

  return (
    <div
      data-page-index={currentPageIndex}
      data-vertical-level={verticalLevel}
      className="h2w-borderless w-full h-[100dvh] relative overflow-hidden bg-black text-white select-none flex flex-col font-sans"
    >
      {/* LIVELLO 0: HOME — sempre nel DOM per guard check */}
      <div data-vertical-level="0" className="absolute inset-0" style={{ opacity: verticalLevel === 0 ? 1 : 0, pointerEvents: verticalLevel === 0 ? 'auto' : 'none' }} />
      <MapView3DContainer
        ref={globeRef}
        hideOverlayBars={true}
        globeAction={globeAction}
        listings={listings}
        currentProfile={user}
        filter={activeFilter}
        searchQuery={searchQuery}
        viewMode="GLOBO"
        onViewModeChange={setViewMode}
        onResetFilter={() => { setActiveFilter(null); setSearchQuery(''); }}
        resetWorldTrigger={resetWorldCount}
        onResetToWorld={handleResetToWorld}
        focusItalyTrigger={focusItalyCount}
        selectedCountryId={selectedCountry?.id || null}
        countrySelectTrigger={countrySelectCount}
        onSelectCountry={setSelectedCountry}
        openPiHubTrigger={openPiHubCount}
        openAdModalTrigger={openAdModalCount}
        openVoiceChatTrigger={openVoiceChatCount}
        isDiscreetMode={isDiscreetMode}
        onToggleDiscreetMode={handleToggleDiscreetMode}
        proximityPreference={proximityPreference}
        onProximityPreferenceChange={setProximityPreference}
        onTriggerHandshake={handleTriggerHandshake}
        onSelectListing={handleBuildingSelect}
        onOpenAdHub={handleOpenAdHub}
        onOpenCreateListing={() => setShowCreateModal(true)}
        onOpenGuides={() => setShowGuides(true)}
        onOpenTutor={() => setShowTutorModal(true)}
        activeSatelliteChannel={verticalLevel === 3 ? 'WEATHER' : activeSatelliteChannel}
        onActiveSatelliteChannelChange={setActiveSatelliteChannel}
        focusedSatelliteId={focusedSatelliteId}
        focusSatelliteTrigger={focusSatelliteTrigger}
        initialGlobeSubMode={verticalLevel === 1 ? 'GEO' : '3D'}
        isActiveLevel={verticalLevel === 0 || verticalLevel === 1 || verticalLevel === 3}
        onOpenSatellite={(channel) => setActiveSatelliteChannel(channel)}
        onLocationChange={verticalLevel === 3 ? handleMeteoNav : null}
        verticalLevel={verticalLevel}
      />

      {/* LIVELLO 1: GEO — sempre nel DOM per guard check */}
      <div data-vertical-level="1" className="absolute inset-0 z-50 transition-opacity duration-300" style={{ opacity: verticalLevel === 1 ? 1 : 0, pointerEvents: verticalLevel === 1 ? 'auto' : 'none' }}>
        {PageShell({
          onBack: goVerticalDown,
          onHome: () => { setActiveSatelliteChannel(null); setVerticalLevel(0); },
          active: verticalLevel === 1,
          children: (
            <div className="flex-1 h-full flex flex-col">
              <div className="p-4 flex items-center justify-between">
                <h2 className="text-xl font-black text-white">🗺️ Modalità Geopolitica</h2>
                <p className="text-sm text-white/70">Confini e territori visibili</p>
              </div>
            </div>
          ),
        })}
      </div>

      {/* LIVELLO 3: METEO — sempre nel DOM per guard check */}
      <div data-vertical-level="3" className="absolute inset-0 z-40" style={{ opacity: verticalLevel === 3 ? 1 : 0, pointerEvents: verticalLevel === 3 ? 'auto' : 'none' }}>
        <PageShell
          onBack={() => setVerticalLevel(2)}
          onHome={() => { setVerticalLevel(0); }}
          active={verticalLevel === 3}
        >
          <div className="flex-1 h-full flex flex-col">
            <div className="p-4 flex items-center justify-between">
              <h2 className="text-xl font-black text-white">🌦️ Modalità Meteo</h2>
              <p className="text-sm text-white/70">Satellite METEOSAT-3G attivo</p>
            </div>
          </div>
        </PageShell>
      </div>

      {/* Container orizzontale scrollabile (11 pagine) - sovrapposto al globo */}
      <div
        ref={scrollContainerRef}
        className="h2w-carousel flex flex-row gap-0 flex-1 h-full w-full overflow-x-auto overflow-y-hidden no-scrollbar touch-pan-x snap-x snap-mandatory"
        style={{ scrollSnapType: 'x mandatory', overscrollBehaviorX: 'contain', zIndex: 60 }}
        onScroll={syncPageFromScroll}
        onTouchStart={handleCarouselTouchStart}
        onTouchMove={handleCarouselTouchMove}
        onTouchEnd={handleCarouselTouchEnd}
        onTouchCancel={handleCarouselTouchEnd}
      >
        {PAGE_ORDER.map((page, index) => (
          <div
            key={page.id}
            ref={(el) => { pageElementsRef.current[index] = el; }}
            data-page-index={index}
            className={`w-screen min-w-[100vw] h-full snap-start shrink-0 min-h-0 flex flex-col overflow-hidden bg-black relative ${index === currentPageIndex ? 'z-20' : 'invisible pointer-events-none'}`}
            style={{ scrollSnapAlign: 'start' }}
          >
            {shouldMountPage(index) ? renderPage(index) : null}
          </div>
        ))}
      </div>

      {/* CreateListingModal - pubblicazione annuncio con 2 spot rewarded */}
      {showCreateModal && (
        <CreateListingModal
          isOpen={showCreateModal}
          onClose={() => setShowCreateModal(false)}
          onAddListing={handleAddListing}
          currentUser={pioneerUser}
          sponsoredBusinesses={sponsoredBusinesses}
          userCoords={targetCoords ? { lat: targetCoords.lat, lng: targetCoords.lng } : (selectedCountry ? { lat: selectedCountry.lat, lng: selectedCountry.lng } : null)}
        />
      )}

      {selectedListingForDetail && (
        <ListingDetailModal
          isOpen={!!selectedListingForDetail}
          listing={{
            id: selectedListingForDetail.id,
            title: selectedListingForDetail.title,
            description: selectedListingForDetail.description,
            category: selectedListingForDetail.category || 'Generale',
            price: selectedListingForDetail.price,
            currency: '€',
            imageUrl: selectedListingForDetail.imageUrl,
            images: selectedListingForDetail.images || [],
            city: selectedListingForDetail.city || selectedListingForDetail.author?.city || 'Territorio Locale',
            region: selectedListingForDetail.region,
            country: selectedListingForDetail.countryCode,
            authorName: selectedListingForDetail.author?.name,
            authorUsername: selectedListingForDetail.author?.username,
            authorUid: selectedListingForDetail.author?.uid || selectedListingForDetail.authorUid,
            originType: selectedListingForDetail.originType,
            piPrice: selectedListingForDetail.piPrice,
            wantsInExchange: selectedListingForDetail.wantsInExchange,
            lat: geoOk(selectedListingForDetail) ? selectedListingForDetail.lat : undefined,
            lng: geoOk(selectedListingForDetail) ? selectedListingForDetail.lng : undefined,
            exact_lat: selectedListingForDetail.exact_lat,
            exact_lng: selectedListingForDetail.exact_lng,
            countryCode: selectedListingForDetail.countryCode,
            handshake_confirmed: selectedListingForDetail.handshake_confirmed,
          }}
          handshakeConfirmed={selectedListingForDetail.handshake_confirmed || selectedListingForDetail.handshakeConfirmed || false}
          onClose={() => setSelectedListingForDetail(null)}
          onProposeBarter={() => {
            if (selectedListingForDetail) {
              setSelectedHandshakeListing(selectedListingForDetail);
            }
            setSelectedListingForDetail(null);
          }}
          onContactSeller={() => {
            if (selectedListingForDetail) {
              handleContactSeller(selectedListingForDetail);
            }
            setSelectedListingForDetail(null);
          }}
          onNavigateToMap={handleNavigateToMap}
        />
      )}

      {/* LIVELLO 2: MAPPA — sempre nel DOM per guard check */}
      <div data-vertical-level="2" className="absolute inset-0 z-45" style={{ opacity: verticalLevel === 2 ? 1 : 0, pointerEvents: verticalLevel === 2 ? 'auto' : 'none' }}>
        <PageShell
          onBack={() => setVerticalLevel(1)}
          onHome={() => { setVerticalLevel(0); }}
          active={verticalLevel === 2}
        >
          <Urbano3D
            centroLat={targetCoords?.lat ?? selectedCountry?.lat ?? null}
            centroLng={targetCoords?.lng ?? selectedCountry?.lng ?? null}
            lat={targetCoords?.lat ?? selectedCountry?.lat ?? null}
            lng={targetCoords?.lng ?? selectedCountry?.lng ?? null}
            onBazarSelect={handleBuildingSelect}
            countryName={selectedCountry?.name || 'Territorio'}
            isFullscreen={isFullscreenMap}
            onToggleFullscreen={handleToggleFullscreen}
            activeChannel={activeSatelliteChannel}
            placeData={selectedCountry && geoOk(selectedCountry) ? {
              name: selectedCountry.capital || selectedCountry.name,
              displayName: selectedCountry.capital ? `${selectedCountry.capital}, ${selectedCountry.name}` : selectedCountry.name,
              countryName: selectedCountry.name,
              countryCode: selectedCountry.code || 'GLOBO',
              flag: selectedCountry.flag,
              language: selectedCountry.language || { name: selectedCountry.lang || 'Lingua Locale' },
              currency: selectedCountry.currencyData || { code: selectedCountry.currency || 'EUR', symbol: '€' },
              lat: selectedCountry.lat,
              lng: selectedCountry.lng,
              timezone: selectedCountry.timezone,
            } : null}
            onLocationChange={(place) => {
              if (place && isValidCoord(place.lat, place.lng)) {
                if (onLocationChange) onLocationChange(place);
              }}
            }
            pendingRoute={null}
            filter={activeFilter}
            filteredListings={listings}
            onSelectListing={handleBuildingSelect}
            selectedListing={null}
            onBackToGlobe={() => { setVerticalLevel(1); }}
            sponsoredBusinesses={sponsoredBusinesses}
            creatorPromos={creatorPromos}
            onOpenVoiceChat={handleOpenVoiceChatForStore}
            onSelectExternalPlace={setSelectedExternalPlace}
          />
        </PageShell>
      </div>

      {/* Navigazione unificata: menu flottante + X auto-hide */}
      {(() => {
        const isHome = verticalLevel === 0;
        const goHomeGlobal = () => {
          setActiveSatelliteChannel(null);
          setVerticalLevel(0);
          setShowCreateModal(false);
        };
        const goBackGlobal = () => {
          if (verticalLevel > 0) {
            setVerticalLevel(0);
          } else {
            navigateToPage((currentPageIndex - 1 + PAGE_ORDER.length) % PAGE_ORDER.length);
          }
        };
        const menuActions = [
          { id: 'publish', label: t('nav.publish'), icon: <Plus className="w-5 h-5" />, accent: '#00ff66', onClick: () => setShowCreateModal(true) },
          { id: 'back', label: t('nav.back'), icon: <ArrowLeft className="w-5 h-5" />, onClick: goBackGlobal },
          { id: 'home', label: t('nav.home'), icon: <Globe className="w-5 h-5" />, accent: '#00ff66', onClick: goHomeGlobal },
          { id: 'mappa', label: t('nav.map'), icon: <Map className="w-5 h-5" />, accent: '#06b6d4', onClick: () => { setVerticalLevel(2); } },
          { id: 'meteo', label: t('nav.weather'), icon: <CloudSun className="w-5 h-5" />, accent: '#38bdf8', onClick: () => { setVerticalLevel(3); } },
          { id: 'tutor', label: 'Guida App', icon: <BookOpen className="w-5 h-5" />, onClick: () => setShowTutorModal(true) },
          { id: 'theme', label: resolvedTheme === 'dark' ? t('nav.theme_light') : t('nav.theme_dark'), icon: resolvedTheme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />, onClick: toggleTheme },
          { id: 'lang', label: t('nav.language'), icon: <Languages className="w-5 h-5" />, accent: '#a855f7', onClick: () => setShowLangModal(true) },
        ];
        if (isHome) {
          // Collegamento handler/trigger già pronti ai controlli dell'interfaccia
          menuActions.push(
            { id: 'pihub', label: 'Pi Hub', icon: <Wallet className="w-5 h-5" />, accent: '#a855f7', onClick: handleOpenPiHub },
            { id: 'admodal', label: 'Pubblicità', icon: <Megaphone className="w-5 h-5" />, accent: '#f59e0b', onClick: handleOpenAdModal },
            { id: 'voicechat', label: 'Chat Vocale', icon: <MessageCircle className="w-5 h-5" />, accent: '#22d3ee', onClick: handleOpenVoiceChatForStore },
            { id: 'focusitaly', label: 'Vai in Italia', icon: <MapPin className="w-5 h-5" />, accent: '#00ff66', onClick: handleFocusItaly },
            { id: 'fullscreen', label: isFullscreenMap ? 'Riduci mappa' : 'Schermo intero', icon: <Map className="w-5 h-5" />, accent: '#38bdf8', onClick: handleToggleFullscreen },
          );
          const handleGeoLocate = () => {
            // 1. Priorità: città salvata nel profilo (Pi Browser / sessione)
            // 2. Fallback: paese selezionato sul globo
            // 3. Fallback: coordinate target (tap sul globo)
            // 4. Default: Italia
            let countryData = null;
            let coords = null;

            if (savedCity) {
              const matched = findCountryByNameOrCode(savedCity);
              if (matched && isValidCoord(matched.lat, matched.lng)) {
                countryData = matched;
                coords = { lat: matched.lat, lng: matched.lng };
              }
            }
            if (!countryData && selectedCountry && isValidCoord(selectedCountry.lat, selectedCountry.lng)) {
              countryData = selectedCountry;
              coords = { lat: selectedCountry.lat, lng: selectedCountry.lng };
            }
            if (!countryData && targetCoords && isValidCoord(targetCoords.lat, targetCoords.lng)) {
              coords = { lat: targetCoords.lat, lng: targetCoords.lng };
              const matched = resolveCountryFromCoords(targetCoords.lat, targetCoords.lng);
              if (matched) countryData = matched;
            }
            if (!countryData) {
              // Default Italia
              const italy = findCountryByNameOrCode('Italia');
              if (italy) {
                countryData = italy;
                coords = { lat: italy.lat, lng: italy.lng };
              }
            }

            if (coords) {
              // Aggiorna stato globale per sincronizzare Mappa 3D e Meteo
              setTargetCoords(coords);
              if (countryData) setSelectedCountry(countryData);

              // Fly-to sul Globo (usa ref esposta da Globo3D)
              if (globeRef.current?.flyToCountry) {
                globeRef.current.flyToCountry(
                  countryData || { lat: coords.lat, lng: coords.lng, name: savedCity || 'Area Utente', code: countryData?.code || 'USER' },
                  (arrivedCountry) => {
                    if (arrivedCountry) {
                      setSelectedCountry(arrivedCountry);
                      setTargetCoords({ lat: arrivedCountry.lat, lng: arrivedCountry.lng });
                    }
                  },
                  true
                );
              }
              toast.success(`📍 Centrato su: ${countryData?.name || savedCity || 'Area Utente'}`);
            } else {
              toast.info('Impossibile determinare la posizione. Usa il selettore nazione o tocca il globo.');
            }

            // Attiva anche la modalità GEO visiva (confini politici)
            dispatchGlobeAction('GEO');
          };

          menuActions.push(
            { id: 'mondo', label: 'MONDO', icon: <Globe2 className="w-5 h-5" />, onClick: () => dispatchGlobeAction('MONDO') },
            { id: '3d', label: '3D', icon: <Building2 className="w-5 h-5" />, onClick: () => dispatchGlobeAction('3D') },
            { id: 'geo', label: 'GEO', icon: <Map className="w-5 h-5" />, accent: '#00ff66', onClick: handleGeoLocate },
            { id: 'urbano', label: 'URBANO', icon: <Building2 className="w-5 h-5" />, onClick: () => dispatchGlobeAction('URBANO') },
            { id: 'allarga', label: 'ALLARGA', icon: <SlidersHorizontal className="w-5 h-5" />, onClick: () => dispatchGlobeAction('FULLSCREEN') },
          );
        }
        const leftTab = hasPrev && prevPage ? { id: 'left', label: prevLabel, color: prevColor || '#00ff66', icon: React.createElement(prevPage.icon, { className: 'w-5 h-5' }), onClick: () => navigateToPage(prevIndex) } : null;
        const rightTab = hasNext && nextPage ? { id: 'right', label: nextLabel, color: nextColor || '#00ff66', icon: React.createElement(nextPage.icon, { className: 'w-5 h-5' }), onClick: () => navigateToPage(nextIndex) } : null;
        const topTab = isHome ? { id: 'top', label: 'Mappa', color: '#06b6d4', icon: <Map className="w-5 h-5" />, onClick: () => setVerticalLevel(1) } : null;
        return (
          <>
            {showControls && (
              <FloatingMenu actions={menuActions} enabled={verticalLevel === 0 && !hasActiveModal} />
            )}
          </>
        );
      })()}

      {/* Modali recuperati da aistudio_repo - collegati nel T-layout */}
      {showLangModal && (
        <LanguageSelectorModal isOpen={true} onClose={() => setShowLangModal(false)} />
      )}
      {showAIAssistant && (
        <DiscreetAIAssistant
          listings={listings}
          guides={guides}
          onNavigate={(target, options) => {
            // Navigazione per indice pagina (0-10) dalle nuove intent AI
            if (typeof target === 'number' && target >= 0 && target < PAGE_ORDER.length) {
              navigateToPage(target);
              if (options?.verticalLevel !== undefined) {
                setVerticalLevel(options.verticalLevel);
              }
              if (options?.targetCoords) {
                setTargetCoords(options.targetCoords);
                const country = resolveCountryFromCoords(options.targetCoords.lat, options.targetCoords.lng);
                if (country) setSelectedCountry(country);
                // Fly-to reale sul Globo 3D (coordinate dalla intent AI)
                if (globeRef.current?.flyToCountry) {
                  globeRef.current.flyToCountry(
                    country || { lat: options.targetCoords.lat, lng: options.targetCoords.lng, name: 'Area richiesta', code: country?.code || 'USER' },
                    (arrivedCountry) => {
                      if (arrivedCountry) {
                        setSelectedCountry(arrivedCountry);
                        setTargetCoords({ lat: arrivedCountry.lat, lng: arrivedCountry.lng });
                      }
                    },
                    true
                  );
                }
              }
              return;
            }
            // Navigazione legacy per stringa
            if (target === 'bacheca') setViewMode('BACHECA');
            if (target === 'salvavatutto') setShowGuides(true);
            if (target === 'pi-hub') setOpenPiHubCount((c) => c + 1);
          }}
        />
      )}
      {showPiVerification && (
        <PiVerificationModal
          isOpen={showPiVerification}
          onClose={() => setShowPiVerification(false)}
        />
      )}
      {showAuthorshipModal && (
        <AuthorshipCertificateModal
          isOpen={showAuthorshipModal}
          onClose={() => setShowAuthorshipModal(false)}
        />
      )}
      {showMeetingPoints && (
        <CertifiedMeetingPointsModal
          city={savedCity || 'Roma'}
          onSelectMeetingPoint={(point) => {
            if (point && isValidCoord(point.lat, point.lng)) {
              setTargetCoords({ lat: point.lat, lng: point.lng, countryName: point.city, countryCode: point.countryCode || 'GLOBAL' });
              setVerticalLevel(1);
              const country = resolveCountryFromCoords(point.lat, point.lng);
              if (country) setSelectedCountry(country);
              toast.success(`Punto d'incontro impostato: ${point.label || point.city}`);
            }
            setShowMeetingPoints(false);
          }}
          onClose={() => setShowMeetingPoints(false)}
        />
      )}
      {showLegalShield && (
        <LegalWelcomeShield
          onAcceptTerms={() => {
            try {
              vaultSet('h2w_legal_terms_accepted', 'true');
              vaultSet('h2w_legal_terms_accepted_at', new Date().toISOString());
            } catch {}
            setShowLegalShield(false);
            toast.success('Termini accettati e salvati.');
          }}
          onClose={() => setShowLegalShield(false)}
        />
      )}
      {showGuides && (
        <SalvavatuttoArchive
          guides={guides}
          onAddGuide={async (guide) => {
            const ok = await saveGuideToCloud({
              ...guide,
              authorName: user?.name || 'Pioniere',
              city: savedCity || '',
              country: selectedCountry?.name || '',
            });
            if (ok) {
              toast.success('Guida salvata nell\'Archivio Salvavatutto (cloud)');
              setShowGuides(false);
            } else {
              toast.error('Impossibile salvare la guida nel cloud.');
            }
          }}
          onUpvoteGuide={async (guideId) => {
            const ok = await upvoteGuideInCloud(guideId, user?.id || 'user_pioneer_001');
            if (ok) {
              toast.success('👍 Guida upvotata!');
            }
          }}
          onRedirectToDefiancePulse={() => setCurrentPageIndex(1)}
        />
      )}
      {showDriveExport && (
        <DriveExporter
          documentTitle="HAVE2WANT PLUS - Documento Esportato"
          markdownContent="# Esportazione HAVE2WANT PLUS\\n\\nDocumento esportato dalla piattaforma P2P territoriale."
          userEmail={user?.email || ''}
        />
      )}
      {showInterruttoriModal && (
        <InterruttoriRapidiModal
          isOpen={showInterruttoriModal}
          onClose={() => setShowInterruttoriModal(false)}
          isClassicMode={false}
          onToggleClassicMode={() => {}}
          isDiscreetMode={isDiscreetMode}
          onToggleDiscreetMode={handleToggleDiscreetMode}
          isAutoTutorActive={isAutoTutorActive}
          onToggleAutoTutor={(enabled) => setIsAutoTutorActive(enabled)}
          onOpenCreateModal={() => setShowCreateModal(true)}
          onOpenVoiceChat={handleOpenVoiceChat}
          onOpenCarpool={() => setShowCarpoolModal(true)}
          onOpenShops={() => setShowAdHub(true)}
          onOpenTutor={() => setShowTutorModal(true)}
          onOpenLegalShield={() => setShowLegalShield(true)}
          onOpenSafePoints={() => setShowMeetingPoints(true)}
          onResetWorld={handleResetToWorld}
        />
      )}

      {/* AutoTutor Pill - nascosto nella Home (verticalLevel 0), visibile nelle altre pagine */}
      {verticalLevel > 0 ? (
        <AutoTutorPill
          currentView={viewMode}
          isClassicMode={isClassicMode}
          isDiscreetMode={isDiscreetMode}
          activeFilter={activeFilter}
          selectedCountry={selectedCountry}
          hasActiveModal={hasActiveModal}
          onOpenInterruttori={() => setShowInterruttoriModal(true)}
          onOpenTutor={() => setShowTutorModal(true)}
          isEnabled={isAutoTutorActive}
          onToggleEnabled={(enabled) => setIsAutoTutorActive(enabled)}
        />
      ) : null}
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <LanguageProvider>
          <Toaster position="bottom-right" toastOptions={{ className: 'bg-zinc-950 border-zinc-800 text-white' }} />
          <Have2WantPlusMain />
        </LanguageProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
