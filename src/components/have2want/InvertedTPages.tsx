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
  ShieldCheck,
  BookOpen,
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
import { AdPublishModal } from './AdPublishModal';
import { AdStreamManager } from '@/components/AdStreamManager';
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
import { PAGE_ORDER, HOME_INDEX, TOTAL_PAGES, TOTAL_LEVELS, VERTICAL_LEVELS, getPageByIndex } from '@/lib/invertedTNavigation';
import { TrackTrickPage } from '@/components/have2want/TrackTrickPage';
import PageHeader from '@/components/ui/PageHeader';
import LanguageSelectorModal from '@/components/LanguageSelectorModal';
import PrivacyGate from '@/components/PrivacyGate';
import { LegalShieldAndModeration } from '@/components/LegalShieldAndModeration';
import { ListingExpiryManager } from '@/components/ListingExpiryManager';
import { RegisterShopModal } from '@/components/RegisterShopModal';
import { AbuseReportModal } from '@/components/have2want/AbuseReportModal';
import { ExchangeProposalModal } from '@/components/have2want/ExchangeProposalModal';
import { getCountryAdPricingByType } from '@/lib/countryAdvertisingPricing';
import ProfileWalletModal from '@/components/have2want/ProfileWalletModal';
import { EmergencyBeacon } from '@/components/EmergencyBeacon';
import { GlobalSearchBar } from '@/components/GlobalSearchBar';
import AdBannerSlot from '@/components/ads/AdBannerSlot';
import { SalvavatuttoArchive } from '@/components/SalvavatuttoArchive';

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
  <div className="w-full h-full flex flex-col min-h-screen pt-14 bg-rose-50 dark:bg-rose-950/20">
    <PageHeader icon={AlertTriangle} title="Soccorso" subtitle="Emergenze mondiali, mutuo aiuto, presidi civici" color="rose" />
    <div className="flex-1 overflow-y-auto px-4 pb-16">
      <EmergencyBeacon userCity={selectedCountry?.name || 'Mondo'} />
      <WorldEmergencyModal
        isOpen={true}
        onClose={() => navigateToPage?.(HOME_INDEX)}
        defaultCountryCode={selectedCountry?.code || 'GLOBAL'}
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
  <div className="w-full h-full flex flex-col min-h-screen pt-14 bg-amber-50 dark:bg-amber-950/20">
    <PageHeader icon={MapPin} title="Vetrina PIN" subtitle="Visualizzazione Pubblicità & PIN Globo" color="amber" />
    <div className="flex-1 overflow-y-auto px-4 pb-16 pt-2">
      <div className="max-w-5xl mx-auto space-y-4">
        <AdBannerSlot placement="inline" />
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
  userPosition?: { lat: number; lng: number } | null;
  navigateToPage?: (index: number) => void;
}) => {
  const [mode, setMode] = React.useState<'choose' | 'creative' | 'sponsor'>('choose');
  const prefillName =
    (currentUser as any)?.businessName ||
    (currentUser as any)?.shopName ||
    (currentUser as any)?.username ||
    '';

  return (
    <div className="w-full h-full flex flex-col min-h-screen pt-14 bg-black">
      <PageHeader icon={Megaphone} title="Creatore Pubblicità" color="amber" />
      <div className="flex-1 overflow-y-auto px-4 pb-16">
        <div className="max-w-5xl mx-auto">
          {mode === 'choose' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4">
              <button
                onClick={() => setMode('creative')}
                className="p-6 rounded-2xl bg-zinc-950 border border-zinc-800 hover:border-[#00ff66] text-left cursor-pointer transition-colors"
              >
                <span className="block text-2xl mb-2">🎨</span>
                <span className="block text-sm font-black text-white">Crea creatività</span>
              </button>
              <button
                onClick={() => setMode('sponsor')}
                className="p-6 rounded-2xl bg-zinc-950 border border-zinc-800 hover:border-[#00ff66] text-left cursor-pointer transition-colors"
              >
                <span className="block text-2xl mb-2">🏪</span>
                <span className="block text-sm font-black text-white">Promuovi attività</span>
              </button>
            </div>
          )}

          {mode === 'creative' && (
            <div className="pt-2">
              <button onClick={() => setMode('choose')} className="text-xs text-zinc-400 mb-2 cursor-pointer">
                ← Indietro
              </button>
              <CreativeStudio
                embedded
                isOpen={true}
                onClose={() => setMode('choose')}
                currentUserId={currentUser?.id}
              />
            </div>
          )}

          {mode === 'sponsor' && (
            <div className="pt-2">
              <button onClick={() => setMode('choose')} className="text-xs text-zinc-400 mb-2 cursor-pointer">
                ← Indietro
              </button>
              <BusinessSponsorModal
                embedded
                isOpen={true}
                onClose={() => setMode('choose')}
                prefillName={prefillName}
                onAddSponsoredBusiness={((biz: any) => {
                  publishShopToCloud?.(biz);
                  setSponsoredBusinesses?.([biz, ...(sponsoredBusinesses || [])]);
                }) as any}
                currentLocation={{
                  lat: selectedCountry?.lat || 0,
                  lng: selectedCountry?.lng || 0,
                  city: selectedCountry?.name || '',
                  region: selectedCountry?.name || '',
                  countryCode: selectedCountry?.code || '',
                }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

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
  <div className="w-full h-full flex flex-col min-h-screen pt-14 bg-black">
    <PageHeader icon={Film} title="Defiance Pulse" color="rose" />
    <div className="flex-1 overflow-y-auto px-3 pb-16 space-y-4">
      <DefiancePulseHub
        embedded
        isOpen={true}
        onClose={() => navigateToPage?.(HOME_INDEX)}
      />
      <VideoCreator
        embedded
        isOpen={true}
        onClose={() => navigateToPage?.(HOME_INDEX)}
      />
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
  <div className="w-full h-full flex flex-col min-h-screen pt-14 bg-green-50 dark:bg-green-950/20">
    <PageHeader icon={MessageSquare} title="Chat e Videochat" subtitle="Messaggistica privata, note vocali, videochiamate P2P" color="emerald" />
    <div className="flex-1 overflow-y-auto px-4 pb-16">
      <PiChatUnifiedHub
        currentUserId={currentUser?.id}
        isOpen={active}
        onClose={() => {}}
        recipientName={activeChat?.participantName}
      />
      <ExchangeProposalModal
        isOpen={false}
        onClose={() => {}}
        sourceListing={{ id: "chat-demo", title: "Demo" } as any}
        currentUser={{ name: "Pioneer", username: "@pioneer" } as any}
        onProposeExchange={async () => {}}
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
  onOpenCreate,
}: {
  listings: any[];
  currentUser?: any;
  onOpenCreate?: () => void;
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
  <div className="w-full h-full flex flex-col min-h-screen pt-14 bg-purple-50 dark:bg-purple-950/20">
    <PageHeader icon={ShoppingBag} title="Marketplace Interno" subtitle="Merce comune, baratto, lavoro, punti sicuri, filtro prossimità" color="purple" />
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
        <GlobalSearchBar shops={[]} listings={listings || []} onFlyToTarget={() => {}} />
        <GlobalMarketplaceView
          currentUser={currentUser}
          onOpenCreate={onOpenCreate}
        />
        <ListingExpiryManager
          userListings={listings || []}
          onToggleAutoRenew={() => {}}
          onManualRenew={() => {}}
        />
        <AbuseReportModal
          isOpen={false}
          onClose={() => {}}
          targetId="listing-demo"
          targetType="listing"
        />
        <ExchangeProposalModal
          isOpen={false}
          onClose={() => {}}
          sourceListing={(listings && listings[0]) || { id: "demo", title: "Demo" } as any}
          currentUser={{ name: "Pioneer", username: "@pioneer" } as any}
          onProposeExchange={async () => {}}
        />
      </div>
    </div>
  </div>
);

/** Pagina 12: Guide & Riparazioni */
const GuidePage = ({
  guides = [],
  onAddGuide,
}: {
  guides?: any[];
  onAddGuide?: (guide: any) => void;
}) => (
  <div className="w-full h-full flex flex-col min-h-screen pt-14 bg-amber-50 dark:bg-amber-950/20">
    <PageHeader icon={BookOpen} title="Guide & Riparazioni" subtitle="Manuali, riuso e autoproduzione condivisa" color="amber" />
    <div className="flex-1 overflow-y-auto px-4 pb-16">
      <div className="max-w-5xl mx-auto">
        <SalvavatuttoArchive guides={guides as any} onAddGuide={onAddGuide || (() => {})} />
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
    <div className="w-full h-full flex flex-col min-h-screen pt-14 bg-orange-50 dark:bg-orange-950/20">
      <div className="relative shrink-0 px-4 py-4 sm:px-6 sm:py-6">
        <div className="max-w-5xl mx-auto">
          <PageHeader icon={ExternalLink} title="Market Esterni" subtitle="Partner, Gift Card, eSIM, Wallet" color="amber" />
          <div className="flex flex-wrap items-center gap-2 mt-2">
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
          <ExternalListings country={countryCode} query="" />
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
  <div className="w-full h-full flex flex-col min-h-screen pt-14 bg-emerald-50 dark:bg-emerald-950/20">
    <PageHeader icon={TreePine} title="Km 0" subtitle="Agricoltura, macelleria, ittico e produttori locali a filiera corta" color="emerald" />
    <div className="flex-1 overflow-y-auto px-4 pb-16">
      <VetrinaKmZero
        currentUser={currentUser}
      />
      <RegisterShopModal
        isOpen={false}
        onClose={() => {}}
        onRegister={() => {}}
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
  <div className="w-full h-full flex flex-col min-h-screen pt-14 bg-violet-50 dark:bg-violet-950/20">
    <PageHeader icon={Gamepad2} title="ActionFlow Hub" subtitle="Campagne ufficiali verificate" color="purple" />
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
  <div className="w-full h-full flex flex-col min-h-screen pt-14 bg-emerald-50 dark:bg-emerald-950/20">
    <PageHeader icon={Wallet} title="Profilo e Wallet" subtitle="Pi Studio Hub, Impostazioni, Modalità Discreta" color="emerald" />
    <div className="flex-1 overflow-y-auto px-4 pb-16">
      <div className="max-w-5xl mx-auto space-y-6">
        <section className="space-y-3">
          <h2 className="text-xs font-black uppercase tracking-widest text-emerald-500">Area pubblica</h2>
          <div className="space-y-3">
            <LanguageSelectorModal isOpen={true} onClose={() => {}} inline={true} />
            <RegisterShopModal
              isOpen={false}
              onClose={() => {}}
              onRegister={() => {}}
            />
          </div>
        </section>

        <section className="space-y-3 rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-4">
          <h2 className="text-xs font-black uppercase tracking-widest text-emerald-300">🔒 Area privata</h2>
          <p className="text-[11px] text-emerald-200/70">
            Portafoglio, credenziali e dati personali: visibili solo a te, gestiti tramite SDK ufficiali Pi e Firebase Auth.
          </p>
          <PioneerRewardsHubModal
            isOpen={true}
            onClose={() => navigateToPage?.(HOME_INDEX)}
          />
          <AdStreamManager currentUser={currentUser || ({ id: 'pioneer', piBalance: 0 } as any)} />
          <ProfileWalletModal isOpen={true} onClose={() => {}} savedCity="" onSaveCity={() => {}} onOpenPiVerification={() => {}} />
          <PrivacyGate isOpen={true} onAccept={() => {}} />
          <LegalShieldAndModeration currentUser={currentUser || {}} isAgreementAccepted={true} onAcceptAgreement={() => {}} />
        </section>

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
  userPosition,
  showPins,
  setShowPins,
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
  onNavigateToPage,
  onNavigateToLevel,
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
  userPosition?: { lat: number; lng: number } | null;
  setSelectedCountry: (c: any) => void;
  showPins?: boolean;
  setShowPins?: (v: boolean) => void;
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
  onNavigateToPage?: (index: number) => void;
  onNavigateToLevel?: (level: number) => void;
  focusedSatelliteId?: string | null;
  setFocusedSatelliteId: (id: string | null) => void;
  focusSatelliteTrigger: number;
  setFocusSatelliteTrigger: (t: number) => void;
  setShowCreateModal: (s: boolean) => void;
  globeAction?: any;
  sponsoredBusinesses?: any[];
}) => (
  <div className="w-full h-full relative">
    <MapView3DContainer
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
      onNavigateToPage={onNavigateToPage}
      onNavigateToLevel={onNavigateToLevel}
      userPosition={userPosition}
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
  userPosition?: { lat: number; lng: number } | null;
  setSelectedCountry: (c: any) => void;
  onBack: () => void;
}) => (
  <div className="w-full h-full flex flex-col min-h-screen pt-14 bg-zinc-950 dark:bg-zinc-900">
    <PageHeader icon={Globe} title="Geopolitico" subtitle="Confini politici e 195 paesi del mondo" color="indigo" onBack={onBack} />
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
  userPosition,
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
  userPosition?: { lat: number; lng: number } | null;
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
  onLocationChange?: (p?: any) => void;
}) => (
  <div className="w-full h-full flex flex-col min-h-screen pt-14 bg-cyan-50 dark:bg-cyan-950/20">
    <PageHeader icon={Map} title="Mappa 3D" subtitle="GPS, Strade/Edifici Reali, OSRM, Meteo Integrato, Webcam" color="sky" onBack={goVerticalDown} />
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
        placeData={selectedCountry ? {
          name: selectedCountry.capital || selectedCountry.name,
          displayName: selectedCountry.capital ? `${selectedCountry.capital}, ${selectedCountry.name}` : selectedCountry.name,
          countryName: selectedCountry.name,
          countryCode: selectedCountry.code || 'GLOBO',
          flag: selectedCountry.flag,
          language: selectedCountry.language || { name: selectedCountry.lang || 'Lingua Locale' },
          currency: selectedCountry.currencyData || { code: selectedCountry.currency || 'EUR', symbol: 'π' },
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
        onHandshake={() => {}}
        onOpenVoiceChat={handleOpenVoiceChat}
        onSelectExternalPlace={setSelectedExternalPlace as any}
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
  userPosition?: { lat: number; lng: number } | null;
  sponsoredBusinesses?: any[];
  onBack: () => void;
}) => {
  const [weatherEffectsEnabled, setWeatherEffectsEnabled] = React.useState(true);
  const placeName = selectedCountry?.name || targetCoords?.countryName || 'Mondo';

  return (
  <div className="w-full h-full flex flex-col min-h-screen pt-14 bg-black">
    <PageHeader icon={CloudSun} title="Meteo Live" color="sky" onBack={onBack} />
    <div className="flex-1 overflow-y-auto px-3 pb-16">
      <div className="max-w-5xl mx-auto space-y-3">
        <div className="flex items-center gap-1 text-[11px] text-zinc-400 font-mono">
          <span>Mondo</span>
          <span>›</span>
          <span className="text-white">{placeName}</span>
        </div>
        <LiveWeatherModal
          embedded
          isOpen={true}
          onClose={() => {}}
          weather={null}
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
          weatherEffectsEnabled={weatherEffectsEnabled}
          onToggleWeatherEffects={(enabled: boolean) => setWeatherEffectsEnabled(enabled)}
        />
      </div>
    </div>
  </div>
  );
};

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
  showPins?: boolean;
  setShowPins?: (v: boolean) => void;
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
  userPosition?: { lat: number; lng: number } | null;
  handleOpenVoiceChat?: () => void;
  setSelectedExternalPlace?: (p: any) => void;
  isFullscreenMap: boolean;
  handleToggleFullscreen?: () => void;
  savedCity: string;
  onSaveCity?: (city: string) => void;
  guides?: any[];
  onAddGuide?: (guide: any) => void;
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
  showPins,
  setShowPins,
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
  userPosition,
  handleOpenVoiceChat,
  setSelectedExternalPlace,
  isFullscreenMap,
  handleToggleFullscreen,
  savedCity,
  onSaveCity,
  guides,
  onAddGuide,
  onOpenPiVerification,
  onOpenZoneListings,
  setShowGuides,
  setShowDriveExport,
  setShowAuthorshipModal,
}) => {
  React.useEffect(() => {
    let startX = 0;
    let startY = 0;
    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    };
    const onEnd = (e: TouchEvent) => {
      if (e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - startX;
      const dy = e.changedTouches[0].clientY - startY;
      if (Math.abs(dx) < 48 && Math.abs(dy) < 48) return;
      if (Math.abs(dx) > Math.abs(dy)) {
        // Swipe orizzontale attivo solo nell'ultimo 20% inferiore dello schermo.
        if (startY < window.innerHeight * 0.8) return;
        // La barra orizzontale della T è attiva solo sulla Home (livello 0).
        if (verticalLevel !== 0) return;
        const nextIdx = dx < 0 ? Math.min(TOTAL_PAGES - 1, currentPageIndex + 1) : Math.max(0, currentPageIndex - 1);
        if (nextIdx !== currentPageIndex && typeof onPageChange === 'function') onPageChange(nextIdx);
      } else if (currentPageIndex === HOME_INDEX) {
        // Colonna verticale della T: Home -> Geo -> Mappa -> Meteo -> Home.
        const nextLvl = dy < 0
          ? (verticalLevel + 1) % TOTAL_LEVELS
          : (verticalLevel - 1 + TOTAL_LEVELS) % TOTAL_LEVELS;
        if (nextLvl !== verticalLevel && typeof onLevelChange === 'function') onLevelChange(nextLvl);
      }
    };
    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchend', onEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchend', onEnd);
    };
  }, [currentPageIndex, verticalLevel, onPageChange, onLevelChange]);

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

  const renderGlobePage = () => (
    <HomeGloboPage
      listings={listings}
      currentUser={currentUser}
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
      showPins={showPins}
      setShowPins={setShowPins}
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
      onNavigateToPage={onPageChange}
      onNavigateToLevel={onLevelChange}
      focusedSatelliteId={null}
      setFocusedSatelliteId={() => {}}
      focusSatelliteTrigger={0}
      setFocusSatelliteTrigger={() => {}}
      setShowCreateModal={setShowCreateModal}
      globeAction={null}
      sponsoredBusinesses={sponsoredBusinesses}
      userPosition={userPosition}
    />
  );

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
        return renderGlobePage();
      case 6:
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
            onOpenCreate={() => setShowCreateModal?.(true)}
            sponsoredBusinesses={sponsoredBusinesses}
          />
        );
      case 7:
        return (
          <TrackTrickPage
            currentUser={currentUser}
            selectedCountry={selectedCountry}
          />
        );
      case 8:
        return (
          <MarketEsterniPage
            currentUser={currentUser}
            selectedCountry={selectedCountry}
            navigateToPage={onPageChange}
          />
        );
      case 9:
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
      case 10:
        return (
          <ActionFlowPage sponsoredBusinesses={sponsoredBusinesses} />
        );
      case 11:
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
      case 12:
        return <GuidePage guides={guides} onAddGuide={onAddGuide} />;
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
      <nav className="absolute left-1 top-1/2 -translate-y-1/2 z-50 flex flex-col gap-1 font-mono">
        {PAGE_ORDER.map((p, idx) => {
          const active = idx === currentPageIndex;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onPageChange(idx)}
              title={p.label}
              className="flex items-center gap-1.5 cursor-pointer"
            >
              <span className={`w-1 h-4 rounded-sm ${active ? 'bg-[#22c55e] animate-pulse' : 'bg-transparent'}`} />
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: p.color }} />
              <span className={`hidden md:block text-[9px] uppercase tracking-tight ${active ? 'text-white' : 'text-zinc-500'}`}>
                {p.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Livello 0 (HOME): Globo 3D a schermo intero */}
      {verticalLevel === 0 && currentPageIndex === HOME_INDEX ? (
        renderGlobePage()
      ) : (
        <>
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
        </>
      )}

    </div>
  );
};

export default InvertedTPages;
