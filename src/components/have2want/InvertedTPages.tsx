// ============================================================================
// src/components/have2want/InvertedTPages.tsx
// Rendering delle 11 pagine orizzontali e 4 livelli verticali (Architettura T Inversa)
// ============================================================================
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { toast } from 'sonner';
import {
  AlertTriangle,
  MapPin,
  Megaphone,
  Film,
  MessageSquare,
  Globe,
  ShoppingBag,
  Building2,
  ExternalLink,
  TreePine,
  Gamepad2,
  Wallet,
  CloudSun,
  Map,
} from 'lucide-react';

// --- Page components ---
import WorldEmergencyModal from './WorldEmergencyModal';
import { TerritorialAdBanner } from './TerritorialAdBanner';
import CreativeStudio from './CreativeStudio';
import BusinessSponsorModal from './BusinessSponsorModal';
import DefiancePulseHub from './DefiancePulseHub';
import VideoCreator from './VideoCreator';
import PiChatUnifiedHub from './PiChatUnifiedHub';
import { GlobalMarketplaceView } from './GlobalMarketplaceView';
import { ExternalListings } from './ExternalListings';
import VetrinaKmZero from './VetrinaKmZero';
import ActionFlowHubModal from './ActionFlowHubModal';
import { PioneerRewardsHubModal } from './PioneerRewardsHubModal';
import PiNetworkHub from './PiNetworkHub';
import MapView3DContainer from './MapView3DContainer';
import Urbano3D from './Urbano3D';
import LiveWeatherModal from './LiveWeatherModal';
import MeteoNavigazioneModal from './MeteoNavigazioneModal';
import { CountrySelectorModal } from '@/components/CountrySelectorModal';
import { COUNTRIES } from '@/data/countries';
import { WORLD_COUNTRIES, isValidCoord, findCountryByNameOrCode } from '@/lib/worldAtlas';
import { applyGeoPrivacy } from '@/lib/geoPrivacy';
import { PAGE_ORDER, HOME_INDEX, VERTICAL_LEVELS, getPageByIndex } from '@/lib/invertedTNavigation';

// ============================================================================
// PAGE SHELL — contenitore a schermo pieno per ogni pagina orizzontale
// ============================================================================
const PageShell = ({
  onBack,
  onHome,
  children,
  active = true,
}: {
  onBack?: () => void;
  onHome?: () => void;
  children: React.ReactNode;
  active?: boolean;
}) => (
  <div className="relative w-full h-full flex flex-col bg-black">{children}</div>
);

// ============================================================================
// SINGOLE PAGINE ORIZZONTALI (indici 0-10)
// ============================================================================

/** Pagina 0: Soccorso */
const SoccorsoPage = ({
  selectedCountry,
  sponsoredBusinesses = [],
  navigateToPage,
}: {
  selectedCountry?: any;
  sponsoredBusinesses?: any[];
  navigateToPage?: (index: number) => void;
}) => (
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
        onClose={() => navigateToPage?.(HOME_INDEX)}
        defaultCountryCode={selectedCountry?.code || 'GLOBAL'}
        inline={true}
      />
    </div>
  </div>
);

/** Pagina 1: Vetrina PIN */
const VetrinaPinPage = ({
  currentUser,
  sponsoredBusinesses = [],
  navigateToPage,
}: {
  currentUser?: any;
  sponsoredBusinesses?: any[];
  navigateToPage?: (index: number) => void;
}) => (
  <div className="w-full h-full flex flex-col min-h-screen bg-amber-50 dark:bg-amber-950/20">
    <div className="relative shrink-0 px-4 py-4 sm:px-6 sm:py-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 rounded-2xl bg-amber-500/20 text-amber-600 dark:text-amber-400">
            <MapPin className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">Vetrina PIN</h1>
            <p className="text-sm text-amber-600/80 dark:text-amber-400/80">Visualizzazione Pubblicità & PIN Globo</p>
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
      </div>
    </div>
  </div>
);

/** Pagina 2: Pubblicità */
const PubblicitaPage = ({
  currentUser,
  selectedCountry,
  publishShopToCloud,
  setSponsoredBusinesses,
  sponsoredBusinesses = [],
  targetCoords,
  navigateToPage,
}: {
  currentUser?: any;
  selectedCountry?: any;
  publishShopToCloud?: any;
  setSponsoredBusinesses?: any;
  sponsoredBusinesses?: any[];
  targetCoords?: any;
  navigateToPage?: (index: number) => void;
}) => (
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
        <CreativeStudio
          isOpen={true}
          onClose={() => navigateToPage?.(HOME_INDEX)}
          currentUserId={currentUser?.id}
          sponsoredBusinesses={sponsoredBusinesses}
          userCoords={targetCoords ? { lat: targetCoords.lat, lng: targetCoords.lng } : (selectedCountry ? { lat: selectedCountry.lat, lng: selectedCountry.lng } : null)}
          inline={true}
        />
        <div className="pt-4">
          <BusinessSponsorModal
            isOpen={true}
            onClose={() => navigateToPage?.(HOME_INDEX)}
            onAddSponsoredBusiness={() => {}}
            currentLocation={{
              lat: selectedCountry?.lat || 0,
              lng: selectedCountry?.lng || 0,
              city: selectedCountry?.name || '',
              region: selectedCountry?.name || '',
              countryCode: selectedCountry?.code || '',
            }}
            inline={true}
          />
        </div>
      </div>
    </div>
  </div>
);

/** Pagina 3: Defiance Pulse */
const DefiancePage = ({
  currentUser,
  publishCreatorPromoToCloud,
  setCreatorPromos,
  creatorPromos = [],
  sponsoredBusinesses = [],
  navigateToPage,
}: {
  currentUser?: any;
  publishCreatorPromoToCloud?: any;
  setCreatorPromos?: any;
  creatorPromos?: any[];
  sponsoredBusinesses?: any[];
  navigateToPage?: (index: number) => void;
}) => (
  <div className="w-full h-full flex flex-col min-h-screen bg-black">
    <DefiancePulseHub
      isOpen={true}
      onClose={() => navigateToPage?.(HOME_INDEX)}
      currentUser={{ id: currentUser?.id || 'current_user', name: currentUser?.name }}
      onPublishPromo={() => {}}
      sponsoredBusinesses={sponsoredBusinesses}
      inline={true}
    />
    <VideoCreatorPlaceholder />
  </div>
);

/** Placeholder for VideoCreator inline */
const VideoCreatorPlaceholder = () => (
  <div className="px-4 pb-16">
    <div className="max-w-5xl mx-auto space-y-4">
      <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30">
        <h3 className="text-lg font-black text-white mb-2">Video Creator</h3>
        <p className="text-rose-300/80 text-sm">Crea e pubblica video con AI, musica e contenuti creator.</p>
      </div>
    </div>
  </div>
);

/** Pagina 4: Chat e Videochat */
const ChatPage = ({
  currentUser,
  activeChat,
  active,
  sponsoredBusinesses = [],
  navigateToPage,
}: {
  currentUser?: any;
  activeChat?: any;
  active?: boolean;
  sponsoredBusinesses?: any[];
  navigateToPage?: (index: number) => void;
}) => (
  <div className="w-full h-full flex flex-col min-h-screen bg-green-50 dark:bg-green-950/20">
    <div className="relative shrink-0 px-4 py-4 sm:px-6 sm:py-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 rounded-2xl bg-green-500/20 text-green-600 dark:text-green-400">
            <MessageSquare className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">Chat e Videochat</h1>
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

/** Pagina 5: Marketplace Interno */
const MarketplacePage = ({
  listings,
  currentUser,
  activeFilter,
  searchQuery,
  isDiscreetMode,
  handleToggleDiscreetMode,
  selectedCategory,
  setSelectedCategory,
  viewMode,
  setViewMode,
  proximityPreference,
  setProximityPreference,
  sponsoredBusinesses = [],
}: {
  listings: any[];
  currentUser?: any;
  activeFilter?: string | null;
  searchQuery: string;
  isDiscreetMode: boolean;
  handleToggleDiscreetMode: () => void;
  selectedCategory: string;
  setSelectedCategory: (cat: string) => void;
  viewMode: string;
  setViewMode: (mode: string) => void;
  proximityPreference: string;
  setProximityPreference: (pref: string) => void;
  sponsoredBusinesses?: any[];
}) => (
  <div className="w-full h-full flex flex-col min-h-screen bg-purple-50 dark:bg-purple-950/20">
    <div className="relative shrink-0 px-4 py-4 sm:px-6 sm:py-6">
      <div className="max-w-5xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 rounded-2xl bg-purple-500/20 text-purple-600 dark:text-purple-400">
            <ShoppingBag className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">Marketplace Interno</h1>
            <p className="text-sm text-purple-600/80 dark:text-purple-400/80">Merce comune, baratto, lavoro, punti sicuri, filtro prossimità</p>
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
          onResetFilter={() => {}}
          isDiscreetMode={isDiscreetMode}
          onToggleDiscreetMode={handleToggleDiscreetMode}
        />
      </div>
    </div>
  </div>
);

/** Pagina 6: Supply Compare */
const SupplyComparePage = ({
  currentUser,
  listings,
  navigateToPage,
}: {
  currentUser?: any;
  listings: any[];
  navigateToPage?: (index: number) => void;
}) => (
  <div className="w-full h-full flex flex-col min-h-screen bg-slate-50 dark:bg-slate-950/20">
    <div className="relative shrink-0 px-4 py-4 sm:px-6 sm:py-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 rounded-2xl bg-slate-500/20 text-slate-600 dark:text-slate-400">
            <Building2 className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">Confronta e Risparmia</h1>
            <p className="text-sm text-slate-600/80 dark:text-slate-400/80">Comparazione prezzi e offerte tra commercianti</p>
          </div>
        </div>
      </div>
    </div>
    <div className="flex-1 overflow-y-auto px-4 pb-16">
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-900/30 border border-slate-300 dark:border-slate-700">
          <h3 className="text-lg font-black text-gray-900 dark:text-white mb-3">Confronta & Risparmia</h3>
          <p className="text-slate-700 dark:text-slate-300">Seleziona due o più annunci per confrontare prezzi, condizioni e disponibilità.</p>
        </div>
      </div>
    </div>
  </div>
);

/** Pagina 7: Market Esterni */
const MarketEsterniPage = ({
  currentUser,
  selectedCountry,
  navigateToPage,
}: {
  currentUser?: any;
  selectedCountry?: any;
  navigateToPage?: (index: number) => void;
}) => {
  const [channel, setChannel] = React.useState('external');
  const countryCode = selectedCountry?.code || 'GLOBAL';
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
          <ExternalListings countryCode={countryCode} channel={channel} />
        </div>
      </div>
    </div>
  );
};

/** Pagina 8: Km 0 */
const Km0Page = ({
  listings,
  currentUser,
  activeFilter,
  searchQuery,
  isDiscreetMode,
  handleToggleDiscreetMode,
  sponsoredBusinesses = [],
}: {
  listings: any[];
  currentUser?: any;
  activeFilter?: string | null;
  searchQuery: string;
  isDiscreetMode: boolean;
  handleToggleDiscreetMode: () => void;
  sponsoredBusinesses?: any[];
}) => (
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
        onResetFilter={() => {}}
        isDiscreetMode={isDiscreetMode}
        onToggleDiscreetMode={handleToggleDiscreetMode}
      />
    </div>
  </div>
);

/** Pagina 9: ActionFlow */
const ActionFlowPage = ({
  sponsoredBusinesses = [],
}: {
  sponsoredBusinesses?: any[];
}) => (
  <div className="w-full h-full flex flex-col min-h-screen bg-violet-50 dark:bg-violet-950/20">
    <div className="relative shrink-0 px-4 py-4 sm:px-6 sm:py-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-violet-500/20 text-violet-600 dark:text-violet-400">
            <Gamepad2 className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">ActionFlow Hub</h1>
            <p className="text-sm text-violet-600/80 dark:text-violet-400/80">Campagne ufficiali verificate</p>
          </div>
        </div>
      </div>
    </div>
    <div className="flex-1 overflow-y-auto px-4 pb-16 pt-2">
      <div className="max-w-5xl mx-auto">
        <ActionFlowHubModal isOpen={true} onClose={() => {}} />
      </div>
    </div>
  </div>
);

/** Pagina 10: Profilo e Wallet */
const ProfiloPage = ({
  currentUser,
  savedCity,
  onSaveCity,
  onOpenPiVerification,
  onOpenZoneListings,
  setShowGuides,
  setShowDriveExport,
  setShowAuthorshipModal,
  sponsoredBusinesses = [],
  navigateToPage,
}: {
  currentUser?: any;
  savedCity: string;
  onSaveCity: (city: string) => void;
  onOpenPiVerification: () => void;
  onOpenZoneListings: () => void;
  setShowGuides: (show: boolean) => void;
  setShowDriveExport: (show: boolean) => void;
  setShowAuthorshipModal: (show: boolean) => void;
  sponsoredBusinesses?: any[];
  navigateToPage?: (index: number) => void;
}) => (
  <div className="w-full h-full flex flex-col min-h-screen bg-emerald-50 dark:bg-emerald-950/20">
    <div className="relative shrink-0 px-4 py-4 sm:px-6 sm:py-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 rounded-2xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
            <Wallet className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">Profilo e Wallet</h1>
            <p className="text-sm text-emerald-600/80 dark:text-emerald-400/80">Pi Studio Hub, Impostazioni, Modalità Discreta</p>
          </div>
        </div>
      </div>
    </div>
    <div className="flex-1 overflow-y-auto px-4 pb-16">
      <div className="max-w-5xl mx-auto space-y-6">
        <PioneerRewardsHubModal
          isOpen={true}
          onClose={() => navigateToPage?.(HOME_INDEX)}
          inline={true}
        />
        <div className="pt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            onClick={() => setShowGuides(true)}
            className="w-full py-3 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 hover:bg-emerald-200 dark:hover:bg-emerald-800/50 text-left text-xs font-bold flex items-center justify-center gap-2 text-emerald-800 dark:text-emerald-200"
          >
            <span>📚</span> <span>Salvavatutto Archive</span>
          </button>
          <button
            onClick={() => setShowDriveExport(true)}
            className="w-full py-3 rounded-xl bg-sky-100 dark:bg-sky-900/30 hover:bg-sky-200 dark:hover:bg-sky-800/50 text-left text-xs font-bold flex items-center justify-center gap-2 text-sky-800 dark:text-sky-200"
          >
            <span>☁️</span> <span>Drive Exporter</span>
          </button>
          <button
            onClick={() => setShowAuthorshipModal(true)}
            className="w-full py-3 rounded-xl bg-violet-100 dark:bg-violet-900/30 hover:bg-violet-200 dark:hover:bg-violet-800/50 text-left text-xs font-bold flex items-center justify-center gap-2 text-violet-800 dark:text-violet-200"
          >
            <span>🏆</span> <span>Certificato Autore</span>
          </button>
        </div>
      </div>
    </div>
  </div>
);

// ============================================================================
// LIVELLI VERTICALI (0=HOME/Globo, 1=GEOPOLITICO, 2=MAPPA, 3=METEO)
// ============================================================================

/** Livello 0: HOME — Globo 3D */
const HomeGloboPage = ({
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
}: {
  listings: any[];
  currentUser?: any;
  activeFilter?: string | null;
  setActiveFilter: (f: string | null) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  viewMode: string;
  setViewMode: (m: string) => void;
  resetWorldCount: number;
  handleResetToWorld: () => void;
  focusItalyCount: number;
  selectedCountry?: any;
  setSelectedCountry: (c: any) => void;
  countrySelectCount: number;
  openPiHubCount: number;
  openAdModalCount: number;
  openVoiceChatCount: number;
  isDiscreetMode: boolean;
  handleToggleDiscreetMode: () => void;
  proximityPreference: string;
  setProximityPreference: (p: string) => void;
  handleTriggerHandshake: (l: any) => void;
  handleBuildingSelect: (l: any) => void;
  handleOpenAdHub: () => void;
  setShowTutorModal: (s: boolean) => void;
  activeSatelliteChannel?: string | null;
  setActiveSatelliteChannel: (c: string | null) => void;
  focusedSatelliteId?: string | null;
  setFocusedSatelliteId: (id: string | null) => void;
  focusSatelliteTrigger: number;
  setFocusSatelliteTrigger: (t: number) => void;
  setShowCreateModal: (s: boolean) => void;
  globeAction?: any;
  sponsoredBusinesses?: any[];
}) => (
  <div className="flex-1 min-h-0 w-full relative">
    <MapView3DContainer
      hideOverlayBars={true}
      listings={listings}
      currentProfile={currentUser}
      filter={activeFilter}
      searchQuery={searchQuery}
      viewMode={viewMode}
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
      onOpenTutor={() => setShowTutorModal(true)}
      activeSatelliteChannel={activeSatelliteChannel}
      onActiveSatelliteChannelChange={setActiveSatelliteChannel}
      focusedSatelliteId={focusedSatelliteId}
      focusSatelliteTrigger={focusSatelliteTrigger}
    />
  </div>
);

/** Livello 1: GEOPOLITICO — confini e 195 paesi */
const GeopoliticoLevel = ({
  selectedCountry,
  setSelectedCountry,
  onBack,
}: {
  selectedCountry?: any;
  setSelectedCountry: (c: any) => void;
  onBack: () => void;
}) => (
  <div className="w-full h-full flex flex-col min-h-screen bg-zinc-950 dark:bg-zinc-900">
    <div className="relative shrink-0 px-4 py-4 sm:px-6 sm:py-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 rounded-2xl bg-zinc-800/50 text-zinc-400 dark:text-zinc-400">
            <Globe className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">Geopolitico</h1>
            <p className="text-sm text-zinc-600/80 dark:text-zinc-400/80">Confini politici e 195 paesi del mondo</p>
          </div>
        </div>
      </div>
    </div>
    <div className="flex-1 overflow-y-auto px-4 pb-16">
      <CountrySelectorModal
        isOpen={true}
        onClose={onBack}
        selectedCountry={selectedCountry || null}
        onSelectCountry={setSelectedCountry}
        listingsCountsByCountry={{}}
      />
    </div>
  </div>
);

/** Livello 2: MAPPA — Urbano 3D, edifici e rotte OSRM */
const MappaLevel = ({
  targetCoords,
  selectedCountry,
  handleBuildingSelect,
  isFullscreenMap,
  handleToggleFullscreen,
  activeSatelliteChannel,
  handleOpenVoiceChat,
  setSelectedExternalPlace,
  activeFilter,
  listings,
  sponsoredBusinesses,
  creatorPromos,
  goVerticalDown,
  onLocationChange,
}: {
  targetCoords?: any;
  selectedCountry?: any;
  handleBuildingSelect: (l: any) => void;
  isFullscreenMap: boolean;
  handleToggleFullscreen: () => void;
  activeSatelliteChannel?: string | null;
  handleOpenVoiceChat: () => void;
  setSelectedExternalPlace: (p: any) => void;
  activeFilter?: string | null;
  listings: any[];
  sponsoredBusinesses?: any[];
  creatorPromos?: any[];
  goVerticalDown: () => void;
  onLocationChange: (p: any) => void;
}) => (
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
          lat: selectedCountry.lat,
          lng: selectedCountry.lng,
          timezone: selectedCountry.timezone,
        } : null}
        onLocationChange={(place) => {
          if (place && isValidCoord(place.lat, place.lng)) {
            onLocationChange(place);
          }
        }}
        filter={activeFilter}
        filteredListings={listings}
        onSelectListing={handleBuildingSelect}
        selectedListing={null}
        onBackToGlobe={() => { goVerticalDown(); }}
        sponsoredBusinesses={sponsoredBusinesses}
        creatorPromos={creatorPromos}
        onOpenVoiceChat={handleOpenVoiceChat}
        onSelectExternalPlace={setSelectedExternalPlace}
      />
    </div>
  </div>
);

/** Livello 3: METEO — Globo, RainViewer e cartina meteorologica */
const MeteoLevel = ({
  selectedCountry,
  targetCoords,
  sponsoredBusinesses = [],
  onBack,
}: {
  selectedCountry?: any;
  targetCoords?: any;
  sponsoredBusinesses?: any[];
  onBack: () => void;
}) => (
  <div className="w-full h-full flex flex-col min-h-screen bg-sky-50 dark:bg-sky-950/20">
    <div className="relative shrink-0 px-4 py-4 sm:px-6 sm:py-6">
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
      </div>
    </div>
    <div className="flex-1 overflow-y-auto px-4 pb-16">
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="p-4 rounded-2xl bg-sky-100 dark:bg-sky-900/30 border border-sky-300 dark:border-sky-700">
          <h3 className="text-lg font-black text-gray-900 dark:text-white mb-3">🌍 Seleziona un territorio per il meteo locale</h3>
          <p className="text-sky-700 dark:text-sky-300">Tocca un paese sul globo o usa il selettore nazione per vedere le condizioni meteo in tempo reale.</p>
        </div>
        <LiveWeatherModal
          inline
          place={selectedCountry ? {
            name: selectedCountry.name,
            countryName: selectedCountry.name,
            lat: selectedCountry.lat,
            lng: selectedCountry.lng,
            timezone: selectedCountry.timezone || 'UTC',
          } : (targetCoords ? {
            name: targetCoords.countryName || 'Destinazione',
            countryName: targetCoords.countryName || 'Mondo',
            lat: targetCoords.lat,
            lng: targetCoords.lng,
            timezone: 'UTC',
          } : null)}
          country={selectedCountry || null}
          weatherEffectsEnabled={true}
        />
      </div>
    </div>
  </div>
);

// ============================================================================
// COMPONENTE PRINCIPALE: InvertedTPages
// ============================================================================

interface InvertedTPagesProps {
  /** Indice pagina corrente (0-10) */
  currentPageIndex: number;
  /** Livello verticale corrente (0-3) */
  verticalLevel: number;
  /** Callback cambio pagina */
  onPageChange: (index: number) => void;
  /** Callback cambio livello */
  onLevelChange: (level: number) => void;
  /** Callback navigazione home */
  onGoHome: () => void;
  /** Dati applicativi condivisi */
  listings: any[];
  currentUser?: any;
  activeFilter?: string | null;
  setActiveFilter?: (f: string | null) => void;
  searchQuery: string;
  setSearchQuery?: (q: string) => void;
  viewMode: string;
  setViewMode?: (m: string) => void;
  resetWorldCount: number;
  handleResetToWorld?: () => void;
  focusItalyCount: number;
  selectedCountry?: any;
  setSelectedCountry?: (c: any) => void;
  countrySelectCount: number;
  openPiHubCount: number;
  openAdModalCount: number;
  openVoiceChatCount: number;
  isDiscreetMode: boolean;
  handleToggleDiscreetMode?: () => void;
  proximityPreference: string;
  setProximityPreference?: (p: string) => void;
  handleTriggerHandshake?: (l: any) => void;
  handleBuildingSelect?: (l: any) => void;
  handleOpenAdHub?: () => void;
  setShowTutorModal?: (s: boolean) => void;
  activeSatelliteChannel?: string | null;
  setActiveSatelliteChannel?: (c: string | null) => void;
  focusedSatelliteId?: string | null;
  setFocusedSatelliteId?: (id: string | null) => void;
  focusSatelliteTrigger: number;
  setFocusSatelliteTrigger?: (t: number) => void;
  setShowCreateModal?: (s: boolean) => void;
  globeAction?: any;
  sponsoredBusinesses?: any[];
  creatorPromos?: any[];
  activeChat?: any;
  targetCoords?: any;
  handleOpenVoiceChat?: () => void;
  setSelectedExternalPlace?: (p: any) => void;
  isFullscreenMap: boolean;
  handleToggleFullscreen?: () => void;
  savedCity: string;
  onSaveCity?: (city: string) => void;
  onOpenPiVerification?: () => void;
  onOpenZoneListings?: () => void;
  setShowGuides?: (s: boolean) => void;
  setShowDriveExport?: (s: boolean) => void;
  setShowAuthorshipModal?: (s: boolean) => void;
}

export const InvertedTPages: React.FC<InvertedTPagesProps> = ({
  currentPageIndex,
  verticalLevel,
  onPageChange,
  onLevelChange,
  onGoHome,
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
  sponsoredBusinesses,
  creatorPromos,
  activeChat,
  targetCoords,
  handleOpenVoiceChat,
  setSelectedExternalPlace,
  isFullscreenMap,
  handleToggleFullscreen,
  savedCity,
  onSaveCity,
  onOpenPiVerification,
  onOpenZoneListings,
  setShowGuides,
  setShowDriveExport,
  setShowAuthorshipModal,
}) => {
  const page = getPageByIndex(currentPageIndex);
  const level = VERTICAL_LEVELS.find((l) => l.level === verticalLevel);

  // Determina se mostrare il livello verticale sopra la pagina corrente
  const showVerticalLevel = verticalLevel > 0;

  const handleVerticalBack = useCallback(() => {
    onLevelChange(verticalLevel - 1);
  }, [onLevelChange, verticalLevel]);

  const handleVerticalHome = useCallback(() => {
    onLevelChange(0);
    onGoHome();
  }, [onLevelChange, onGoHome]);

  // Render pagina orizzontale
  const renderHorizontalPage = () => {
    switch (currentPageIndex) {
      case 0:
        return (
          <SoccorsoPage
            selectedCountry={selectedCountry}
            sponsoredBusinesses={sponsoredBusinesses}
            navigateToPage={onPageChange}
          />
        );
      case 1:
        return (
          <VetrinaPinPage
            currentUser={currentUser}
            sponsoredBusinesses={sponsoredBusinesses}
            navigateToPage={onPageChange}
          />
        );
      case 2:
        return (
          <PubblicitaPage
            currentUser={currentUser}
            selectedCountry={selectedCountry}
            publishShopToCloud={() => {}}
            setSponsoredBusinesses={() => {}}
            sponsoredBusinesses={sponsoredBusinesses}
            targetCoords={targetCoords}
            navigateToPage={onPageChange}
          />
        );
      case 3:
        return (
          <DefiancePage
            currentUser={currentUser}
            publishCreatorPromoToCloud={() => {}}
            setCreatorPromos={() => {}}
            creatorPromos={creatorPromos}
            sponsoredBusinesses={sponsoredBusinesses}
            navigateToPage={onPageChange}
          />
        );
      case 4:
        return (
          <ChatPage
            currentUser={currentUser}
            activeChat={activeChat}
            active={currentPageIndex === 4}
            sponsoredBusinesses={sponsoredBusinesses}
            navigateToPage={onPageChange}
          />
        );
      case 5:
        return (
          <MarketplacePage
            listings={listings}
            currentUser={currentUser}
            activeFilter={activeFilter}
            searchQuery={searchQuery}
            isDiscreetMode={isDiscreetMode}
            handleToggleDiscreetMode={handleToggleDiscreetMode || (() => {})}
            selectedCategory="ALL"
            setSelectedCategory={() => {}}
            viewMode={viewMode}
            setViewMode={setViewMode || (() => {})}
            proximityPreference={proximityPreference}
            setProximityPreference={setProximityPreference || (() => {})}
            sponsoredBusinesses={sponsoredBusinesses}
          />
        );
      case 6:
        return (
          <SupplyComparePage
            currentUser={currentUser}
            listings={listings}
            navigateToPage={onPageChange}
          />
        );
      case 7:
        return (
          <MarketEsterniPage
            currentUser={currentUser}
            selectedCountry={selectedCountry}
            navigateToPage={onPageChange}
          />
        );
      case 8:
        return (
          <Km0Page
            listings={listings}
            currentUser={currentUser}
            activeFilter={activeFilter}
            searchQuery={searchQuery}
            isDiscreetMode={isDiscreetMode}
            handleToggleDiscreetMode={handleToggleDiscreetMode || (() => {})}
            sponsoredBusinesses={sponsoredBusinesses}
          />
        );
      case 9:
        return (
          <ActionFlowPage sponsoredBusinesses={sponsoredBusinesses} />
        );
      case 10:
        return (
          <ProfiloPage
            currentUser={currentUser}
            savedCity={savedCity}
            onSaveCity={onSaveCity || (() => {})}
            onOpenPiVerification={onOpenPiVerification || (() => {})}
            onOpenZoneListings={onOpenZoneListings || (() => {})}
            setShowGuides={setShowGuides || (() => {})}
            setShowDriveExport={setShowDriveExport || (() => {})}
            setShowAuthorshipModal={setShowAuthorshipModal || (() => {})}
            sponsoredBusinesses={sponsoredBusinesses}
            navigateToPage={onPageChange}
          />
        );
      default:
        return null;
    }
  };

  // Render livello verticale (sovrapposto alla pagina HOME)
  const renderVerticalLevel = () => {
    switch (verticalLevel) {
      case 1:
        return (
          <GeopoliticoLevel
            selectedCountry={selectedCountry}
            setSelectedCountry={setSelectedCountry || (() => {})}
            onBack={handleVerticalBack}
          />
        );
      case 2:
        return (
          <MappaLevel
            targetCoords={targetCoords}
            selectedCountry={selectedCountry}
            handleBuildingSelect={handleBuildingSelect || (() => {})}
            isFullscreenMap={isFullscreenMap}
            handleToggleFullscreen={handleToggleFullscreen || (() => {})}
            activeSatelliteChannel={activeSatelliteChannel}
            handleOpenVoiceChat={handleOpenVoiceChat || (() => {})}
            setSelectedExternalPlace={setSelectedExternalPlace || (() => {})}
            activeFilter={activeFilter}
            listings={listings}
            sponsoredBusinesses={sponsoredBusinesses}
            creatorPromos={creatorPromos}
            goVerticalDown={handleVerticalBack}
            onLocationChange={(place) => {
              if (setSelectedCountry) {
                const country = findCountryByNameOrCode(place.countryName || place.name || '');
                if (country) setSelectedCountry(country);
              }
            }}
          />
        );
      case 3:
        return (
          <MeteoLevel
            selectedCountry={selectedCountry}
            targetCoords={targetCoords}
            sponsoredBusinesses={sponsoredBusinesses}
            onBack={handleVerticalBack}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="w-full h-full relative overflow-hidden bg-black">
      {/* Pagina orizzontale (sempre visibile) */}
      <div className="w-full h-full">
        {renderHorizontalPage()}
      </div>

      {/* Livello verticale sovrapposto (solo se verticalLevel > 0) */}
      {showVerticalLevel && verticalLevel > 0 && (
        <div className="absolute inset-0 z-40">
          <PageShell
            onBack={handleVerticalBack}
            onHome={handleVerticalHome}
            active={true}
            children={renderVerticalLevel()}
          />
        </div>
      )}
    </div>
  );
};

export default InvertedTPages;
