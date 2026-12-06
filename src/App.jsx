import { vaultSet } from '@/lib/vaultStorage';
// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// Aggiornato il: 2026-11-29
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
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
        onClose={() => {}}
        recipientName={activeChat?.participantName}
        chatId={activeChat?.chatId}
        participantUid={activeChat?.participantUid}
      />
    </div>
  </div>
);

const DefiancePage = ({ currentUser, publishCreatorPromoToCloud, setCreatorPromos, creatorPromos = [], sponsoredBusinesses = [], targetCoords, navigateToPage, HOME_INDEX, setVerticalLevel, selectedCountry }) => {
  const [showTopBar, setShowTopBar] = useState(true);
  const [showBottomAd, setShowBottomAd] = useState(false);
  const [videoIndex, setVideoIndex] = useState(0);
  const [showVideoCreator, setShowVideoCreator] = useState(false);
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
    // Naviga a VideoCreator/DefiancePulseHub - già presenti in pagina, porta focus
    const vc = document.getElementById('video-creator-section');
    const dph = document.getElementById('defiance-pulse-hub-section');
    if (vc) vc.scrollIntoView({ behavior: 'smooth' });
    else if (dph) dph.scrollIntoView({ behavior: 'smooth' });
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

      {/* FEED VERTICALE A SCHERMO INTERO */}
      <div className="flex-1 overflow-y-scroll snap-y mandatory scroll-snap-type-y" style={{ scrollSnapType: 'y mandatory' }}>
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
                      navigateToPage(HOME_INDEX);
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

      {/* BOTTOM BANNER AD - Auto-hide, appare al cambio video/tocco */}
      <div className={`fixed bottom-0 left-0 right-0 z-40 px-4 pb-6 transition-all duration-300 ${
        showBottomAd ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-full pointer-events-none'
      }`}>
        <div className="max-w-2xl mx-auto">
          <AdBannerSlot placement="defiance-feed-bottom" variant="leaderboard" />
        </div>
      </div>

      {/* CREATION SECTIONS - In fondo alla pagina (scroll per raggiungerle) */}
      <div id="defiance-pulse-hub-section" className="px-4 py-6">
        <DefiancePulseHub
          isOpen={true}
          onClose={() => navigateToPage(HOME_INDEX)}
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
      </div>
      <div id="video-creator-section" className="px-4 pb-16">
        <VideoCreator
          isOpen={showVideoCreator}
          onClose={() => setShowVideoCreator(false)}
          sponsoredBusinesses={sponsoredBusinesses}
          userCoords={targetCoords ? { lat: targetCoords.lat, lng: targetCoords.lng } : (selectedCountry ? { lat: selectedCountry.lat, lng: selectedCountry.lng } : null)}
        />
      </div>
    </div>
  );
};

const PubblicitaPage = ({ currentUser, selectedCountry, publishShopToCloud, setSponsoredBusinesses, sponsoredBusinesses = [], targetCoords, navigateToPage, HOME_INDEX }) => (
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
    <div className="flex-1 overflow-y-auto px-4 pb-16 pt-2">
      <div className="max-w-5xl mx-auto space-y-4">
        <AdBannerSlot placement="pubblicita-top" variant="leaderboard" />

        <CreativeStudio
          isOpen={true}
          onClose={() => navigateToPage(HOME_INDEX)}
          currentUserId={currentUser?.id}
          sponsoredBusinesses={sponsoredBusinesses}
          userCoords={targetCoords ? { lat: targetCoords.lat, lng: targetCoords.lng } : (selectedCountry ? { lat: selectedCountry.lat, lng: selectedCountry.lng } : null)}
          inline={true}
        />
        <div className="pt-4">
          <BusinessSponsorModal
            isOpen={true}
            onClose={() => navigateToPage(HOME_INDEX)}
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
        </div>
      </div>
    </div>
  </div>
);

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

const SoccorsoPage = ({ selectedCountry, sponsoredBusinesses = [], weatherAlerts = [], navigateToPage, HOME_INDEX }) => (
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
        onClose={() => navigateToPage(HOME_INDEX)}
        defaultCountryCode={selectedCountry?.code || 'GLOBAL'}
        weatherAlerts={weatherAlerts}
        inline={true}
      />
    </div>
  </div>
);

const ProfiloPage = ({ currentUser, savedCity, onSaveCity, onOpenPiVerification, onOpenZoneListings, setShowGuides, setShowDriveExport, setShowAuthorshipModal, sponsoredBusinesses = [], t = (k) => k, navigateToPage, HOME_INDEX }) => (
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
    <div className="flex-1 overflow-y-auto px-4 pb-16">
      <div className="max-w-5xl mx-auto space-y-6">
        <ProfileWalletModal
          isOpen={true}
          onClose={() => navigateToPage(HOME_INDEX)}
          savedCity={savedCity}
          onSaveCity={onSaveCity}
          onOpenPiVerification={onOpenPiVerification}
          onOpenZoneListings={onOpenZoneListings}
          onOpenCreatorSpace={() => navigateToPage(3)}
          inline={true}
        />
        <div className="pt-4">
          <PioneerRewardsHubModal
            isOpen={true}
            onClose={() => navigateToPage(HOME_INDEX)}
            inline={true}
          />
        </div>
        <div className="pt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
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
    </div>
  </div>
);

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
        placeData={selectedCountry ? {
          name: selectedCountry.capital || selectedCountry.name,
          displayName: selectedCountry.capital ? `${selectedCountry.capital}, ${selectedCountry.name}` : selectedCountry.name,
          countryName: selectedCountry.name,
          countryCode: selectedCountry.code || 'GLOBO',
          flag: selectedCountry.flag,
          language: selectedCountry.language || { name: selectedCountry.lang || 'Lingua Locale' },
          currency: selectedCountry.currencyData || { code: selectedCountry.currency || 'EUR', symbol: '€' },
          lat: selectedCountry?.lat ?? 0,
          lng: selectedCountry?.lng ?? 0,
          timezone: selectedCountry?.timezone,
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
      <div className="max-w-5xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 rounded-2xl bg-purple-500/20 text-purple-600 dark:text-purple-400">
            <ShoppingBag className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">Marketplace Interno</h1>
            <p className="text-sm text-purple-600/80 dark:text-purple-400/80">Merce comune, baratto e lavoro</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={() => { setSelectedCategory('ALL'); setViewMode('BACHECA'); }} className="px-4 py-2 rounded-xl text-xs font-black bg-[#00ff66] hover:bg-[#00e65c] text-black flex items-center gap-2">
            <Plus className="w-4 h-4 stroke-[3]" /> Pubblica
          </button>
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
            <button
              onClick={() => openInPiBrowser()}
              className="px-3 py-1.5 rounded-full text-xs font-bold border border-sky-300 dark:border-sky-700 text-sky-700 dark:text-sky-300 bg-sky-100 dark:bg-sky-900/30 hover:bg-sky-200 dark:hover:bg-sky-800/50 cursor-pointer"
              title="Apri in Pi Browser"
            >
              π Apri in Pi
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
    // SINISTRA (indici 0-4) - da home verso sinistra: chat → defiance → pubblicita → vetrina_pin → soccorso
    { id: 'soccorso', label: 'Soccorso', icon: AlertTriangle, color: '#ef4444', channel: 'EMERGENCY', branch: 'left' },
    { id: 'vetrina_pin', label: 'Pubblicità sul Territorio', icon: MapPin, color: '#ffd700', channel: null, branch: 'left' },
    { id: 'pubblicita', label: 'Crea Pubblicità', icon: Megaphone, color: '#ffd700', channel: 'CREATOR_ADS', branch: 'left' },
    { id: 'defiance', label: 'Defiance Pulse', icon: Film, color: '#ec4899', channel: 'DEFIANCE_PULSE', branch: 'left' },
    { id: 'chat', label: 'Chat & Videochat', icon: MessageSquare, color: '#22c55e', channel: 'CHAT', branch: 'left' },
    // CENTRO (indice 5)
    { id: 'home', label: 'HOME', icon: Globe, color: '#00ff66', channel: null, branch: 'center' },
    // DESTRA (indici 6-10)
    { id: 'marketplace', label: 'Marketplace Interno', icon: ShoppingBag, color: '#a855f7', channel: 'SUPERMARKET', branch: 'right' },
    { id: 'market_esterni', label: 'Marketplace Esterno', icon: ExternalLink, color: '#f97316', channel: 'EXTERNAL', branch: 'right' },
    { id: 'km0', label: 'Km 0', icon: TreePine, color: '#10b981', channel: 'KMZERO', branch: 'right' },
    { id: 'actionflow', label: 'ActionFlow Hub', icon: Gamepad2, color: '#8b5cf6', channel: 'ACTIONFLOW', branch: 'right' },
    { id: 'profilo', label: 'Profilo & Wallet', icon: Wallet, color: '#10b981', channel: 'PROFILE', branch: 'right' },
  ];

  const HOME_INDEX = 5;
  // Percorso di navigazione Meteo (Livello 3): il PIN/destinazione selezionato sulla mappa WEATHER alimenta i dati meteo
  const METEO_NAV = 3;
  const [currentPageIndex, setCurrentPageIndex] = useState(HOME_INDEX);
  const [verticalLevel, setVerticalLevel] = useState(0); // 0=Home, 1=GEO, 2=MAPPA, 3=METEO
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
  const globeRef = React.useRef(null);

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
  const swipeThreshold = 220;
  const swipeCooldown = 500;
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

  const navigateToPage = (index) => {
    // Stop auto-rotation on manual navigation
    if (isAutoRotating) {
      setIsAutoRotating(false);
      if (autoRotateTimerRef.current) {
        clearInterval(autoRotateTimerRef.current);
        autoRotateTimerRef.current = null;
      }
    }
    if (index >= 0 && index < PAGE_ORDER.length) {
      setCurrentPageIndex(index);
      setVerticalLevel(0);
      const page = PAGE_ORDER[index];
      if (page.channel) {
        setActiveSatelliteChannel(page.channel);
      } else {
        setActiveSatelliteChannel(null);
      }
      if (scrollContainerRef.current) {
        const container = scrollContainerRef.current;
        const child = container.children[index];
        container.scrollLeft = child ? child.offsetLeft : index * container.clientWidth;
      }
    }
  };

  // Auto-rotation effect - stops on any user interaction
  useEffect(() => {
    if (isAutoRotating) {
      autoRotateTimerRef.current = setInterval(() => {
        const nextIndex = (currentPageIndex + 1) % PAGE_ORDER.length;
        navigateToPage(nextIndex);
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

  const syncPageFromScroll = () => {
    if (isProgrammaticScrollRef.current) return;
    const c = scrollContainerRef.current;
    if (!c) return;
    const i = Math.max(0, Math.min(10, Math.round(c.scrollLeft / Math.max(1, c.clientWidth))));
    setCurrentPageIndex((prev) => (prev === i ? prev : i));
  };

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
    const scrolledIdx = Math.max(0, Math.min(10, Math.round(c.scrollLeft / Math.max(1, c.clientWidth))));
    if (scrolledIdx === cur) {
      const targetIdx = deltaX > 0 ? Math.min(10, cur + 1) : Math.max(0, cur - 1);
      if (targetIdx !== cur) {
        // Scorrimento SEMPRE fluido (mai a scatto): nessuna assegnazione diretta di scrollLeft.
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
    const handleScroll = () => {
      if (isProgrammaticScrollRef.current) return;
      const i = Math.max(0, Math.min(10, Math.round(c.scrollLeft / Math.max(1, c.clientWidth))));
      setCurrentPageIndex(prev => prev === i ? prev : i);
    };
    const handleScrollEnd = () => {
      const i = Math.max(0, Math.min(10, Math.round(c.scrollLeft / Math.max(1, c.clientWidth))));
      setCurrentPageIndex(prev => prev === i ? prev : i);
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
    c.addEventListener('scroll', syncPageFromScroll, { passive: true });
    return () => c.removeEventListener('scroll', syncPageFromScroll);
  }, []);

  const goVerticalUp = () => {
    setVerticalLevel((prev) => Math.min(prev + 1, 3));
  };

  const goVerticalDown = () => {
    setVerticalLevel((prev) => Math.max(prev - 1, 0));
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
    setCurrentPageIndex(HOME_INDEX);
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
      const targetElement = scrollContainerRef.current.children[HOME_INDEX];
      if (targetElement) {
        // Forza lo scroll immediato e preciso all'elemento Home
        targetElement.scrollIntoView({ behavior: 'auto', block: 'nearest', inline: 'start' });
      }
    }
  }, []);

  // Scroll listener DISABILITATO: causava salti multi-pagina durante lo swipe.
  // La navigazione è ora gestita esclusivamente dal touch handler globale (sopra).
  // useEffect(() => { ... }, [currentPageIndex]);

  // Touch swipe handler - GLOBALE (funziona su TUTTE le pagine, anche sopra Globo 3D e Mappa 3D)
  // Anti-rimbalzo: cooldown 500ms + isSwipingRef per garantire 1 swipe = 1 pagina
  // Soglia aumentata a 220px + rapporto 1.4x per evitare swipe accidentali
  useEffect(() => {
    const isSwipingRef = { current: false };
    const SWIPE_COOLDOWN_MS = 500;
    const AXIS_RATIO = 1.4;

    const handleTouchStart = (e) => {
      // Pausa auto-rotazione al tocco
      if (isAutoRotating) {
        setIsAutoRotating(false);
        if (autoRotateTimerRef.current) {
          clearInterval(autoRotateTimerRef.current);
          autoRotateTimerRef.current = null;
        }
      }
      // Ignora se il tocco è su un elemento interattivo (button, input, slider, ecc.)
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
      // Mostra i controlli al tocco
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

      // Determina se è swipe orizzontale o verticale (con soglia aumentata)
      if (absDeltaX > swipeThreshold || absDeltaY > swipeThreshold) {
        setIsSwiping(true);
      }
    };

    const handleTouchEnd = (e) => {
      if (!touchStart) return;
      const now = Date.now();
      // Cooldown 500ms tra swipe
      if (now - lastSwipeTimeRef.current < SWIPE_COOLDOWN_MS) {
        setTouchStart(null);
        setIsSwiping(false);
        return;
      }
      // Anti-rimbalzo: ignora se uno swipe è già in elaborazione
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

      // Swipe orizzontale: cambia pagina (funziona su tutti i livelli) - richiede asse dominante 1.4x
      if (absDeltaX > swipeThreshold && absDeltaX > absDeltaY * AXIS_RATIO) {
        lastSwipeTimeRef.current = now;
        if (deltaX < 0) {
          // Swipe sinistra -> pagina successiva (indice +1)
          const nextIndex = currentPageIndex + 1;
          if (nextIndex < PAGE_ORDER.length) {
            navigateToPage(nextIndex);
          }
        } else {
          // Swipe destra -> pagina precedente (indice -1)
          const prevIndex = currentPageIndex - 1;
          if (prevIndex >= 0) {
            navigateToPage(prevIndex);
          }
        }
      }
      // Swipe verticale su Home: avanza livello per livello (0→1→2→3) o torna a Home (giù) - richiede asse dominante 1.4x
      else if (absDeltaY > swipeThreshold && absDeltaY > absDeltaX * AXIS_RATIO) {
        lastSwipeTimeRef.current = now;
        if (currentPageIndex === HOME_INDEX && deltaY < 0 && verticalLevel < 3) {
          // Swipe SU su Home -> avanza livello verticale (0→1→2→3)
          goVerticalUp();
        } else if (verticalLevel > 0 && deltaY > 0) {
          // Swipe GIÙ su Mappa/Meteo -> torna a Home (livello 0)
          goVerticalDown();
        }
      }

      setTouchStart(null);
      setIsSwiping(false);
      isSwipingRef.current = false;
      // Nascondi controlli dopo 3s di inattività
      resetControlHideTimer();
    };

    // Listener GLOBALI su window - funzionano anche sopra canvas Three.js / MapLibre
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
    setCurrentPageIndex(HOME_INDEX);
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
    const goHome = () => goToPage(HOME_INDEX);
    const goBack = () => goToPage(index < HOME_INDEX ? index + 1 : index - 1);
    const shell = (node) => (
      <PageShell onBack={goBack} onHome={goHome} active={index === currentPageIndex}>{node}</PageShell>
    );

    switch (index) {
      case 0: return shell(<SoccorsoPage selectedCountry={selectedCountry} sponsoredBusinesses={sponsoredBusinesses} weatherAlerts={weatherAlerts} navigateToPage={navigateToPage} HOME_INDEX={HOME_INDEX} />);
      case 1: return shell(<VetrinaPinPage currentUser={user} sponsoredBusinesses={sponsoredBusinesses} />);
      case 2: return shell(<PubblicitaPage currentUser={user} selectedCountry={selectedCountry} publishShopToCloud={publishShopToCloud} setSponsoredBusinesses={setSponsoredBusinesses} sponsoredBusinesses={sponsoredBusinesses} targetCoords={targetCoords} navigateToPage={navigateToPage} HOME_INDEX={HOME_INDEX} />);
      case 3: return shell(<DefiancePage
        currentUser={user}
        publishCreatorPromoToCloud={publishCreatorPromoToCloud}
        setCreatorPromos={setCreatorPromos}
        creatorPromos={creatorPromos}
        sponsoredBusinesses={sponsoredBusinesses}
        targetCoords={targetCoords}
        navigateToPage={navigateToPage}
        HOME_INDEX={HOME_INDEX}
        setVerticalLevel={setVerticalLevel}
        selectedCountry={selectedCountry}
      />);
      case 4: return shell(<ChatPage currentUser={user} activeChat={activeChat} active={index === currentPageIndex} sponsoredBusinesses={sponsoredBusinesses} />);
      case 5: return <HomePage
        listings={listings}
        currentUser={user}
        activeFilter={activeFilter}
        setActiveFilter={setActiveFilter}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        viewMode={viewMode}
        setViewMode={setViewMode}
        resetWorldCount={resetWorldCount}
        handleResetToWorld={handleResetToWorld}
        focusItalyCount={focusItalyCount}
        selectedCountry={selectedCountry}
        setSelectedCountry={setSelectedCountry}
        countrySelectCount={countrySelectCount}
        openPiHubCount={openPiHubCount}
        openAdModalCount={openAdModalCount}
        openVoiceChatCount={openVoiceChatCount}
        isDiscreetMode={isDiscreetMode}
        handleToggleDiscreetMode={handleToggleDiscreetMode}
        proximityPreference={proximityPreference}
        setProximityPreference={setProximityPreference}
        handleTriggerHandshake={handleTriggerHandshake}
        handleBuildingSelect={handleBuildingSelect}
        handleOpenAdHub={handleOpenAdHub}
        setShowTutorModal={setShowTutorModal}
        activeSatelliteChannel={activeSatelliteChannel}
        setActiveSatelliteChannel={setActiveSatelliteChannel}
        focusedSatelliteId={focusedSatelliteId}
        setFocusedSatelliteId={setFocusedSatelliteId}
        focusSatelliteTrigger={focusSatelliteTrigger}
        setFocusSatelliteTrigger={setFocusSatelliteTrigger}
        setShowCreateModal={setShowCreateModal}
        globeAction={globeAction}
        sponsoredBusinesses={sponsoredBusinesses}
      />;
      case 6: return shell(<MarketplacePage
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
      case 7: return shell(<MarketEsterniPage currentUser={user} selectedCountry={selectedCountry} sponsoredBusinesses={sponsoredBusinesses} />);
      case 8: return shell(<Km0Page
        listings={listings}
        currentUser={user}
        activeFilter={activeFilter}
        searchQuery={searchQuery}
        isDiscreetMode={isDiscreetMode}
        handleToggleDiscreetMode={handleToggleDiscreetMode}
        sponsoredBusinesses={sponsoredBusinesses}
      />);
      case 9: return shell(<ActionFlowPage sponsoredBusinesses={sponsoredBusinesses} />);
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
        HOME_INDEX={HOME_INDEX}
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
      {/* Barra superiore pagine - ultra-compatta h-9 */}
      <div
        className="fixed top-0 left-0 right-0 z-[100] h-9 pointer-events-none bg-gradient-to-b from-black/70 via-black/40 to-transparent"
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        <div className="w-full h-full pointer-events-auto flex items-center justify-center overflow-x-auto no-scrollbar px-2">
          <div className="flex items-center gap-1 min-w-max px-1">
            {PAGE_ORDER.map((page, index) => (
              <button
                key={page.id}
                onClick={() => navigateToPage(index)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition-all duration-200 ${
                  index === currentPageIndex
                    ? 'bg-white/20 text-white shadow-[0_0_12px_rgba(255,255,255,0.3)] scale-105'
                    : 'bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-white'
                }`}
                style={{ borderColor: page.color }}
              >
                <page.icon className="w-3.5 h-3.5" style={{ color: page.color }} />
                <span>{page.label}</span>
              </button>
            ))}
            {/* Toggle rotazione continua */}
            <button
              onClick={() => {
                setIsAutoRotating(!isAutoRotating);
                if (isAutoRotating) {
                  if (autoRotateTimerRef.current) {
                    clearInterval(autoRotateTimerRef.current);
                    autoRotateTimerRef.current = null;
                  }
                } else {
                  autoRotateTimerRef.current = setInterval(() => {
                    if (!isAutoRotating) return;
                    const nextIndex = (currentPageIndex + 1) % PAGE_ORDER.length;
                    navigateToPage(nextIndex);
                  }, AUTO_ROTATE_INTERVAL);
                }
              }}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition-all duration-200 ${
                isAutoRotating
                  ? 'bg-emerald-500/30 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.4)]'
                  : 'bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-white'
              }`}
              aria-label={isAutoRotating ? 'Ferma rotazione' : 'Avvia rotazione'}
            >
              <RotateCw className={`w-3.5 h-3.5 ${isAutoRotating ? 'animate-spin' : ''}`} />
              <span>{isAutoRotating ? 'Auto' : 'Manuale'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Container orizzontale scrollabile (11 pagine) */}
      <div
        ref={scrollContainerRef}
        className="flex flex-row flex-1 h-full w-full overflow-x-auto no-scrollbar touch-pan-x snap-x snap-mandatory"
        style={{ scrollSnapType: 'x mandatory' }}
        onScroll={syncPageFromScroll}
        onTouchStart={handleCarouselTouchStart}
        onTouchMove={handleCarouselTouchMove}
        onTouchEnd={handleCarouselTouchEnd}
        onTouchCancel={handleCarouselTouchEnd}
      >
        {PAGE_ORDER.map((page, index) => (
          <div
            key={page.id}
            data-page-index={index}
            className={`w-screen min-w-[100vw] h-full snap-start shrink-0 min-h-0 flex flex-col overflow-hidden bg-black relative ${index === currentPageIndex ? 'pointer-events-auto z-20' : 'invisible pointer-events-none'}`}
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
            lat: selectedListingForDetail?.lat ?? 0,
            lng: selectedListingForDetail?.lng ?? 0,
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

      {/* Colonna verticale sopra la Home: 1° livello GEO, 2° livello MAPPA, 3° livello METEO */}
      {verticalLevel > 0 && (
        <div data-vertical-level={verticalLevel} className="absolute inset-0 z-40">
          {verticalLevel === 1 && (
            <div className="absolute inset-0 z-50 transition-opacity duration-300">
              {PageShell({
                onBack: goVerticalDown,
                onHome: () => { setActiveSatelliteChannel(null); setVerticalLevel(0); setCurrentPageIndex(HOME_INDEX); if (scrollContainerRef.current) { const _c = scrollContainerRef.current; const _ch = _c.children[HOME_INDEX]; _c.scrollLeft = _ch ? _ch.offsetLeft : HOME_INDEX * _c.clientWidth; } },
                active: true,
                children: (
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
                    activeSatelliteChannel={activeSatelliteChannel}
                    onActiveSatelliteChannelChange={setActiveSatelliteChannel}
                    focusedSatelliteId={focusedSatelliteId}
                    focusSatelliteTrigger={focusSatelliteTrigger}
                    initialGlobeSubMode="GEO"
                    isActiveLevel={verticalLevel === 1}
                  />
                ),
              })}
            </div>
          )}
          {verticalLevel === 2 && (
            <div data-vertical-level={verticalLevel} className="absolute inset-0 z-45">
              <PageShell
                onBack={() => setVerticalLevel(1)}
                onHome={() => { setVerticalLevel(0); goToPage(HOME_INDEX); }}
                active={true}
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
                  placeData={selectedCountry ? {
                    name: selectedCountry.capital || selectedCountry.name,
                    displayName: selectedCountry.capital ? `${selectedCountry.capital}, ${selectedCountry.name}` : selectedCountry.name,
                    countryName: selectedCountry.name,
                    countryCode: selectedCountry.code || 'GLOBO',
                    flag: selectedCountry.flag,
                    language: selectedCountry.language || { name: selectedCountry.lang || 'Lingua Locale' },
                    currency: selectedCountry.currencyData || { code: selectedCountry.currency || 'EUR', symbol: '€' },
                    lat: selectedCountry?.lat ?? 0,
                    lng: selectedCountry?.lng ?? 0,
                    timezone: selectedCountry?.timezone,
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
          )}
          {verticalLevel === 3 && (
            <div data-vertical-level={verticalLevel} className="absolute inset-0 z-40">
              <PageShell
                onBack={() => setVerticalLevel(2)}
                onHome={() => { setVerticalLevel(0); goToPage(HOME_INDEX); }}
                active={true}
              >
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
                  activeSatelliteChannel="WEATHER"
                  onActiveSatelliteChannelChange={setActiveSatelliteChannel}
                  focusedSatelliteId={focusedSatelliteId}
                  focusSatelliteTrigger={focusSatelliteTrigger}
                  initialGlobeSubMode="3D"
                  isActiveLevel={verticalLevel === 3}
                  onLocationChange={handleMeteoNav}
                />
              </PageShell>
            </div>
          )}
        </div>
      )}

      {/* Navigazione unificata: menu flottante + X auto-hide */}
      {(() => {
        const isHome = currentPageIndex === HOME_INDEX;
        const goHomeGlobal = () => {
          setActiveSatelliteChannel(null);
          setCurrentPageIndex(HOME_INDEX);
          setVerticalLevel(0);
          setShowCreateModal(false);
          if (scrollContainerRef.current) {
            const c = scrollContainerRef.current;
            const ch = c.children[HOME_INDEX];
            c.scrollLeft = ch ? ch.offsetLeft : HOME_INDEX * c.clientWidth;
          }
        };
        const goBackGlobal = () => {
          if (currentPageIndex < HOME_INDEX) navigateToPage(currentPageIndex + 1);
          else if (currentPageIndex > HOME_INDEX) navigateToPage(currentPageIndex - 1);
          else {
            setActiveSatelliteChannel(null);
            setVerticalLevel((v) => Math.max(0, v - 1));
          }
        };
        const menuActions = [
          { id: 'publish', label: t('nav.publish'), icon: <Plus className="w-5 h-5" />, accent: '#00ff66', onClick: () => setShowCreateModal(true) },
          { id: 'back', label: t('nav.back'), icon: <ArrowLeft className="w-5 h-5" />, onClick: goBackGlobal },
          { id: 'home', label: t('nav.home'), icon: <Globe className="w-5 h-5" />, accent: '#00ff66', onClick: goHomeGlobal },
          { id: 'mappa', label: t('nav.map'), icon: <Map className="w-5 h-5" />, accent: '#06b6d4', onClick: () => { setCurrentPageIndex(HOME_INDEX); setVerticalLevel(2); } },
          { id: 'meteo', label: t('nav.weather'), icon: <CloudSun className="w-5 h-5" />, accent: '#38bdf8', onClick: () => { setCurrentPageIndex(HOME_INDEX); setVerticalLevel(3); } },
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

      {/* AutoTutor Pill - nascosto nella Home, visibile nelle altre pagine */}
      {currentPageIndex !== HOME_INDEX || verticalLevel > 0 ? (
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
