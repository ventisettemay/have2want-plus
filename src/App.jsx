import React, { useState, useEffect, useMemo, useRef } from 'react';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import { Toaster, toast } from 'sonner';
import MapView3DContainer from '@/components/have2want/MapView3DContainer';
import StrettaDiMano from '@/components/have2want/StrettaDiMano';
import AdRewardHub from '@/components/have2want/AdRewardHub';
import { CreativeStudio } from '@/components/have2want/CreativeStudio';
import { VideoCreator } from '@/components/have2want/VideoCreator';
import ProfileWalletModal from '@/components/have2want/ProfileWalletModal';
import { HomeFeedView } from '@/components/HomeFeedView';
import { ClassicEssentialView } from '@/components/have2want/ClassicEssentialView';
import { CreateListingModal } from '@/components/CreateListingModal';
import { CertifiedMeetingPointsModal } from '@/components/CertifiedMeetingPointsModal';
import { DiscreetAIAssistant } from '@/components/DiscreetAIAssistant';
import { ConoscenzeMestieriArchive } from '@/components/SalvavatuttoArchive';
import { DriveExporter } from '@/components/DriveExporter';
import { LegalWelcomeShield } from '@/components/LegalWelcomeShield';
import { AuthorshipCertificateModal } from '@/components/AuthorshipCertificateModal';
import { PiVerificationModal } from '@/components/PiVerificationModal';
import WorldEmergencyModal from '@/components/have2want/WorldEmergencyModal';
import GlobalCarpoolModal from '@/components/have2want/GlobalCarpoolModal';
import CraftMemoryModal from '@/components/have2want/CraftMemoryModal';
import AppTutorModal from '@/components/have2want/AppTutorModal';
import InterruttoriRapidiModal from '@/components/have2want/InterruttoriRapidiModal';
import AutoTutorPill from '@/components/have2want/AutoTutorPill';
import OrbitalSatellitesHub from '@/components/have2want/OrbitalSatellitesHub';
import { SATELLITE_TO_CHANNEL, CHANNEL_TO_COLOR } from '@/lib/satelliteModularEngine';
import { DedicatedCategoryPage } from '@/components/DedicatedCategoryPage';
import { CountrySelectorModal } from '@/components/CountrySelectorModal';
import { COUNTRIES, getCountryForListing } from '@/data/countries';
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
import { REAL_CATEGORIES_MATRIX } from '@/categories';
import { fetchExternal, getMarketplaces } from '@/lib/externalMarketplaces';
import { subscribeToCloudListings, publishListingToCloud } from '@/lib/firestoreService';
import { ACTIVE_CHAT_USERS } from '@/data/chatUsers';
import LiveWeatherModal from '@/components/have2want/LiveWeatherModal';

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
  Building2,
  LayoutGrid,
  Plus,
  Sparkles,
  ShieldCheck,
  BookOpen,
  CloudUpload,
  Scale,
  X,
  Lock,
  Eye,
  EyeOff,
  Compass,
  CheckCircle2,
  MapPin,
  Handshake,
  SlidersHorizontal,
  ChevronDown,
  Award,
  Store,
  Mic,
  Search,
  Car,
  Wrench,
  Zap,
  ExternalLink,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  CloudSun,
  CloudRain,
  MessageSquare,
  Video,
  Film,
  Megaphone,
  AlertTriangle,
  Wallet,
  Users,
  Settings,
  Map,
  TreePine,
  Package,
  ShoppingBag,
  Gamepad2,
  Zap as ZapIcon
} from 'lucide-react';

const MASTER_SPEC_DOCUMENT = `# HAVE2WANT PLUS — MANIFESTO & SPECIFICHE TECNICHE COMPLETE
Denominazione Ufficiale: HAVE2WANT PLUS
Ideatore e Paternità: brandoriginalword@gmail.com
Slogan Identitario: "Molto di più di una bacheca: L'Ecosistema P2P Territoriale & Pi Network"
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
   Nessun indirizzo privato esposto (sfocatura centroide protetto ~2.5km). Punti d'incontro pubblici certificati, firma della Stretta di Mano e codice PIN a 4 cifre per la massima serenità.

---
Specifiche Moduli di Sicurezza e Privacy:
- geoPrivacy: Posizionamento su centroide comunale (~2.5km) in Modalità Discreta.
- Visibility Manager: Filtro moderazione integrato + preferenze di vicinanza (Near You / Community / Everywhere).
- Stretta di Mano: Accordo sicuro e riservato con protocollo crittografico, PIN e conferma dal vivo.`;

function Have2WantPlusMain() {
  const { user, updateUser } = useAuth();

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

  const listingsCountsByCategory = useMemo(() => {
    const counts = {};
    listings.forEach((item) => {
      const cat = item.category || item.category_key;
      if (cat) counts[cat] = (counts[cat] || 0) + 1;
    });
    return counts;
  }, [listings]);

  const [selectedHandshakeListing, setSelectedHandshakeListing] = useState(null);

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
  const [showPiVerification, setShowPiVerification] = useState(false);

  const PAGE_ORDER = [
    { id: 'chat', label: 'Chat & Videochat', icon: MessageSquare, color: '#22c55e', channel: 'CHAT', branch: 'left' },
    { id: 'defiance', label: 'Defiance Pulse · Video & Creator', icon: Film, color: '#ec4899', channel: 'DEFIANCE_PULSE', branch: 'left' },
    { id: 'pubblicita', label: 'Pubblicità & Creazioni', icon: Megaphone, color: '#ffd700', channel: 'CREATOR_ADS', branch: 'left' },
    { id: 'soccorso', label: 'Soccorso', icon: AlertTriangle, color: '#ef4444', channel: 'EMERGENCY', branch: 'left' },
    { id: 'profilo', label: 'Profilo & Wallet', icon: Wallet, color: '#10b981', channel: 'PROFILE', branch: 'left' },
    { id: 'home', label: 'HOME', icon: Globe, color: '#00ff66', channel: null, branch: 'center' },
    { id: 'km0', label: 'Km 0', icon: TreePine, color: '#10b981', channel: 'KMZERO', branch: 'right' },
    { id: 'specialita', label: 'Specialità & Prodotti del Mondo', icon: Package, color: '#f59e0b', channel: 'SPECIALITA', branch: 'right' },
    { id: 'marketplace', label: 'Marketplace Interno', icon: ShoppingBag, color: '#a855f7', channel: 'SUPERMARKET', branch: 'right' },
    { id: 'market_esterni', label: 'Market Esterni', icon: ExternalLink, color: '#f97316', channel: 'EXTERNAL', branch: 'right' },
    { id: 'actionflow', label: 'ActionFlow Hub · Giochi & Guadagno', icon: Gamepad2, color: '#8b5cf6', channel: 'ACTIONFLOW', branch: 'right' },
  ];

  const HOME_INDEX = 5;
  const [currentPageIndex, setCurrentPageIndex] = useState(HOME_INDEX);
  const [verticalLevel, setVerticalLevel] = useState(0); // 0=Home, 1=Meteo, 2=Mappa
  const scrollContainerRef = useRef(null);

  const navigateToPage = (index) => {
    if (index >= 0 && index < PAGE_ORDER.length) {
      setCurrentPageIndex(index);
      setVerticalLevel(0);
      const page = PAGE_ORDER[index];
      if (page.channel) {
        setActiveSatelliteChannel(page.channel);
      }
      if (scrollContainerRef.current) {
        const pageWidth = window.innerWidth;
        scrollContainerRef.current.scrollLeft = index * pageWidth;
      }
    }
  };

  const goVerticalUp = () => {
    setVerticalLevel((prev) => Math.min(prev + 1, 2));
  };

  const goVerticalDown = () => {
    setVerticalLevel((prev) => Math.max(prev - 1, 0));
  };

  // Sincronizza canale satellite con il livello verticale
  useEffect(() => {
    if (verticalLevel === 1) setActiveSatelliteChannel('WEATHER');
    else if (verticalLevel === 2) setActiveSatelliteChannel('MAP');
    else setActiveSatelliteChannel(null);
  }, [verticalLevel]);

  // Mount ottimizzato: corrente + adiacenti + Home (Globo) sempre montati
  const shouldMountPage = (index) =>
    index === currentPageIndex ||
    index === currentPageIndex - 1 ||
    index === currentPageIndex + 1 ||
    index === HOME_INDEX;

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

  // Apertura obbligatoria al CENTRO sulla HOME (Globo 3D, indice 6)
  // Posiziona scrollLeft immediatamente sulla pagina centrale.
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollLeft = HOME_INDEX * window.innerWidth;
    }
  }, []);

  const pioneerUser = {
    name: user?.name || "Utente Have2Want",
    username: user?.username || "@utente_locale",
    avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
    piBalance: typeof user?.credit_balance === 'number' ? user.credit_balance : 12.5,
    reputation: typeof user?.trust_rating === 'number' ? user.trust_rating : 4.9,
    city: user?.city || "Territorio Globale",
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

  const [selectedCountry, setSelectedCountry] = useState(null);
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
    toast.info('🤝 Inizializzazione Consegna a Mano Protetta', {
      description: `Accordo sicuro di persona con ${listing?.author?.name || 'l\'offerente'}.`,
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
    showCountrySelector ||
    showInterruttoriModal ||
    showTutorModal ||
    showCraftMemoryModal ||
    selectedHandshakeListing
  );

  const PageNavigationArrow = ({ currentIndex, targetIndex, direction, onNavigate }) => {
    if (targetIndex < 0 || targetIndex >= PAGE_ORDER.length) return null;
    const currentPage = PAGE_ORDER[currentIndex];
    const targetPage = PAGE_ORDER[targetIndex];
    const color = CHANNEL_TO_COLOR[targetPage.channel] || targetPage.color || '#00ff66';
    
    return (
      <button
        onClick={() => onNavigate(targetIndex)}
        className={`fixed bottom-4 ${direction === 'left' ? 'left-4' : 'right-4'} z-40 
          px-6 py-4 rounded-2xl font-black text-base cursor-pointer transition-all active:scale-95
          flex items-center gap-3 shadow-xl shadow-black/50
          bg-gradient-to-${direction === 'left' ? 'l' : 'r'} 
          from-[${color}]20 to-[${color}]40
          border-2 border-[${color}]
          text-[${color}]
        `}
        title={`Vai a: ${targetPage.label}`}
      >
        {direction === 'left' ? (
          <>
            <ArrowLeft className="w-6 h-6 stroke-[3]" />
            <span className="hidden sm:inline">{targetPage.label}</span>
          </>
        ) : (
          <>
            <span className="hidden sm:inline">{targetPage.label}</span>
            <ArrowRight className="w-6 h-6 stroke-[3]" />
          </>
        )}
      </button>
    );
  };

  const MeteoPage = () => (
    <div className="w-screen min-w-[100vw] snap-start flex flex-col bg-black">
      <div className="relative shrink-0 px-4 py-6 sm:px-6 sm:py-8 border-b border-zinc-900 bg-gradient-to-b from-sky-950/50 to-transparent">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 rounded-2xl bg-sky-500/20 border border-sky-400/40 text-sky-300">
              <CloudSun className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-white">Meteo Live</h1>
              <p className="text-sm text-sky-400/80">Previsioni Open-Meteo, radar 3D, allerte mondiali</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-sky-950/50 border border-sky-500/30 text-sky-300">🌤️ Previsioni 14 giorni</span>
            <span className="px-2.5 py-1 rounded-full bg-sky-950/50 border border-sky-500/30 text-sky-300">🌧️ Radar precipitazioni</span>
            <span className="px-2.5 py-1 rounded-full bg-sky-950/50 border border-sky-500/30 text-sky-300">🌊 Meteo marino</span>
            <span className="px-2.5 py-1 rounded-full bg-sky-950/50 border border-sky-500/30 text-sky-300">⚠️ Allerte</span>
          </div>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-5xl mx-auto space-y-4">
          <div className="p-4 rounded-2xl bg-zinc-950/50 border border-zinc-800">
            <h3 className="text-lg font-black text-white mb-3">🌍 Seleziona un territorio per il meteo locale</h3>
            <p className="text-zinc-400">Tocca un paese sul globo o usa il selettore nazione per vedere le condizioni meteo in tempo reale, radar precipitazioni, vento, mare e allerte per quella zona.</p>
          </div>
          <LiveWeatherModal
            inline
            place={selectedCountry ? { name: selectedCountry.name, countryName: selectedCountry.name, lat: selectedCountry.lat, lng: selectedCountry.lng, timezone: selectedCountry.timezone || 'UTC' } : null}
            country={selectedCountry || null}
            weatherEffectsEnabled={true}
          />
        </div>
      </div>
      <div className="flex justify-between px-4 py-2">
        <button
          onClick={goVerticalUp}
          className="px-4 py-2 rounded-xl bg-[#38bdf8]20 border border-[#38bdf8] text-[#38bdf8] text-xs font-black cursor-pointer hover:bg-[#38bdf8]40 transition-colors"
          title="Su: Mappa 3D"
        >
          <ArrowUp className="w-4 h-4 stroke-[3]" />
          <span className="ml-1">Mappa</span>
        </button>
        <button
          onClick={goVerticalDown}
          className="px-4 py-2 rounded-xl bg-[#38bdf8]20 border border-[#38bdf8] text-[#38bdf8] text-xs font-black cursor-pointer hover:bg-[#38bdf8]40 transition-colors"
          title="Giù: Home"
        >
          <ArrowDown className="w-4 h-4 stroke-[3]" />
          <span className="ml-1">Home</span>
        </button>
      </div>
    </div>
  );

  const ChatPage = () => (
    <div className="w-screen min-w-[100vw] snap-start flex flex-col bg-black">
      <div className="relative shrink-0 px-4 py-6 sm:px-6 sm:py-8 border-b border-zinc-900 bg-gradient-to-b from-emerald-950/50 to-transparent">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300">
              <MessageSquare className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-white">Chat & Videochat</h1>
              <p className="text-sm text-emerald-400/80">Messaggistica privata, note vocali, videochiamate P2P</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-emerald-950/50 border border-emerald-500/30 text-emerald-300">💬 Chat privata</span>
            <span className="px-2.5 py-1 rounded-full bg-emerald-950/50 border border-emerald-500/30 text-emerald-300">🎙️ Note vocali</span>
            <span className="px-2.5 py-1 rounded-full bg-emerald-950/50 border border-emerald-500/30 text-emerald-300">📹 Videochiamata</span>
            <span className="px-2.5 py-1 rounded-full bg-emerald-950/50 border border-emerald-500/30 text-emerald-300">👥 Gruppi quartiere</span>
          </div>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-5xl mx-auto space-y-4">
          <div className="p-4 rounded-2xl bg-zinc-950/50 border border-zinc-800">
            <h3 className="text-lg font-black text-white mb-3">💬 Utenti Online</h3>
            <p className="text-zinc-400">Seleziona un utente dalla lista per avviare una chat privata, inviare note vocali o iniziare una videochiamata P2P.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ACTIVE_CHAT_USERS.map((user) => (
              <button
                key={user.id}
                onClick={() => { toast.info(`💬 Apertura chat con ${user.displayName}`); }}
                className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 hover:border-emerald-500/50 transition-colors flex items-center gap-3 text-left"
              >
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-2xl">
                  {user.gender === 'woman' ? '👩' : '👨'}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-white truncate">{user.displayName}</div>
                  <div className="text-xs text-emerald-400">{user.city}</div>
                  <div className="text-[10px] text-zinc-500 mt-1">{user.status}</div>
                </div>
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  const DefiancePage = () => (
    <div className="w-screen min-w-[100vw] snap-start flex flex-col bg-black">
      <div className="relative shrink-0 px-4 py-6 sm:px-6 sm:py-8 border-b border-zinc-900 bg-gradient-to-b from-rose-950/50 to-transparent">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 rounded-2xl bg-rose-500/20 border border-rose-400/40 text-rose-300">
              <Film className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-white">Defiance Pulse</h1>
              <p className="text-sm text-rose-400/80">Video, musica e creazione video AI</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-rose-950/50 border border-rose-500/30 text-rose-300">🎬 Video Creator</span>
            <span className="px-2.5 py-1 rounded-full bg-rose-950/50 border border-rose-500/30 text-rose-300">🎵 Music AI</span>
            <span className="px-2.5 py-1 rounded-full bg-rose-950/50 border border-rose-500/30 text-rose-300">⚡ Creator Hub</span>
          </div>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-5xl mx-auto space-y-4">
          <div className="p-4 rounded-2xl bg-zinc-950/50 border border-zinc-800">
            <h3 className="text-lg font-black text-white mb-3">⚡ Defiance Pulse Hub</h3>
            <p className="text-zinc-400">Spazio creativo senza pubblicità commerciale per video, musica e contenuti AI. Apri il Creator Studio per iniziare.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <button onClick={() => { setShowCreativeStudio(true); setShowVideoCreator(true); }} className="p-4 rounded-2xl bg-rose-950/50 border border-rose-500/30 hover:border-rose-400/50 flex items-center gap-3 text-left">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-center text-2xl">🎬</div>
              <div><div className="font-bold text-white">Video Creator</div><div className="text-xs text-rose-400">Crea video con AI</div></div>
            </button>
            <button onClick={() => { }} className="p-4 rounded-2xl bg-rose-950/50 border border-rose-500/30 hover:border-rose-400/50 flex items-center gap-3 text-left">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-center text-2xl">🎵</div>
              <div><div className="font-bold text-white">Music AI</div><div className="text-xs text-rose-400">Genera musica</div></div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const PubblicitaPage = () => (
    <div className="w-screen min-w-[100vw] snap-start flex flex-col bg-black">
      <div className="relative shrink-0 px-4 py-6 sm:px-6 sm:py-8 border-b border-zinc-900 bg-gradient-to-b from-amber-950/50 to-transparent">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-300">
              <Megaphone className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-white">Pubblicità & Creazioni</h1>
              <p className="text-sm text-amber-400/80">Vetrine sponsorizzate, H2W Ads, Pi Ads, AI Creator</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-amber-950/50 border border-amber-500/30 text-amber-300">🏪 H2W Ads</span>
            <span className="px-2.5 py-1 rounded-full bg-amber-950/50 border border-amber-500/30 text-amber-300">📡 Pi Ads</span>
            <span className="px-2.5 py-1 rounded-full bg-amber-950/50 border border-amber-500/30 text-amber-300">🎨 Creative Studio</span>
            <span className="px-2.5 py-1 rounded-full bg-amber-950/50 border border-amber-500/30 text-amber-300">🎁 1+1 Ad Sblocco</span>
          </div>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-5xl mx-auto space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <button onClick={() => { setShowCreativeStudio(true); }} className="p-4 rounded-2xl bg-amber-950/50 border border-amber-500/30 hover:border-amber-400/50 flex items-center gap-3 text-left">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-2xl">🎨</div>
              <div><div className="font-bold text-white">Creative Studio</div><div className="text-xs text-amber-400">Banner, volantini, spot AI</div></div>
            </button>
            <button onClick={() => { setShowPiAds(true); }} className="p-4 rounded-2xl bg-amber-950/50 border border-amber-500/30 hover:border-amber-400/50 flex items-center gap-3 text-left">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-2xl">📡</div>
              <div><div className="font-bold text-white">Pi Ads</div><div className="text-xs text-amber-400">Canale autonomo Pi Network</div></div>
            </button>
            <button onClick={() => { setActiveSatelliteChannel('PUBLISH_STORE'); }} className="p-4 rounded-2xl bg-amber-950/50 border border-amber-500/30 hover:border-amber-400/50 flex items-center gap-3 text-left">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-2xl">🏪</div>
              <div><div className="font-bold text-white">Vetrine & Negozi</div><div className="text-xs text-amber-400">MerchantDetail, attività paganti</div></div>
            </button>
            <button onClick={() => { }} className="p-4 rounded-2xl bg-amber-950/50 border border-amber-500/30 hover:border-amber-400/50 flex items-center gap-3 text-left">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-2xl">🎁</div>
              <div><div className="font-bold text-white">1+1 Ad Sblocco</div><div className="text-xs text-amber-400">Guarda ad → sblocca creazione</div></div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const SoccorsoPage = () => (
    <div className="w-screen min-w-[100vw] snap-start flex flex-col bg-black">
      <div className="relative shrink-0 px-4 py-6 sm:px-6 sm:py-8 border-b border-zinc-900 bg-gradient-to-b from-red-950/50 to-transparent">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 rounded-2xl bg-red-500/20 border border-red-400/40 text-red-300">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-white">Soccorso</h1>
              <p className="text-sm text-red-400/80">Emergenze mondiali, mutuo aiuto, presidi civici</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-red-950/50 border border-red-500/30 text-red-300">🆘 Numeri emergenza</span>
            <span className="px-2.5 py-1 rounded-full bg-red-950/50 border border-red-500/30 text-red-300">🤝 Mutuo aiuto</span>
            <span className="px-2.5 py-1 rounded-full bg-red-950/50 border border-red-500/30 text-red-300">🏛️ Presidi civici</span>
            <span className="px-2.5 py-1 rounded-full bg-red-950/50 border border-red-500/30 text-red-300">🌍 Per paese</span>
          </div>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-5xl mx-auto space-y-4">
          <div className="p-4 rounded-2xl bg-zinc-950/50 border border-zinc-800">
            <h3 className="text-lg font-black text-white mb-3">🆘 Numeri di Emergenza per Paese</h3>
            <p className="text-zinc-400">Seleziona una nazione per vedere i numeri di emergenza locali (polizia, ambulanza, vigili del fuoco, protezione civile).</p>
          </div>
          <button onClick={() => { setShowEmergencyModal(true); }} className="w-full p-4 rounded-2xl bg-red-950/50 border border-red-500/30 hover:border-red-400/50 flex items-center gap-3 text-left">
            <div className="w-12 h-12 rounded-2xl bg-red-500/20 border border-red-400/40 flex items-center justify-center text-2xl">🆘</div>
            <div><div className="font-bold text-white">Apri WorldEmergencyModal</div><div className="text-xs text-red-400">Numeri utili globali per paese</div></div>
          </button>
        </div>
      </div>
    </div>
  );

  const ProfiloPage = () => (
    <div className="w-screen min-w-[100vw] snap-start flex flex-col bg-black">
      <div className="relative shrink-0 px-4 py-6 sm:px-6 sm:py-8 border-b border-zinc-900 bg-gradient-to-b from-emerald-950/50 to-transparent">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300">
              <Wallet className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-white">Profilo & Wallet</h1>
              <p className="text-sm text-emerald-400/80">Pi Studio Hub, Impostazioni, Modalità Discreta</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-emerald-950/50 border border-emerald-500/30 text-emerald-300">👤 Profilo Pioneer</span>
            <span className="px-2.5 py-1 rounded-full bg-emerald-950/50 border border-emerald-500/30 text-emerald-300">💰 Wallet Pi</span>
            <span className="px-2.5 py-1 rounded-full bg-emerald-950/50 border border-emerald-500/30 text-emerald-300">⚙️ Impostazioni</span>
            <span className="px-2.5 py-1 rounded-full bg-emerald-950/50 border border-emerald-500/30 text-emerald-300">🔒 Modalità Discreta</span>
          </div>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-5xl mx-auto space-y-4">
          <div className="p-4 rounded-2xl bg-zinc-950/50 border border-zinc-800 flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-3xl">👤</div>
            <div>
              <div className="font-bold text-white text-lg">{pioneerUser.name}</div>
              <div className="text-emerald-400">{pioneerUser.username}</div>
              <div className="text-xs text-zinc-400 mt-1">📍 {pioneerUser.city} | ⭐ {pioneerUser.reputation} | π {pioneerUser.piBalance}</div>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <button onClick={() => { setShowProfileWalletModal(true); }} className="p-4 rounded-2xl bg-emerald-950/50 border border-emerald-500/30 hover:border-emerald-400/50 flex items-center gap-3 text-left">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-2xl">💰</div>
              <div><div className="font-bold text-white">Wallet & Profilo</div><div className="text-xs text-emerald-400">Saldo Pi, reputazione, KYC</div></div>
            </button>
            <button onClick={() => { setOpenPiHubCount(c => c + 1); }} className="p-4 rounded-2xl bg-emerald-950/50 border border-emerald-500/30 hover:border-emerald-400/50 flex items-center gap-3 text-left">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-2xl">π</div>
              <div><div className="font-bold text-white">Pi Studio Hub</div><div className="text-xs text-emerald-400">SDK, Developer Portal, App</div></div>
            </button>
            <button onClick={() => { setShowInterruttoriModal(true); }} className="p-4 rounded-2xl bg-emerald-950/50 border border-emerald-500/30 hover:border-emerald-400/50 flex items-center gap-3 text-left">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-2xl">⚙️</div>
              <div><div className="font-bold text-white">Impostazioni</div><div className="text-xs text-emerald-400">Privacy, notifiche, tutor</div></div>
            </button>
            <button onClick={() => { handleToggleDiscreetMode(); }} className="p-4 rounded-2xl bg-emerald-950/50 border border-emerald-500/30 hover:border-emerald-400/50 flex items-center gap-3 text-left">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-2xl">🔒</div>
              <div><div className="font-bold text-white">Modalità Discreta</div><div className="text-xs text-emerald-400">{isDiscreetMode ? 'Attiva (centroide ~2.5km)' : 'Disattiva'}</div></div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const HomePage = () => (
    <div className="w-screen min-w-[100vw] snap-start flex flex-col bg-black">
      <div className="relative shrink-0 px-4 py-3 sm:px-6 sm:py-4 border-b border-zinc-900 bg-black/80 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-zinc-900 border border-zinc-800">
              <Globe className="w-5 h-5 text-[#00ff66]" />
            </div>
            <div>
              <h1 className="text-xl font-black text-white">HAVE2WANT <span className="text-[#00ff66]">PLUS</span></h1>
              <p className="text-xs text-zinc-400">Mappa Solidale: Cosa Hai → Cosa Cerchi</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setShowCreateModal(true)} className="px-3 py-1.5 rounded-xl text-xs font-black bg-[#00ff66] hover:bg-[#00e65c] text-black flex items-center gap-1.5">
              <Plus className="w-4 h-4 stroke-[3]" /> Pubblica
            </button>
          </div>
        </div>
      </div>
      <div className="flex-1 w-full h-full relative">
        <MapView3DContainer
          listings={listings}
          currentProfile={user}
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
          onSelectListing={(item) => {}}
          onOpenAdHub={handleOpenAdHub}
          onOpenTutor={() => setShowTutorModal(true)}
          activeSatelliteChannel={activeSatelliteChannel}
          onActiveSatelliteChannelChange={setActiveSatelliteChannel}
        />
      </div>
      {verticalLevel === 0 && (
        <button
          onClick={goVerticalUp}
          className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-6 py-4 rounded-2xl font-black text-base cursor-pointer transition-all active:scale-95 shadow-xl shadow-black/50 bg-gradient-to-t from-[#38bdf8]20 to-[#38bdf8]40 border-2 border-[#38bdf8] text-[#38bdf8] flex items-center gap-3"
          title="Su: Meteo"
        >
          <ArrowUp className="w-6 h-6 stroke-[3]" />
          <span className="hidden sm:inline">Meteo</span>
        </button>
      )}
    </div>
  );

  const MappaPage = () => (
    <div className="w-screen min-w-[100vw] snap-start flex flex-col bg-black">
      <div className="relative shrink-0 px-4 py-6 sm:px-6 sm:py-8 border-b border-zinc-900 bg-gradient-to-b from-cyan-950/50 to-transparent">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 rounded-2xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-300">
              <Map className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-white">Mappa 3D</h1>
              <p className="text-sm text-cyan-400/80">GPS, Strade/Edifici Reali, OSRM, Meteo Integrato, Webcam</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-cyan-950/50 border border-cyan-500/30 text-cyan-300">🛰️ Navigazione reale</span>
            <span className="px-2.5 py-1 rounded-full bg-cyan-950/50 border border-cyan-500/30 text-cyan-300">🗺️ Strade/Edifici</span>
            <span className="px-2.5 py-1 rounded-full bg-cyan-950/50 border border-cyan-500/30 text-cyan-300">🌤️ Meteo percorso</span>
            <span className="px-2.5 py-1 rounded-full bg-cyan-950/50 border border-cyan-500/30 text-cyan-300">📷 Webcam</span>
          </div>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-5xl mx-auto space-y-4">
          <div className="p-4 rounded-2xl bg-zinc-950/50 border border-zinc-800">
            <h3 className="text-lg font-black text-white mb-3">🗺️ Mappa 3D Completa</h3>
            <p className="text-zinc-400">Navigazione GPS reale con strade, edifici 3D, routing OSRM, meteo lungo il percorso, webcam live e radar prossimità.</p>
          </div>
          <div className="w-full h-[400px] rounded-2xl bg-zinc-950 border border-zinc-800 flex items-center justify-center">
            <div className="text-center text-zinc-500">
              <Map className="w-16 h-16 mx-auto mb-3 text-zinc-600" />
              <p>Integrazione MapView3DContainer qui</p>
            </div>
          </div>
        </div>
      </div>
      <button
        onClick={goVerticalDown}
        className="fixed bottom-4 right-4 z-50 px-4 py-2 rounded-xl bg-[#06b6d4]20 border border-[#06b6d4] text-[#06b6d4] text-xs font-black cursor-pointer hover:bg-[#06b6d4]40 transition-colors"
        title="Giù: Meteo"
      >
        <ArrowDown className="w-4 h-4 stroke-[3]" />
        <span className="ml-1">Meteo</span>
      </button>
    </div>
  );

  const Km0Page = () => (
    <div className="w-screen min-w-[100vw] snap-start flex flex-col bg-black">
      <div className="relative shrink-0 px-4 py-6 sm:px-6 sm:py-8 border-b border-zinc-900 bg-gradient-to-b from-emerald-950/50 to-transparent">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300">
              <TreePine className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-white">Km 0</h1>
              <p className="text-sm text-emerald-400/80">Agricoltura, macelleria, ittico e produttori locali a filiera corta</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-emerald-950/50 border border-emerald-500/30 text-emerald-300">🌾 Agricoltura</span>
            <span className="px-2.5 py-1 rounded-full bg-emerald-950/50 border border-emerald-500/30 text-emerald-300">🥩 Macelleria</span>
            <span className="px-2.5 py-1 rounded-full bg-emerald-950/50 border border-emerald-500/30 text-emerald-300">🐟 Ittico</span>
            <span className="px-2.5 py-1 rounded-full bg-emerald-950/50 border border-emerald-500/30 text-emerald-300">🚜 Filiera corta ≤100km</span>
          </div>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-5xl mx-auto space-y-4">
          <div className="p-4 rounded-2xl bg-zinc-950/50 border border-zinc-800">
            <h3 className="text-lg font-black text-white mb-3">🌾 Produttori Locali a Km Zero</h3>
            <p className="text-zinc-400">Scopri agricoltori, allevatori e pescatori nella tua zona. Acquista direttamente senza intermediari.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { icon: '🌾', label: 'Agricoltura', desc: 'Frutta, verdura, cereali bio' },
              { icon: '🥩', label: 'Macelleria', desc: 'Carni locali, salumi artigianali' },
              { icon: '🐟', label: 'Ittico', desc: 'Pesce fresco, allevamento sostenibile' },
              { icon: '🥛', label: 'Latticini', desc: 'Formaggi, yogurt, latte crudo' },
              { icon: '🍯', label: 'Miele & Confetture', desc: 'Produzione apistica locale' },
              { icon: '🍷', label: 'Vino & Birra', desc: 'Cantine e microbirrifici km 0' },
            ].map((cat, i) => (
              <button key={i} className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 hover:border-emerald-500/50 flex flex-col items-center text-center">
                <div className="text-3xl mb-2">{cat.icon}</div>
                <div className="font-bold text-white">{cat.label}</div>
                <div className="text-xs text-emerald-400">{cat.desc}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  const SpecialitaPage = () => (
    <div className="w-screen min-w-[100vw] snap-start flex flex-col bg-black">
      <div className="relative shrink-0 px-4 py-6 sm:px-6 sm:py-8 border-b border-zinc-900 bg-gradient-to-b from-amber-950/50 to-transparent">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-300">
              <Package className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-white">Specialità & Prodotti del Mondo</h1>
              <p className="text-sm text-amber-400/80">Agricoltura, macelleria, ittico ed eccellenze tipiche globali</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-amber-950/50 border border-amber-500/30 text-amber-300">🌍 Eccellenze globali</span>
            <span className="px-2.5 py-1 rounded-full bg-amber-950/50 border border-amber-500/30 text-amber-300">🥩 Carni pregiate</span>
            <span className="px-2.5 py-1 rounded-full bg-amber-950/50 border border-amber-500/30 text-amber-300">🐟 Pesce esotico</span>
            <span className="px-2.5 py-1 rounded-full bg-amber-950/50 border border-amber-500/30 text-amber-300">🧀 Formaggi DOP</span>
          </div>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-5xl mx-auto space-y-4">
          <div className="p-4 rounded-2xl bg-zinc-950/50 border border-zinc-800">
            <h3 className="text-lg font-black text-white mb-3">🌍 Specialità Tipiche dal Mondo</h3>
            <p className="text-zinc-400">Sezione dedicata esclusivamente ad agricoltura, macelleria, ittico ed eccellenze tipiche globali (non mischiata con merce comune).</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { flag: '🇮🇹', region: 'Italia', items: 'Parmigiano, Prosciutto San Daniele, Tartufo, Vino Barolo' },
              { flag: '🇫🇷', region: 'Francia', items: 'Foie Gras, Camembert, Champagne, Ostriche' },
              { flag: '🇯🇵', region: 'Giappone', items: 'Wagyu Kobe, Tonno Bluefin, Matcha, Sake' },
              { flag: '🇪🇸', region: 'Spagna', items: 'Jamón Ibérico, Manchego, Vino Rioja, Zafferano' },
              { flag: '🇦🇷', region: 'Argentina', items: 'Asado, Malbec, Dulce de Leche, Empanadas' },
              { flag: '🇦🇺', region: 'Australia', items: 'Wagyu, Agnello, Vino Shiraz, Barramundi' },
            ].map((cat, i) => (
              <button key={i} className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 hover:border-amber-500/50 text-left">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-2xl">{cat.flag}</span>
                  <div className="font-bold text-white">{cat.region}</div>
                </div>
                <div className="text-xs text-amber-400">{cat.items}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  const MarketplacePage = () => (
    <div className="w-screen min-w-[100vw] snap-start flex flex-col bg-black">
      <div className="relative shrink-0 px-4 py-6 sm:px-6 sm:py-8 border-b border-zinc-900 bg-gradient-to-b from-purple-950/50 to-transparent">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 rounded-2xl bg-purple-500/20 border border-purple-400/40 text-purple-300">
              <ShoppingBag className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-white">Marketplace Interno</h1>
              <p className="text-sm text-purple-400/80">Merce comune, baratto, lavoro, punti sicuri, filtro prossimità</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-purple-950/50 border border-purple-500/30 text-purple-300">📦 Compravendita</span>
            <span className="px-2.5 py-1 rounded-full bg-purple-950/50 border border-purple-500/30 text-purple-300">🔄 Baratto</span>
            <span className="px-2.5 py-1 rounded-full bg-purple-950/50 border border-purple-500/30 text-purple-300">💼 Lavoro</span>
            <span className="px-2.5 py-1 rounded-full bg-purple-950/50 border border-purple-500/30 text-purple-300">🛡️ Punti sicuri</span>
          </div>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-5xl mx-auto space-y-4">
          <div className="flex flex-wrap gap-2">
            {['NEAR_YOU', 'COMMUNITY', 'EVERYWHERE'].map((pref) => (
              <button
                key={pref}
                onClick={() => setProximityPreference(pref)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  proximityPreference === pref
                    ? 'bg-[#00ff66] text-black font-black'
                    : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-300'
                }`}
              >
                <span>{pref === 'NEAR_YOU' ? '📍 ≤25km' : pref === 'COMMUNITY' ? '🏘️ ≤80km' : '🌍 Mondo'}</span>
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button onClick={() => { setSelectedCategory('ALL'); setViewMode('BACHECA'); }} className="px-4 py-2 rounded-xl text-xs font-black bg-[#00ff66] hover:bg-[#00e65c] text-black flex items-center gap-2">
              <Plus className="w-4 h-4 stroke-[3]" /> Pubblica
            </button>
            <button onClick={() => { setViewMode('BACHECA'); }} className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-900 hover:bg-zinc-800 text-white flex items-center gap-2 border border-zinc-700">
              <LayoutGrid className="w-4 h-4" /> Vedi tutti
            </button>
          </div>
          <div className="p-4 rounded-2xl bg-zinc-950/50 border border-zinc-800">
            <h3 className="text-lg font-black text-white mb-3">🛒 Marketplace P2P</h3>
            <p className="text-zinc-400">Annunci utenti: compravendita, baratto, richieste lavoro, punti d'incontro sicuri. Filtra per prossimità (≤25km / ≤80km / Mondo).</p>
          </div>
        </div>
      </div>
    </div>
  );

  const MarketEsterniPage = () => (
    <div className="w-screen min-w-[100vw] snap-start flex flex-col bg-black">
      <div className="relative shrink-0 px-4 py-6 sm:px-6 sm:py-8 border-b border-zinc-900 bg-gradient-to-b from-orange-950/50 to-transparent">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 rounded-2xl bg-orange-500/20 border border-orange-400/40 text-orange-300">
              <ExternalLink className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-white">Market Esterni</h1>
              <p className="text-sm text-orange-400/80">Amazon, eBay, AliExpress, commissioni crypto</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-orange-950/50 border border-orange-500/30 text-orange-300">📦 Amazon</span>
            <span className="px-2.5 py-1 rounded-full bg-orange-950/50 border border-orange-500/30 text-orange-300">🛍️ eBay</span>
            <span className="px-2.5 py-1 rounded-full bg-orange-950/50 border border-orange-500/30 text-orange-300">🛒 AliExpress</span>
            <span className="px-2.5 py-1 rounded-full bg-orange-950/50 border border-orange-500/30 text-orange-300">₿ Crypto</span>
          </div>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-5xl mx-auto space-y-4">
          <div className="p-4 rounded-2xl bg-zinc-950/50 border border-zinc-800">
            <h3 className="text-lg font-black text-white mb-3">🌐 Marketplace Esterni Globali</h3>
            <p className="text-zinc-400">Ricerca prodotti sui principali marketplace mondiali. Commissione crypto opzionale per transazioni decentralizzate.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { name: 'Amazon', flag: '📦', color: 'bg-orange-500' },
              { name: 'eBay', flag: '🛍️', color: 'bg-blue-500' },
              { name: 'AliExpress', flag: '🛒', color: 'bg-red-500' },
              { name: 'Crypto', flag: '₿', color: 'bg-amber-500' },
            ].map((m, i) => (
              <button key={i} className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 hover:border-orange-500/50 flex flex-col items-center text-center">
                <div className={`w-12 h-12 rounded-xl ${m.color} flex items-center justify-center text-xl mb-2`}>{m.flag}</div>
                <div className="font-bold text-white">{m.name}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  const ActionFlowPage = () => (
    <div className="w-screen min-w-[100vw] snap-start flex flex-col bg-black">
      <div className="relative shrink-0 px-4 py-6 sm:px-6 sm:py-8 border-b border-zinc-900 bg-gradient-to-b from-violet-950/50 to-transparent">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 rounded-2xl bg-violet-500/20 border border-violet-400/40 text-violet-300">
              <Gamepad2 className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-white">ActionFlow Hub</h1>
              <p className="text-sm text-violet-400/80">Giochi, guadagno, portal app esterne (fino a 3)</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-violet-950/50 border border-violet-500/30 text-violet-300">🎮 Giochi P2E</span>
            <span className="px-2.5 py-1 rounded-full bg-violet-950/50 border border-violet-500/30 text-violet-300">💰 Guadagno</span>
            <span className="px-2.5 py-1 rounded-full bg-violet-950/50 border border-violet-500/30 text-violet-300">🔗 Portal App</span>
            <span className="px-2.5 py-1 rounded-full bg-violet-950/50 border border-violet-500/30 text-violet-300">⚡ ActionFlow</span>
          </div>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-5xl mx-auto space-y-4">
          <div className="p-4 rounded-2xl bg-zinc-950/50 border border-zinc-800">
            <h3 className="text-lg font-black text-white mb-3">🎮 ActionFlow Hub</h3>
            <p className="text-zinc-400">Portal per collegare fino a 3 app esterne. Giochi Play-to-Earn, micro-task, guadagno decentralizzato.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { label: 'Giochi P2E', desc: 'Guadagna giocando', icon: '🎮' },
              { label: 'Micro-task', desc: 'Task veloci per π', icon: '⚡' },
              { label: 'App Esterne', desc: 'Fino a 3 collegate', icon: '🔗' },
              { label: 'Staking', desc: 'Guadagno passivo', icon: '💰' },
              { label: 'NFT Gaming', desc: 'Asset digitali', icon: '🖼️' },
              { label: 'Tornei', desc: 'Competi e vinci', icon: '🏆' },
            ].map((cat, i) => (
              <button key={i} className="p-4 rounded-2xl bg-violet-950/50 border border-violet-500/30 hover:border-violet-400/50 flex items-center gap-3 text-left">
                <div className="w-12 h-12 rounded-2xl bg-violet-500/20 border border-violet-400/40 flex items-center justify-center text-2xl">{cat.icon}</div>
                <div><div className="font-bold text-white">{cat.label}</div><div className="text-xs text-violet-400">{cat.desc}</div></div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  const renderPage = (index) => {
    switch (index) {
      case 0: return <ChatPage />;
      case 1: return <DefiancePage />;
      case 2: return <PubblicitaPage />;
      case 3: return <SoccorsoPage />;
      case 4: return <ProfiloPage />;
      case 5: return <HomePage />;
      case 6: return <Km0Page />;
      case 7: return <SpecialitaPage />;
      case 8: return <MarketplacePage />;
      case 9: return <MarketEsterniPage />;
      case 10: return <ActionFlowPage />;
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
    <div className="w-full h-[100dvh] relative overflow-hidden bg-black text-white select-none flex flex-col font-sans">
      {/* Container orizzontale scrollabile (11 pagine) */}
      <div
        ref={scrollContainerRef}
        className="flex flex-row flex-1 h-full w-full overflow-x-auto no-scrollbar touch-pan-x"
      >
        {PAGE_ORDER.map((page, index) => (
          <div
            key={page.id}
            className="w-screen min-w-[100vw] h-full snap-start shrink-0 min-h-0 flex flex-col"
            style={{ scrollSnapAlign: 'start' }}
          >
            {shouldMountPage(index) ? renderPage(index) : null}
          </div>
        ))}
      </div>

      {/* Colonna verticale sopra la Home: Meteo (level 1), Mappa (level 2) */}
      {verticalLevel > 0 && (
        <div className="absolute inset-0 z-40 flex flex-col">
          {verticalLevel >= 1 && <MeteoPage />}
          {verticalLevel >= 2 && <MappaPage />}
        </div>
      )}

      {/* Freccia sinistra orizzontale (indice-1), solo se non siamo alla prima pagina */}
      {verticalLevel === 0 && hasPrev && (
        <button
          onClick={() => navigateToPage(prevIndex)}
          className="fixed bottom-4 left-4 z-50 px-6 py-4 rounded-2xl font-black text-base cursor-pointer transition-all active:scale-95 shadow-xl shadow-black/50 flex items-center gap-3"
          style={{
            background: `linear-gradient(to right, ${prevColor}20, ${prevColor}40)`,
            border: `2px solid ${prevColor}`,
            color: prevColor,
          }}
          title={`Vai a: ${prevLabel}`}
        >
          <ArrowLeft className="w-6 h-6 stroke-[3]" />
          <span className="hidden sm:inline">{prevLabel}</span>
        </button>
      )}

      {/* Freccia destra orizzontale (indice+1), solo se non siamo all'ultima pagina */}
      {verticalLevel === 0 && hasNext && (
        <button
          onClick={() => navigateToPage(nextIndex)}
          className="fixed bottom-4 right-4 z-50 px-6 py-4 rounded-2xl font-black text-base cursor-pointer transition-all active:scale-95 shadow-xl shadow-black/50 flex items-center gap-3"
          style={{
            background: `linear-gradient(to right, ${nextColor}20, ${nextColor}40)`,
            border: `2px solid ${nextColor}`,
            color: nextColor,
          }}
          title={`Vai a: ${nextLabel}`}
        >
          <span className="hidden sm:inline">{nextLabel}</span>
          <ArrowRight className="w-6 h-6 stroke-[3]" />
        </button>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Toaster position="bottom-right" toastOptions={{ className: 'bg-zinc-950 border-zinc-800 text-white' }} />
      <Have2WantPlusMain />
    </AuthProvider>
  );
}