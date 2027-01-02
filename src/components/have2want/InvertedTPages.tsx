// HAVE2WANT PLUS — T Rovesciata (Riorganizzazione Strutturale ⊥)
// Pagine orizzontali (Pubblicità, Defiance, Market Esterni), livello Meteo drill-down,
// e overlay navigatore ⊥ con menu verticale sinistro monospace e swipe confinato all'ultimo 20%.

import React, { useState, useRef } from 'react';
import {
  Megaphone,
  Palette,
  Video,
  ExternalLink,
  ArrowLeft,
  X,
  Mic,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import BusinessSponsorModal from './BusinessSponsorModal';
import CreativeStudio from './CreativeStudio';
import DefiancePulseHub from './DefiancePulseHub';
import VideoCreator from './VideoCreator';
import UnifiedAIStudio, { type SavedCommercialSpot } from './UnifiedAIStudio';
import type { SpotPublishSettings } from './SpotPreviewModal';
import { AudioAdManager } from './AudioAdManager';
import MeteoMapView from './MeteoMapView';
import DisappearingAdBanner from './DisappearingAdBanner';
import { TerritorialAdBanner } from './TerritorialAdBanner';
import { ExternalListings } from './ExternalListings';
import { getMarketplaces } from '@/lib/externalMarketplaces';
import { pickPhoto } from '@/lib/categoryPhotos';
import { WORLD_COUNTRIES } from '@/lib/worldAtlas';
import { sortByPiPriority } from '@/data/piNetworkPriority';
import {
  HOME_HORIZONTAL_INDEX,
  VERTICAL_GLOBE_LEVELS,
  VerticalGlobeLevel,
  wrapHorizontalIndex,
  wrapVerticalLevel,
  SWIPE_THRESHOLD_PX,
} from '@/lib/invertedTNavigation';
import { toSafeExternalUrl } from '@/lib/safeUrl';

// Prima l'Italia e i Paesi con la comunità Pi più numerosa, poi tutti gli altri.
const EXTERNAL_COUNTRY_OPTIONS = sortByPiPriority(WORLD_COUNTRIES);

/* ============================================================================
   PAGINA 2: PUBBLICITÀ (accessi separati e visivi per ogni esigenza)
   Grafica · Video & Spot · Audio AI · Campagne · Studio completo
   ============================================================================ */
type PubblicitaSubTab =
  | 'HOME'
  | 'GRAFICA'
  | 'VIDEO'
  | 'AUDIO'
  | 'CAMPAGNE'
  | 'STUDIO'
  | 'STUDIO_COMPLETO';

const PUBBLICITA_TOOLS: Array<{
  id: PubblicitaSubTab;
  label: string;
  photoSeed: string;
  icon: React.ReactNode;
  accent: string;
}> = [
  { id: 'GRAFICA', label: 'Grafica', photoSeed: 'h2w-ad-grafica', icon: <Palette className="w-4 h-4" />, accent: 'text-[#00ff66]' },
  { id: 'VIDEO', label: 'Video & Spot', photoSeed: 'h2w-ad-video', icon: <Video className="w-4 h-4" />, accent: 'text-sky-300' },
  { id: 'AUDIO', label: 'Audio AI', photoSeed: 'h2w-ad-audio', icon: <Mic className="w-4 h-4" />, accent: 'text-emerald-300' },
  { id: 'CAMPAGNE', label: 'Campagne', photoSeed: 'h2w-ad-campagne', icon: <Megaphone className="w-4 h-4" />, accent: 'text-amber-300' },
  { id: 'STUDIO_COMPLETO', label: 'Studio AI', photoSeed: 'h2w-ad-studio', icon: <Sparkles className="w-4 h-4" />, accent: 'text-fuchsia-300' },
];

export function PubblicitaPage({
  onAddSponsoredBusiness,
  h2wCommercialAds = [],
  onAddCommercialAd,
  publishedSpots = [],
  onPublishSpot,
  onRemoveSpot,
  currentLocation,
  currentUserId = 'current_user',
  defaultSellerName = '',
  initialSubTab = 'HOME',
}: {
  onAddSponsoredBusiness: (biz: any) => boolean | Promise<boolean> | void;
  h2wCommercialAds?: Array<{ id: string; title: string; mediaUrl: string; placement?: string }>;
  onAddCommercialAd: (ad: { id: string; title: string; mediaUrl: string; placement?: string }) => void;
  publishedSpots?: SavedCommercialSpot[];
  onPublishSpot?: (settings: SpotPublishSettings) => void;
  onRemoveSpot?: (id: string) => void;
  currentLocation?: { lat?: number | null; lng?: number | null; city?: string; region?: string; countryCode?: string };
  currentUserId?: string;
  defaultSellerName?: string;
  initialSubTab?: PubblicitaSubTab;
}) {
  const [selectedFlow, setSelectedFlow] = useState<PubblicitaSubTab>(initialSubTab);

  React.useEffect(() => {
    setSelectedFlow(initialSubTab);
  }, [initialSubTab]);

  const goHome = () => setSelectedFlow('HOME');

  return (
    <div className="w-full h-full flex flex-col bg-zinc-950 text-white overflow-hidden">
      {selectedFlow !== 'HOME' && (
        <div className="flex items-center justify-end px-4 py-1.5 shrink-0">
          <button
            type="button"
            onClick={goHome}
            className="bg-transparent border-0 p-0 text-xs font-bold text-zinc-300 hover:text-[#00ff66] flex items-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Indietro</span>
          </button>
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-hidden relative">
        {selectedFlow === 'HOME' && (
          <div className="w-full h-full overflow-y-auto flex flex-col items-center p-4 bg-zinc-950 gap-4">
            <div className="w-full max-w-2xl">
              <DisappearingAdBanner placement="pubblicita_page" />
            </div>

            <div className="w-full max-w-2xl grid grid-cols-2 gap-2.5">
              {PUBBLICITA_TOOLS.map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  id={`btn-pubblicita-tool-${tool.id.toLowerCase()}`}
                  onClick={() => setSelectedFlow(tool.id)}
                  className="relative h-28 sm:h-32 overflow-hidden bg-zinc-900 cursor-pointer group text-left"
                >
                  <img
                    src={pickPhoto(tool.photoSeed)}
                    alt=""
                    loading="lazy"
                    className="absolute inset-0 w-full h-full object-cover opacity-55 group-hover:opacity-75 transition-opacity"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                  <div className={`absolute top-2 left-2 w-7 h-7 rounded-full bg-black/60 backdrop-blur flex items-center justify-center ${tool.accent}`}>
                    {tool.icon}
                  </div>
                  <span className="absolute bottom-2 left-2 right-2 text-sm font-black text-white leading-tight">
                    {tool.label}
                  </span>
                </button>
              ))}
            </div>

            <div className="w-full max-w-2xl">
              <TerritorialAdBanner />
            </div>
          </div>
        )}

        {(selectedFlow === 'GRAFICA' || selectedFlow === 'STUDIO') && (
          <CreativeStudio
            isOpen={true}
            embedded={true}
            onClose={goHome}
            currentUserId={currentUserId}
            currentCity={currentLocation?.city || ''}
            onExport={(res) => {
              if (res?.dataUrl) {
                onAddCommercialAd({
                  id: 'cs_' + Date.now(),
                  title: 'Creatività H2W',
                  mediaUrl: res.dataUrl,
                  placement: 'BANNER',
                });
                toast.success('Creatività pronta!');
                setSelectedFlow('CAMPAGNE');
              }
            }}
          />
        )}

        {selectedFlow === 'VIDEO' && (
          <VideoCreator
            isOpen={true}
            embedded={true}
            currentUserId={currentUserId}
            onClose={goHome}
            onExport={(res) => {
              if (res?.blobUrl) {
                onAddCommercialAd({
                  id: 'vc_' + Date.now(),
                  title: 'Video spot H2W',
                  mediaUrl: res.blobUrl,
                  placement: 'VIDEO',
                });
                toast.success('Video spot pronto!');
                setSelectedFlow('CAMPAGNE');
              }
            }}
          />
        )}

        {selectedFlow === 'AUDIO' && (
          <div className="w-full h-full overflow-y-auto p-4 flex justify-center">
            <div className="w-full max-w-xl">
              <AudioAdManager
                currentCity={currentLocation?.city || ''}
                currentBusinessName={defaultSellerName}
                countryCode={currentLocation?.countryCode || ''}
              />
            </div>
          </div>
        )}

        {selectedFlow === 'CAMPAGNE' && (
          <BusinessSponsorModal
            isOpen={true}
            embedded={true}
            onClose={goHome}
            onAddSponsoredBusiness={onAddSponsoredBusiness as unknown as () => void}
            onOpenCreativeStudio={() => setSelectedFlow('GRAFICA')}
            attachedCommercialBanner={(h2wCommercialAds[0] || null) as any}
            currentLocation={{
              lat: typeof currentLocation?.lat === 'number' ? currentLocation.lat : Number.NaN,
              lng: typeof currentLocation?.lng === 'number' ? currentLocation.lng : Number.NaN,
              city: currentLocation?.city || '',
              region: currentLocation?.region || '',
              countryCode: currentLocation?.countryCode || '',
            }}
          />
        )}

        {selectedFlow === 'STUDIO_COMPLETO' && (
          <UnifiedAIStudio
            onClose={goHome}
            onPublishSpot={(settings) => {
              onPublishSpot?.(settings);
              goHome();
            }}
            publishedSpots={publishedSpots}
            onRemoveSpot={onRemoveSpot}
            currentUserId={currentUserId}
            currentCity={currentLocation?.city || ''}
            countryCode={currentLocation?.countryCode || ''}
            defaultSellerName={defaultSellerName}
          />
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   PAGINA 3: DEFIANCEPULSE (DefiancePulse Hub + Video Creator AI)
   ============================================================================ */
export function DefiancePage({
  currentCountryCode = 'GLOBAL',
  defianceCreatorVideos = [],
  onAddCreatorVideo,
  currentUserId = 'current_user',
  username = '@creator_defiance',
  initialSubTab = 'HUB',
}: {
  currentCountryCode?: string;
  defianceCreatorVideos?: Array<any>;
  onAddCreatorVideo: (video: any) => void;
  currentUserId?: string;
  username?: string;
  initialSubTab?: 'HUB' | 'VIDEO_CREATOR';
}) {
  const [subTab, setSubTab] = useState<'HUB' | 'VIDEO_CREATOR'>(initialSubTab);

  React.useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  return (
    <div className="w-full h-full flex flex-col bg-black text-white overflow-hidden">
      {subTab === 'VIDEO_CREATOR' && (
        <div className="shrink-0 px-4 pt-2 pb-2 bg-zinc-950 flex items-center justify-between gap-4">
          <button
            type="button"
            id="btn-defiance-tab-hub"
            onClick={() => setSubTab('HUB')}
            className="bg-transparent border-0 p-0 text-xs font-black text-zinc-300 hover:text-rose-400 flex items-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Torna a DefiancePulse Video</span>
          </button>

          <span className="text-xs font-black text-rose-400 flex items-center gap-1">
            <Video className="w-3.5 h-3.5" />
            <span>Video AI</span>
          </span>
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-hidden relative">
        {subTab === 'HUB' ? (
          <DefiancePulseHub
            isOpen={subTab === 'HUB'}
            embedded={true}
            onClose={() => {}}
            currentCountryCode={currentCountryCode}
            initialSection="VIDEO"
            externalCreatorVideos={defianceCreatorVideos}
            onOpenVideoCreator={() => setSubTab('VIDEO_CREATOR')}
            onPublishCreatorPromo={(promo: any) => {
              if (promo?.mediaUrl) {
                onAddCreatorVideo({
                  id: promo.id,
                  title: promo.title,
                  mediaUrl: promo.mediaUrl,
                  creator: username || '@creator_defiance',
                });
              }
            }}
          />
        ) : (
          <VideoCreator
            isOpen={subTab === 'VIDEO_CREATOR'}
            embedded={true}
            onClose={() => setSubTab('HUB')}
            currentUserId={currentUserId}
            onExport={(res) => {
              if (res?.blobUrl) {
                onAddCreatorVideo({
                  id: 'vc_' + Date.now(),
                  title: 'Video Creator Defiance',
                  mediaUrl: res.blobUrl,
                  creator: username || '@creator_defiance',
                  category: 'Video',
                });
                toast.success('Video pubblicato in Defiance Pulse!');
                setSubTab('HUB');
              }
            }}
          />
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   PAGINA 7: MARKET ESTERNI (Layout fotografico senza cornici + testo sotto foto)
   ============================================================================ */
export function MarketEsterniPage({
  externalSearchQuery,
  onChangeSearchQuery,
  externalCountryCode,
  onChangeCountryCode,
}: {
  externalSearchQuery: string;
  onChangeSearchQuery: (q: string) => void;
  externalCountryCode: string;
  onChangeCountryCode: (code: string) => void;
}) {
  const [pendingExternalTarget, setPendingExternalTarget] = useState<{
    url: string;
    storeName: string;
  } | null>(null);
  const activeCountryKey = (externalCountryCode || 'GLOBAL').toUpperCase();
  const quickMarketplaces = getMarketplaces(activeCountryKey);

  return (
    <div className="w-full h-full overflow-y-auto bg-zinc-950 text-white p-4 sm:p-6">
      <div className="max-w-4xl mx-auto space-y-5 pb-16">
        <DisappearingAdBanner placement="market_esterni" />

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={externalSearchQuery}
            onChange={(e) => onChangeSearchQuery(e.target.value)}
            placeholder="Cerca prodotti..."
            className="flex-1 px-3.5 py-2.5 bg-zinc-900 border-0 text-xs sm:text-sm text-white placeholder-zinc-500 focus:outline-none"
          />
          <select
            value={externalCountryCode}
            onChange={(e) => onChangeCountryCode(e.target.value)}
            className="px-3.5 py-2.5 bg-zinc-900 border-0 text-xs font-bold text-white focus:outline-none sm:max-w-[200px]"
          >
            <option value="GLOBAL">Globale</option>
            {EXTERNAL_COUNTRY_OPTIONS.map((c) => (
              <option key={c.code} value={c.code}>
                {c.flag} {c.name}
              </option>
            ))}
          </select>
        </div>

        {quickMarketplaces.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {quickMarketplaces.slice(0, 6).map((mp) => {
              const searchUrl = mp.url.replace(
                '{query}',
                encodeURIComponent((externalSearchQuery || 'offerte').trim())
              );
              const photoUrl = pickPhoto(mp.id);
              return (
                <a
                  key={mp.id}
                  href={searchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    e.preventDefault();
                    setPendingExternalTarget({
                      url: searchUrl,
                      storeName: mp.name || 'Marketplace esterno',
                    });
                  }}
                  className="relative bg-zinc-900/70 hover:bg-zinc-900 border-0 overflow-hidden flex flex-col justify-end cursor-pointer transition-colors"
                >
                  <img
                    src={photoUrl}
                    alt={mp.name}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover"
                    loading="lazy"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/55 to-black/10"
                  />
                  <div className="relative z-10 p-2.5 space-y-0.5 min-h-[112px] flex flex-col justify-end">
                    <div className="flex items-center justify-between gap-1 text-xs font-black text-white">
                      <span className="truncate">
                        {mp.flag || '🌐'} {mp.name}
                      </span>
                      <ExternalLink className="w-3 h-3 text-[#00ff66] shrink-0" />
                    </div>
                    <p className="text-[10.5px] font-semibold text-zinc-300 leading-snug line-clamp-2">
                      {mp.description}
                    </p>
                  </div>
                </a>
              );
            })}
          </div>
        )}

        <ExternalListings
          country={externalCountryCode}
          query={externalSearchQuery || 'offerte'}
        />
      </div>

      {pendingExternalTarget && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="market-esterni-confirm-title"
        >
          <div className="w-full max-w-md bg-zinc-950 p-5 text-white space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="market-esterni-confirm-title" className="text-sm font-black text-white">
                  Stai uscendo da HAVE2WANT PLUS
                </h3>
                <p className="text-[11px] text-amber-300 font-semibold">
                  Store esterno: {pendingExternalTarget.storeName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingExternalTarget(null)}
                className="p-1.5 bg-transparent border-0 text-zinc-400 hover:text-white cursor-pointer"
                aria-label="Chiudi conferma"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-zinc-300 leading-relaxed">
              Stai per aprire <strong className="text-white">{pendingExternalTarget.storeName}</strong> al di fuori di{' '}
              <strong className="text-white">HAVE2WANT PLUS</strong>. L&apos;eventuale acquisto avviene fuori
              dall&apos;app, direttamente sul sito terzo e alle condizioni del sito terzo.
            </p>

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setPendingExternalTarget(null)}
                className="px-3 py-1.5 bg-zinc-900 text-zinc-200 text-xs font-bold cursor-pointer border-0"
              >
                Annulla
              </button>
              <a
                href={toSafeExternalUrl(pendingExternalTarget.url) ?? undefined}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setPendingExternalTarget(null)}
                className="px-3.5 py-1.5 bg-[#00ff66] text-black text-xs font-black inline-flex items-center gap-1.5"
              >
                <span>Apri sito esterno</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   LIVELLO +3: METEO (Stato reale weatherEffectsEnabled + onToggleWeatherEffects)
   ============================================================================ */
export function MeteoLevel({
  place,
  country,
  listings = [],
  businesses = [],
  weatherEffectsEnabled: controlledEffectsEnabled,
  onToggleWeatherEffects: controlledToggleEffects,
  onOpenCountrySelector,
  onSelectListing,
  onSelectBusiness,
  onBackToGlobe,
}: {
  place?: any;
  country?: any;
  listings?: any[];
  businesses?: any[];
  weatherEffectsEnabled?: boolean;
  onToggleWeatherEffects?: (nextEnabled: boolean) => void;
  onOpenCountrySelector?: () => void;
  onSelectListing?: (item: any) => void;
  onSelectBusiness?: (biz: any) => void;
  onBackToGlobe?: () => void;
}) {
  const [internalEffectsEnabled, setInternalEffectsEnabled] = useState(true);
  const weatherEffectsEnabled =
    typeof controlledEffectsEnabled === 'boolean'
      ? controlledEffectsEnabled
      : internalEffectsEnabled;

  const handleToggleWeatherEffects = (nextVal?: boolean) => {
    const resolved = typeof nextVal === 'boolean' ? nextVal : !weatherEffectsEnabled;
    if (typeof controlledToggleEffects === 'function') {
      controlledToggleEffects(resolved);
    } else {
      setInternalEffectsEnabled(resolved);
    }
  };

  return (
    <MeteoMapView
      place={place}
      country={country}
      listings={listings}
      businesses={businesses}
      weatherEffectsEnabled={weatherEffectsEnabled}
      onToggleWeatherEffects={handleToggleWeatherEffects}
      onOpenCountrySelector={onOpenCountrySelector}
      onSelectListing={onSelectListing}
      onSelectBusiness={onSelectBusiness}
      onBackToGlobe={onBackToGlobe}
    />
  );
}

/* ============================================================================
   OVERLAY & GESTURE NAVIGATORE ⊥
   - Menu verticale sinistro cliccabile (font monospace, pallini colorati, barra verde #22c55e lampeggiante)
   - Rimosse strip invisibili laterali w-8
   - Swipe orizzontale (48px) confinato all'ultimo 20% inferiore (clientY > window.innerHeight * 0.80)
   ============================================================================ */
export function InvertedTNavigatorOverlay({
  horizontalIndex,
  verticalLevel,
  onHorizontalChange,
  onVerticalChange,
}: {
  horizontalIndex: number;
  verticalLevel: VerticalGlobeLevel;
  onHorizontalChange: (nextIdx: number) => void;
  onVerticalChange: (nextLvl: VerticalGlobeLevel) => void;
  geoLabel?: string;
}) {
  const isHome = horizontalIndex === HOME_HORIZONTAL_INDEX;

  const vStartRef = useRef<{ x: number; y: number } | null>(null);
  const vPointerStartRef = useRef<{ x: number; y: number } | null>(null);

  const isInBottom20Percent = (clientY: number) => {
    const vh = typeof window !== 'undefined' && window.innerHeight ? window.innerHeight : 844;
    return clientY > vh * 0.80;
  };

  const handleVerticalBandTouchStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    const t = e.touches?.[0];
    if (t) vStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleVerticalBandTouchEnd = (e: React.TouchEvent) => {
    e.stopPropagation();
    const start = vStartRef.current;
    vStartRef.current = null;
    const t = e.changedTouches?.[0];
    if (!start || !t) return;
    const dy = t.clientY - start.y;
    const dx = t.clientX - start.x;
    if (isHome && Math.abs(dy) >= SWIPE_THRESHOLD_PX && Math.abs(dy) >= Math.abs(dx)) {
      onVerticalChange(wrapVerticalLevel(verticalLevel + (dy < 0 ? 1 : -1)));
    } else if (
      isInBottom20Percent(start.y) &&
      Math.abs(dx) >= SWIPE_THRESHOLD_PX &&
      Math.abs(dx) > Math.abs(dy)
    ) {
      onHorizontalChange(wrapHorizontalIndex(horizontalIndex + (dx < 0 ? 1 : -1)));
    }
  };

  const handleVerticalBandPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return;
    vPointerStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleVerticalBandPointerUp = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return;
    const start = vPointerStartRef.current;
    vPointerStartRef.current = null;
    if (!start) return;
    const dy = e.clientY - start.y;
    const dx = e.clientX - start.x;
    if (isHome && Math.abs(dy) >= SWIPE_THRESHOLD_PX && Math.abs(dy) >= Math.abs(dx)) {
      onVerticalChange(wrapVerticalLevel(verticalLevel + (dy < 0 ? 1 : -1)));
    } else if (
      isInBottom20Percent(start.y) &&
      Math.abs(dx) >= SWIPE_THRESHOLD_PX &&
      Math.abs(dx) > Math.abs(dy)
    ) {
      onHorizontalChange(wrapHorizontalIndex(horizontalIndex + (dx < 0 ? 1 : -1)));
    }
  };

  return (
    <>
      {/* Fascia superiore in HOME: swipe verticale 1 dito (UP/DOWN) */}
      {isHome && (
        <div
          id="inverted-t-band-top"
          data-swipe-zone="top-vertical"
          onTouchStart={handleVerticalBandTouchStart}
          onTouchEnd={handleVerticalBandTouchEnd}
          onPointerDown={handleVerticalBandPointerDown}
          onPointerUp={handleVerticalBandPointerUp}
          className={
            verticalLevel <= 1
              ? 'absolute top-16 left-9 right-16 h-8 z-15 pointer-events-auto touch-none'
              : 'absolute top-16 left-9 right-16 h-6 z-15 pointer-events-auto touch-none'
          }
          title="Scorri su o giù per cambiare livello 3D"
        />
      )}

      {/* Fascia inferiore su ogni pagina: swipe orizzontale per cambiare pagina
          (verticale solo in HOME, dove cambia il livello 3D) */}
      <div
        id="inverted-t-band-bottom"
        data-swipe-zone="bottom-20-swipe"
        onTouchStart={handleVerticalBandTouchStart}
        onTouchEnd={handleVerticalBandTouchEnd}
        onPointerDown={handleVerticalBandPointerDown}
        onPointerUp={handleVerticalBandPointerUp}
        className="absolute bottom-0 left-10 right-10 h-10 z-20 pointer-events-auto touch-none"
        title="Scorri orizzontalmente per cambiare pagina"
      />

    </>
  );
}
