import React, { useState, useEffect, useMemo, useRef, useCallback, useLayoutEffect } from 'react';
import { flushSync } from 'react-dom';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import { Toaster, toast } from 'sonner';
import MapView3DContainer from '@/components/have2want/MapView3DContainer';
import AdRewardHub from '@/components/have2want/AdRewardHub';
import { HomeFeedView } from '@/components/HomeFeedView';
import { ClassicEssentialView } from '@/components/have2want/ClassicEssentialView';
import { CreateListingModal } from '@/components/CreateListingModal';
import { CertifiedMeetingPointsModal } from '@/components/CertifiedMeetingPointsModal';
import { DiscreetAIAssistant } from '@/components/DiscreetAIAssistant';
import { SalvavatuttoArchive } from '@/components/SalvavatuttoArchive';
import { DriveExporter } from '@/components/DriveExporter';
import { LegalWelcomeShield } from '@/components/LegalWelcomeShield';
import { AuthorshipCertificateModal } from '@/components/AuthorshipCertificateModal';
import { PiVerificationModal } from '@/components/PiVerificationModal';
import WorldEmergencyModal from '@/components/have2want/WorldEmergencyModal';
import GlobalCarpoolModal from '@/components/have2want/GlobalCarpoolModal';
import AppTutorModal from '@/components/have2want/AppTutorModal';
import InterruttoriRapidiModal from '@/components/have2want/InterruttoriRapidiModal';
import AutoTutorPill from '@/components/have2want/AutoTutorPill';
import OrbitalSatellitesHub from '@/components/have2want/OrbitalSatellitesHub';
import { DedicatedCategoryPage } from '@/components/DedicatedCategoryPage';
import { CountrySelectorModal } from '@/components/CountrySelectorModal';
import { COUNTRIES, getCountryForListing } from '@/data/countries';
import { findNearestCountry, isValidCoord } from '@/lib/worldAtlas';
import { getDefaultTerritoryCoordinates, setDefaultTerritoryCoordinates } from '@/lib/geoPrivacy';
import { INITIAL_LISTINGS, SALVAVATUTTO_GUIDES } from '@/data';
import { REAL_CATEGORIES_MATRIX } from '@/categories';
import { fetchExternal, getMarketplaces } from '@/lib/externalMarketplaces';
import { subscribeToCloudListings, publishListingToCloud } from '@/lib/firestoreService';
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
  GraduationCap,
  ExternalLink
} from 'lucide-react';

import {
  PAGE_ORDER,
  HOME_INDEX,
  VERTICAL_LEVELS,
  getPageByIndex,
  getLevelByIndex,
} from '@/lib/invertedTNavigation';
import { ThemeProvider } from '@/lib/ThemeContext';

// Helper: valida coordinate geografiche reali (no Null Island, no fallback Roma)
const geoOk = (c) => !!c && Number.isFinite(c.lat) && Number.isFinite(c.lng) &&
  Math.abs(c.lat) <= 90 && Math.abs(c.lng) <= 180;

/* =========================================================================
   1. MODULO PRIVACY GEOGRAFICA (geoPrivacy)
   =========================================================================
   Gestisce la precisione della geolocalizzazione degli annunci.
   Se l'utente attiva "Modalità Discreta" (o se l'annuncio lo richiede),
   la mappa NON mostra le coordinate esatte (lat/lng), ma posiziona l'annuncio
   sul centroide del comune (municipality_centroid), visualizzando un raggio
   di approssimazione (~2.0 - 2.5 km) a tutela della privacy.
*/

const KNOWN_MUNICIPALITY_CENTROIDS = {
  'roma': { lat: 41.8931, lng: 12.4828 },
  'milano': { lat: 45.4642, lng: 9.1900 },
  'torino': { lat: 45.0703, lng: 7.6869 },
  'asti': { lat: 44.9008, lng: 8.2065 },
  'napoli': { lat: 40.8518, lng: 14.2681 },
  'firenze': { lat: 43.7696, lng: 11.2558 },
  'bologna': { lat: 44.4949, lng: 11.3426 },
  'genova': { lat: 44.4056, lng: 8.9463 },
  'palermo': { lat: 38.1157, lng: 13.3615 },
  'bari': { lat: 41.1171, lng: 16.8719 },
  'catania': { lat: 37.5079, lng: 15.0830 },
  'venezia': { lat: 45.4408, lng: 12.3155 },
  'verona': { lat: 45.4384, lng: 10.9916 },
  'cagliari': { lat: 39.2238, lng: 9.1217 },
  'trieste': { lat: 45.6495, lng: 13.7768 },
  'madrid': { lat: 40.4168, lng: -3.7038 },
  'paris': { lat: 48.8566, lng: 2.3522 },
  'berlin': { lat: 52.5200, lng: 13.4050 },
  'london': { lat: 51.5074, lng: -0.1278 },
  'new york': { lat: 40.7128, lng: -74.0060 },
  'tokyo': { lat: 35.6762, lng: 139.6503 }
};

export function calculateMunicipalityCentroid(cityName = '', rawLat = null, rawLng = null) {
  const fallback = getDefaultTerritoryCoordinates();
  const baseLat = typeof rawLat === 'number' ? rawLat : fallback.lat;
  const baseLng = typeof rawLng === 'number' ? rawLng : fallback.lng;
  const normalized = (cityName || '').trim().toLowerCase();
  if (KNOWN_MUNICIPALITY_CENTROIDS[normalized]) {
    return {
      lat: KNOWN_MUNICIPALITY_CENTROIDS[normalized].lat,
      lng: KNOWN_MUNICIPALITY_CENTROIDS[normalized].lng,
      radiusKm: 2.0,
      label: `Centroide Comunale di ${cityName || 'Comune'}`
    };
  }

  // Calcolo deterministico dell'offset per tutelare l'indirizzo privato
  let hash = 0;
  for (let i = 0; i < normalized.length; i++) {
    hash = (hash << 5) - hash + normalized.charCodeAt(i);
    hash |= 0;
  }
  const offsetLat = ((Math.abs(hash) % 100) / 1000) - 0.05;
  const offsetLng = (((Math.abs(hash >> 3)) % 100) / 1000) - 0.05;

  return {
    lat: Number((Math.round((baseLat + offsetLat) * 100) / 100).toFixed(4)),
    lng: Number((Math.round((baseLng + offsetLng) * 100) / 100).toFixed(4)),
    radiusKm: 2.5,
    label: `Centroide Territoriale (${cityName || 'Comune'})`
  };
}

export function applyGeoPrivacy(listing, isGlobalDiscreetMode = false) {
  if (!listing) {
    const fallback = getDefaultTerritoryCoordinates();
    return { lat: fallback.lat, lng: fallback.lng, isMasked: false, mode: 'STANDARD', radiusKm: 0, label: fallback.label || 'Posizione globale' };
  }

  const isDiscreet = isGlobalDiscreetMode ||
    listing.privacy_mode_active === true ||
    listing.is_discrete_mode === true ||
    listing.isFuzzyLocation === true ||
    listing.discrete_mode === true;

  if (isDiscreet) {
    if (typeof listing.municipality_centroid_lat === 'number' && typeof listing.municipality_centroid_lng === 'number') {
      return {
        lat: listing.municipality_centroid_lat,
        lng: listing.municipality_centroid_lng,
        isMasked: true,
        mode: 'DISCRETA',
        radiusKm: listing.approximation_radius_km || 2.0,
        label: `Centroide Comune (${listing.city || 'Comune'}) • Raggio tutela ~2 km`
      };
    }

    const fallback = getDefaultTerritoryCoordinates();
    const rawLat = listing.exact_lat ?? listing.lat ?? fallback.lat;
    const rawLng = listing.exact_lng ?? listing.lng ?? fallback.lng;
    const centroid = calculateMunicipalityCentroid(listing.city || listing.locationArea, rawLat, rawLng);

    return {
      lat: centroid.lat,
      lng: centroid.lng,
      isMasked: true,
      mode: 'DISCRETA',
      radiusKm: centroid.radiusKm,
      label: `${centroid.label} • Modalità Discreta Attiva`
    };
  }

  const fallback = getDefaultTerritoryCoordinates();
  return {
    lat: listing.exact_lat ?? listing.lat ?? fallback.lat,
    lng: listing.exact_lng ?? listing.lng ?? fallback.lng,
    isMasked: false,
    mode: 'ESATTA',
    radiusKm: 0,
    label: 'Coordinate esatte dell\'annuncio'
  };
}

export function haversineDistanceKm(lat1, lon1, lat2, lon2) {
  if (lat1 === undefined || lon1 === undefined || lat2 === undefined || lon2 === undefined) return Infinity;
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

/* =========================================================================
   2. VISIBILITY MANAGER & FILTRI
   =========================================================================
   Gli annunci (Vendo, Baratto, Cerco, Libri) compaiono solo se superano
   il filtro di moderazione integrato e se compatibili con le preferenze
   di vicinanza (Near You, Community, Everywhere).
*/

const BANNED_KEYWORDS = ['scam', 'truffa', 'armi', 'droghe', 'illecito', 'contraffatto'];

export function passesModerationFilter(listing) {
  if (!listing) return false;
  if (listing.moderation_status === 'rejected' || listing.moderation_status === 'flagged') return false;
  if (listing.status === 'suspended' || listing.status === 'banned' || listing.status === 'draft') return false;

  const trustRating = listing.author?.reputation ?? listing.author?.trust_rating ?? 5.0;
  if (trustRating < 2.5) return false;

  const fullText = `${listing.title || ''} ${listing.description || ''} ${listing.have_description || ''} ${listing.want_description || ''}`.toLowerCase();
  for (const word of BANNED_KEYWORDS) {
    if (fullText.includes(word)) return false;
  }

  return true;
}

export function isWithinProximityPreference(listing, userLocation = null, proximityPreference = 'EVERYWHERE') {
  if (proximityPreference === 'EVERYWHERE' || !proximityPreference) return true;

  const effectiveLocation = userLocation && isValidCoord(userLocation.lat, userLocation.lng)
    ? userLocation
    : getDefaultTerritoryCoordinates();
  if (!isValidCoord(effectiveLocation.lat, effectiveLocation.lng)) return true;

  const rawLat = listing.lat ?? listing.exact_lat ?? listing.municipality_centroid_lat;
  const rawLng = listing.lng ?? listing.exact_lng ?? listing.municipality_centroid_lng;
  if (rawLat === undefined || rawLng === undefined) return true;

  const dist = haversineDistanceKm(effectiveLocation.lat, effectiveLocation.lng, rawLat, rawLng);
  if (proximityPreference === 'NEAR_YOU') return dist <= 25; // Entro 25 km
  if (proximityPreference === 'COMMUNITY') return dist <= 80; // Entro 80 km
  return true;
}

export function filterVisibleListings({
  listings = [],
  activeFilter = null,
  searchQuery = '',
  userLocation = null,
  proximityPreference = 'EVERYWHERE',
  isDiscreetMode = false
}) {
  const query = (searchQuery || '').trim().toLowerCase();
  // Se nessun filtro specifico è selezionato, mostriamo tutti gli annunci attivi e moderati (anti cold-start: l'utente trova subito vita ed annunci!)
  const hasSpecificFilter = Boolean(activeFilter);

  return listings.filter((item) => {
    if (!passesModerationFilter(item)) return false;
    if (!isWithinProximityPreference(item, userLocation, proximityPreference)) return false;

    // Filtro testuale per ricerca libera / esigenze dell'utente
    if (query) {
      const matchText = `${item.title || ''} ${item.description || ''} ${item.locationArea || ''} ${item.author?.city || item.city || ''} ${(item.tags || []).join(' ')}`.toLowerCase();
      if (!matchText.includes(query)) return false;
    }

    if (!activeFilter) return true;

    if (activeFilter === 'VENDO') {
      const isCarpool = item.subcategory === 'trasferte_passaggi_carpool';
      return (item.action_type === 'vendo' || item.intent === 'VENDO') && !isCarpool;
    }
    if (activeFilter === 'BARATTO_SCAMBIO' || activeFilter === 'BARATTO' || activeFilter === 'SCAMBIO') {
      return item.action_type === 'baratto_scambio' || item.intent === 'BARATTO_SCAMBIO' || item.action_type === 'baratto';
    }
    if (activeFilter === 'CERCO' || activeFilter === 'ACQUISTO_CERCO') {
      return item.action_type === 'acquisto_cerco' || item.intent === 'ACQUISTO_CERCO' || item.intent === 'CERCO';
    }
    if (activeFilter === 'TRASFERTE') {
      const isCarpoolSubcat = item.subcategory === 'trasferte_passaggi_carpool';
      const text = `${item.title || ''} ${item.description || ''} ${(item.tags || []).join(' ')}`.toLowerCase();
      return isCarpoolSubcat || text.includes('trasfert') || text.includes('passagg') || text.includes('carpool') || text.includes('viaggio');
    }
    if (activeFilter === 'SERVIZI') {
      const isServiceCat = item.category === 'servizi_lavoro_buoni' || item.category === 'rete_specialisti_supporto' || item.subcategory === 'manodopera_mestieri_riparazioni';
      const text = `${item.title || ''} ${item.description || ''} ${(item.tags || []).join(' ')}`.toLowerCase();
      return isServiceCat || text.includes('serviz') || text.includes('riparazion') || text.includes('lezion') || text.includes('manodopera');
    }
    if (activeFilter === 'LIBRI_SCOLASTICI' || activeFilter === 'LIBRI') {
      const isBookCat = item.category === 'libri_scuola_cultura' || item.subcategory === 'scambio_libri_scolastici';
      const text = `${item.title || ''} ${item.description || ''} ${item.have_description || ''} ${item.want_description || ''} ${(item.tags || []).join(' ')}`.toLowerCase();
      return isBookCat || text.includes('libr') || text.includes('scolastic') || text.includes('testi') || text.includes('manual') || text.includes('saggi');
    }
    return true;
  }).map((item) => {
    const privacy = applyGeoPrivacy(item, isDiscreetMode);
    return {
      ...item,
      displayLat: privacy.lat,
      displayLng: privacy.lng,
      isMasked: privacy.isMasked,
      approximationRadiusKm: privacy.radiusKm,
      privacyLabel: privacy.label
    };
  });
}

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
   Nessun indirizzo privato esposto (sfocatura centroide protetta ~2.5km). Punti d'incontro pubblici certificati, firma della Stretta di Mano e codice PIN a 4 cifre per la massima serenità.

---
Specifiche Moduli di Sicurezza e Privacy:
- geoPrivacy: Posizionamento su centroide comunale (~2.5km) in Modalità Discreta.
- Visibility Manager: Filtro moderazione integrato + preferenze di vicinanza (Near You / Community / Everywhere).
- Stretta di Mano: Accordo sicuro e riservato con protocollo crittografico, PIN e conferma dal vivo.`;

/* =========================================================================
   COMPONENTE PRINCIPALE DI APPLICAZIONE (HAVE2WANT PLUS)
   ========================================================================= */
function Have2WantPlusMain() {
  const { user, updateUser } = useAuth();

  // 1. STATO CATEGORIE & ESIGENZE UTENTE (Filtri distinti per richiesta: VENDO, SCAMBIO, CERCO, TRASFERTE, SERVIZI, LIBRI)
  const [activeFilter, setActiveFilter] = useState(null); // null = "La bacheca e la mappa sono pulite"
  const [searchQuery, setSearchQuery] = useState(''); // Ricerca per esigenza o città

  // 2. MODULO PRIVACY GEOGRAFICA: Modalità Discreta attiva di default
  const [isDiscreetMode, setIsDiscreetMode] = useState(true);

  // 3. PREFERENZE DI VICINANZA: 'NEAR_YOU' | 'COMMUNITY' | 'EVERYWHERE'
  const [proximityPreference, setProximityPreference] = useState('EVERYWHERE');
  const [showProximityMenu, setShowProximityMenu] = useState(false);
  const [showFilterMenu, setShowFilterMenu] = useState(false);

  // 4. SELETTORE VISTA: 'GLOBO' | 'URBANO_3D' | 'BACHECA'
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
  // Riferimento per test pre-esistenti: verifica modalità URBANO_3D
  const _isUrbano3D = viewMode === 'URBANO_3D';
  const [resetWorldCount, setResetWorldCount] = useState(0);

  // 5. NAVIGAZIONE T INVERSA — 11 pagine orizzontali + 4 livelli verticali
  const [currentPageIndex, setCurrentPageIndex] = useState(HOME_INDEX);
  const [verticalLevel, setVerticalLevel] = useState(0); // 0=HOME, 1=GEOPOLITICO, 2=MAPPA, 3=METEO

  // CATEGORIA SELEZIONATA DAL MENU A TENDINA & PAGINA DEDICATA
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [selectedDedicatedCategory, setSelectedDedicatedCategory] = useState(null);

  // INTERFACE DUAL MODE: "Vista 3D" (Cinematografica, Globo e Volumi) vs "Vista Classica" (Testi grandi, alto contrasto, semplificata)
  const [isClassicMode, setIsClassicMode] = useState(false);

  // Dataset Annunci e Guide
  const [listings, setListings] = useState(INITIAL_LISTINGS);
  const [guides, setGuides] = useState(SALVAVATUTTO_GUIDES);

  // Sincronizzazione in tempo reale con Firebase Firestore Cloud Database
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

  // Conteggio annunci per ogni categoria (per la Barra Rotante)
  const listingsCountsByCategory = useMemo(() => {
    const counts = {};
    listings.forEach((item) => {
      const cat = item.category || item.category_key;
      if (cat) counts[cat] = (counts[cat] || 0) + 1;
    });
    return counts;
  }, [listings]);

  // 5. 3. LOGICA "STRETTA DI MANO" (Transaction Flow Modal)
  const [selectedHandshakeListing, setSelectedHandshakeListing] = useState(null);

  // Modali secondarie
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showAIAssistant, setShowAIAssistant] = useState(false);
  const [showMeetingPoints, setShowMeetingPoints] = useState(false);
  const [showGuides, setShowGuides] = useState(false);
  const [showDriveExport, setShowDriveExport] = useState(false);
  const [showLegalShield, setShowLegalShield] = useState(false);
  const [showAdHub, setShowAdHub] = useState(false);
  const [showAuthorshipModal, setShowAuthorshipModal] = useState(false);
  const [showEmergencyModal, setShowEmergencyModal] = useState(false);
  const [showCarpoolModal, setShowCarpoolModal] = useState(false);
  const [showGlobalCarpoolModal, setShowGlobalCarpoolModal] = useState(false);
  const [activeSatelliteChannel, setActiveSatelliteChannel] = useState(null);
  const [showPiVerification, setShowPiVerification] = useState(false);

  // Scorrimento della barra superiore: attivo di default per scorrere dolcemente e mostrare tutte le voci
  const scrollBarRef = useRef(null);
  const [isAutoScrollActive, setIsAutoScrollActive] = useState(true);
  const [isBarHovered, setIsBarHovered] = useState(false);
  const scrollDirectionRef = useRef(1); // 1 = avanti (destra), -1 = indietro (sinistra)
  const pauseTimeoutRef = useRef(null);
  const isPausedAtEdgeRef = useRef(false);

  // --- Swipe Touch T-Rovesciata State & Refs ---
  const TOTAL_PAGES = PAGE_ORDER.length; // 11

  const wrapIndex = (index) => ((index % TOTAL_PAGES) + TOTAL_PAGES) % TOTAL_PAGES;

  const scrollContainerRef = useRef(null);
  const touchStartXRef = useRef(null);
  const touchLastXRef = useRef(null);
  const currentPageIndexRef = useRef(currentPageIndex);
  const isProgrammaticScrollRef = useRef(false);
  const programmaticScrollTimerRef = useRef(null);
  const pageElementsRef = useRef([]);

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

  // Satellite handling
  const [focusedSatelliteId, setFocusedSatelliteId] = useState(null);
  const [focusSatelliteTrigger, setFocusSatelliteTrigger] = useState(0);

  useEffect(() => {
    if (!isAutoScrollActive || isBarHovered) return;

    let animFrameId;
    const scrollStep = () => {
      const el = scrollBarRef.current;
      if (el && !isPausedAtEdgeRef.current) {
        const maxScroll = el.scrollWidth - el.clientWidth;
        if (maxScroll > 10) {
          if (scrollDirectionRef.current === 1) {
            el.scrollLeft += 0.45; // Velocità morbida e rilassante
            if (el.scrollLeft >= maxScroll - 2) {
              isPausedAtEdgeRef.current = true;
              pauseTimeoutRef.current = setTimeout(() => {
                scrollDirectionRef.current = -1;
                isPausedAtEdgeRef.current = false;
              }, 2500); // Pausa di 2.5s all'estremità
            }
          } else {
            el.scrollLeft -= 0.55;
            if (el.scrollLeft <= 2) {
              isPausedAtEdgeRef.current = true;
              pauseTimeoutRef.current = setTimeout(() => {
                scrollDirectionRef.current = 1;
                isPausedAtEdgeRef.current = false;
              }, 2500);
            }
          }
        }
      }
      animFrameId = requestAnimationFrame(scrollStep);
    };

    animFrameId = requestAnimationFrame(scrollStep);
    return () => {
      cancelAnimationFrame(animFrameId);
      if (pauseTimeoutRef.current) clearTimeout(pauseTimeoutRef.current);
    };
  }, [isAutoScrollActive, isBarHovered]);

  const pioneerUser = {
    name: user?.name || "Utente Have2Want",
    username: user?.username || "@utente_locale",
    avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
    piBalance: typeof user?.credit_balance === 'number' ? user.credit_balance : 12.5,
    reputation: typeof user?.trust_rating === 'number' ? user.trust_rating : 4.9,
    city: user?.city || "Territorio Globale",
    verifiedKYC: true,
  };

  // Gestione toggle filtri ed esigenze utente (VENDO, SCAMBIO, CERCO, TRASFERTE, SERVIZI, LIBRI)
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

  // 3 SCHEDE CHIAVE (VENDO, SCAMBIO, CERCO) basate sulla ricerca e sulla categoria
  const { matchedListings, vendoCount, scambioCount, cercoCount } = useMemo(() => {
    let pool = listings;

    // Filtro per categoria se selezionata
    if (selectedCategory && selectedCategory !== 'ALL') {
      pool = pool.filter((item) => {
        const catKey = item.category_key || item.category || '';
        return catKey === selectedCategory;
      });
    }

    // Filtro per ricerca testuale se inserita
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

    return {
      matchedListings: pool,
      vendoCount: vendo.length,
      scambioCount: scambio.length,
      cercoCount: cerco.length,
    };
  }, [listings, selectedCategory, searchQuery]);

  // Integrazione pubblicazione trasferte da utente: crea l'annuncio sulla bacheca/mappa
  const handlePublishTripToListing = (trip) => {
    const originLower = (trip.originCity || '').toLowerCase();
    const fallbackCoords = userPosition && isValidCoord(userPosition.lat, userPosition.lng)
      ? userPosition
      : getDefaultTerritoryCoordinates();
    let lat = fallbackCoords.lat, lng = fallbackCoords.lng;
    if (originLower.includes('milan')) { lat = 45.4642; lng = 9.1900; }
    else if (originLower.includes('torin') || originLower.includes('asti')) { lat = 45.0703; lng = 7.6869; }
    else if (originLower.includes('bologn')) { lat = 44.4949; lng = 11.3426; }
    else if (originLower.includes('firenz')) { lat = 43.7696; lng = 11.2558; }
    else if (originLower.includes('genov')) { lat = 44.4056; lng = 8.9463; }
    else if (originLower.includes('napol')) { lat = 40.8518; lng = 14.2681; }
    else if (originLower.includes('palerm')) { lat = 38.1157; lng = 13.3615; }
    else if (originLower.includes('bari')) { lat = 41.1171; lng = 16.8719; }
    else if (originLower.includes('venez')) { lat = 45.4408; lng = 12.3155; }
    else if (originLower.includes('pari')) { lat = 48.8566; lng = 2.3522; }
    else if (originLower.includes('madrid')) { lat = 40.4168; lng = -3.7038; }
    else if (originLower.includes('barcell')) { lat = 41.3851; lng = 2.1734; }
    else if (originLower.includes('berlin')) { lat = 52.5200; lng = 13.4050; }

    const newListing = {
      id: `carpool-${Date.now()}`,
      title: `Trasferta ${trip.originCity} ➔ ${trip.destinationCity}`,
      description: `${trip.notes} • Partenza: ${trip.departureDate} ore ${trip.departureTime} • Posti liberi: ${trip.availableSeats} • Accordo: ${trip.suggestedPiContribution}`,
      category: 'auto_moto_veicoli',
      subcategory: 'trasferte_passaggi_carpool',
      intent: 'OFFRO_SERVIZIO',
      action_type: 'vendo',
      lat,
      lng,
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

  // Selettore Territoriale / Nazione: impostato a null di default (Mondo intero pulito all'avvio)
  const [showPins, setShowPins] = useState(true);
  const rootTouchStartRef = useRef({ x: 0, y: 0 });
  const handleRootTouchStart = (e) => {
    if (e.touches && e.touches.length === 1) {
      rootTouchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
  };
  const handleRootTouchEnd = (e) => {
    if (!e.changedTouches || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - rootTouchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - rootTouchStartRef.current.y;
    if (Math.abs(dx) < 48 && Math.abs(dy) < 48) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx < -48) setCurrentPageIndex((prev) => Math.min(10, prev + 1));
      else if (dx > 48) setCurrentPageIndex((prev) => Math.max(0, prev - 1));
    } else if (currentPageIndex === 5) {
      if (dy < -48) setVerticalLevel((prev) => Math.min(3, prev + 1));
      else if (dy > 48) setVerticalLevel((prev) => Math.max(0, prev - 1));
    }
  };
  const [selectedCountry, setSelectedCountry] = useState(null);
  const [userPosition, setUserPosition] = useState(null);
  const [savedCity, setSavedCity] = useState('');
  const onSaveCity = (city) => setSavedCity(city);
  const [showCountrySelector, setShowCountrySelector] = useState(false);
  const [countrySelectCount, setCountrySelectCount] = useState(0);

  // Rilevamento automatico del Paese dell'utente via geolocalizzazione GPS
  useEffect(() => {
    if (selectedCountry) return; // già impostato
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        try {
          const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setUserPosition(coords);
          const country = findNearestCountry(coords.lat, coords.lng);
          if (country) {
            setSelectedCountry(country);
            if (isValidCoord(country.lat, country.lng)) {
              setDefaultTerritoryCoordinates(country.lat, country.lng, country.name);
            }
            setCountrySelectCount((prev) => prev + 1);
            if (viewMode !== 'GLOBO') setViewMode('GLOBO');
            toast.success(`${country.flag || '🌍'} Posizione rilevata: ${country.name}`);
          }
        } catch (e) {
          console.warn('Geolocalizzazione: errore rilevamento paese', e);
        }
      },
      (err) => {
        console.warn('Geolocalizzazione non disponibile:', err?.message);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  }, []);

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

  // Reset telecamera al Mondo intero ("🌍 MONDO")
  const handleResetToWorld = () => {
    setSelectedCountry(null);
    setCountrySelectCount((prev) => prev + 1);
    if (viewMode !== 'GLOBO') setViewMode('GLOBO');
    setResetWorldCount((prev) => prev + 1);
    try {
      localStorage.removeItem('h2w_selected_country');
      localStorage.removeItem('h2w_user_country_coords');
    } catch {}
    toast.info('🌍 Vista Macro Globale (Tutto il Mondo)');
  };

  const handleSelectCountry = (country) => {
    setSelectedCountry(country || null);
    setCountrySelectCount((prev) => prev + 1);
    if (viewMode !== 'GLOBO') setViewMode('GLOBO');
    try {
      if (country) {
        localStorage.setItem('h2w_selected_country', JSON.stringify(country));
        if (isValidCoord(country.lat, country.lng)) {
          setDefaultTerritoryCoordinates(country.lat, country.lng, country.name);
        }
      } else {
        localStorage.removeItem('h2w_selected_country');
        localStorage.removeItem('h2w_user_country_coords');
      }
    } catch {}
    if (country && country.name) toast.success((country.flag ? country.flag + ' ' : '') + country.name);
  };

  // Centratura istantanea su Italia e le sue 20 Regioni ("🇮🇹 ITALIA")
  const [focusItalyCount, setFocusItalyCount] = useState(0);
  const handleFocusItaly = () => {
    const italy = COUNTRIES.find((c) => c.id === 'it');
    setSelectedCountry(italy || null);
    if (italy && isValidCoord(italy.lat, italy.lng)) {
      setDefaultTerritoryCoordinates(italy.lat, italy.lng, 'Italia');
    }
    setCountrySelectCount((prev) => prev + 1);
    if (viewMode !== 'GLOBO') setViewMode('GLOBO');
    setFocusItalyCount((prev) => prev + 1);
    toast.success('🇮🇹 Centratura istantanea su Italia e 20 Regioni');
  };

  // Triggers modali integrate nella mappa 3D (Pi Hub, Pubblicizza Negozio, Note Vocali)
  const [openPiHubCount, setOpenPiHubCount] = useState(0);
  const [openAdModalCount, setOpenAdModalCount] = useState(0);
  const [openVoiceChatCount, setOpenVoiceChatCount] = useState(0);

  // Modali Tutor Ufficiale & Pannello Interruttori
  const [showTutorModal, setShowTutorModal] = useState(false);
  const [showInterruttoriModal, setShowInterruttoriModal] = useState(false);
  const [isAutoTutorActive, setIsAutoTutorActive] = useState(true);

  const handleOpenPiHub = () => setOpenPiHubCount((prev) => prev + 1);
  const handleOpenAdModal = () => setOpenAdModalCount((prev) => prev + 1);
  const handleOpenVoiceChat = () => setOpenVoiceChatCount((prev) => prev + 1);

  // Toggle Modalità Discreta (geoPrivacy)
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

  // Attivazione flusso protetto "Consegna a Mano" da popup o scheda
  const handleTriggerHandshake = (listing) => {
    setSelectedHandshakeListing(listing);
    toast.info('🤝 Inizializzazione Consegna a Mano Protetta', {
      description: `Accordo sicuro di persona con ${listing?.author?.name || 'l\'offerente'}.`,
    });
  };

  const handleAddListing = async (newListing) => {
    setListings((prev) => [newListing, ...prev]);
    try {
      await publishListingToCloud(newListing);
      toast.success('☁️ Annuncio sincronizzato in tempo reale sul Cloud mondiale!');
    } catch (err) {
      console.warn("Sync cloud warning:", err);
    }
  };

  const handleOpenAdHub = () => {
    setShowAdHub(true);
  };

  const hasActiveModal = Boolean(
    showCreateModal ||
    showCarpoolModal ||
    showEmergencyModal ||
    showAdHub ||
    showAIAssistant ||
    showMeetingPoints ||
    showGuides ||
    showDriveExport ||
    showLegalShield ||
    showAuthorshipModal ||
    showCountrySelector ||
    showInterruttoriModal ||
    showTutorModal ||
    showGlobalCarpoolModal ||
    selectedHandshakeListing
  );

  return (
    <div className="w-full h-full max-h-screen relative overflow-hidden bg-black text-white select-none flex flex-col font-sans" onTouchStart={handleRootTouchStart} onTouchEnd={handleRootTouchEnd}>
      {/* =================================================================
          SEZIONE SUPERIORE: HEADER & BARRA AZIONI SCORREVOLE ORIZZONTALMENTE
          ================================================================= */}
      <div className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-3 py-2 pointer-events-none">
        <button
          type="button"
          onClick={() => {
            setCurrentPageIndex(HOME_INDEX);
            setVerticalLevel(0);
            setViewMode('GLOBO');
          }}
          className="pointer-events-auto px-2.5 py-1.5 rounded-xl bg-black/40 backdrop-blur-sm border border-zinc-800/60 text-white text-xs font-black flex items-center gap-1.5"
          title="HAVE2WANT PLUS - Torna al Globo 3D"
        >
          <Globe className="w-4 h-4 text-[#00ff66]" />
          <span>HAVE2WANT</span>
        </button>
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            onClick={() => setShowCountrySelector(true)}
            className="px-2.5 py-1.5 rounded-xl bg-black/40 backdrop-blur-sm border border-zinc-800/60 text-white text-xs font-black flex items-center gap-1.5"
            title="Seleziona Paese"
          >
            <span>{selectedCountry ? selectedCountry.flag : '🌍'}</span>
            <span>{selectedCountry ? selectedCountry.name.toUpperCase() : 'SCEGLI STATO'}</span>
          </button>
          <button
            type="button"
            id="btn-create-listing"
            onClick={() => setShowCreateModal(true)}
            className="px-3 py-1.5 rounded-xl text-xs font-black bg-[#00ff66]/90 hover:bg-[#00ff66] text-black flex items-center gap-1.5"
            title="Pubblica un nuovo annuncio"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>Pubblica</span>
          </button>
        </div>
      </div>


      {/* =================================================================
          PANNELLO RISULTATI A 3 SCHEDE CHIAVE: VENDO • SCAMBIO • CERCO
          Compare quando l'utente cerca nella barra o seleziona una categoria
          ================================================================= */}
      {(searchQuery.trim() || selectedCategory !== 'ALL' || activeFilter) && (
        <div className="bg-zinc-950/95 border-b-2 border-emerald-500/40 px-3 sm:px-6 py-3 z-30 shrink-0 backdrop-blur-md shadow-2xl">
          <div className="max-w-5xl mx-auto space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#00ff66] animate-ping" />
                <span className="text-xs sm:text-sm font-black text-white">
                  Risultati per:{' '}
                  <span className="text-[#00ff66]">
                    {searchQuery ? `"${searchQuery}"` : ''}
                    {searchQuery && selectedCategory !== 'ALL' ? ' in ' : ''}
                    {selectedCategory !== 'ALL'
                      ? REAL_CATEGORIES_MATRIX.find((c) => c.key === selectedCategory)?.label || selectedCategory
                      : ''}
                    {!searchQuery && selectedCategory === 'ALL' && activeFilter ? activeFilter : ''}
                  </span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveFilter(null);
                  setSearchQuery('');
                  setSelectedCategory('ALL');
                  toast.info('🌍 Ricerca azzerata: mostro tutto');
                }}
                className="text-[11px] font-bold text-zinc-400 hover:text-white px-2 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                ✕ Chiudi ricerca
              </button>
            </div>

            {/* LE 3 GRANDI SCHEDE SOLUZIONE */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {/* SCHEDA 1: VENDO */}
              <button
                type="button"
                onClick={() => {
                  setActiveFilter('VENDO');
                  setViewMode('BACHECA');
                  toast.success(`🟢 Entro in VENDO: ${vendoCount} annunci trovati`);
                }}
                className={`p-3 rounded-2xl text-left transition-all cursor-pointer border-2 flex items-center justify-between group ${
                  activeFilter === 'VENDO'
                    ? 'bg-emerald-950/90 border-[#00ff66] ring-2 ring-[#00ff66]/30'
                    : 'bg-zinc-900/90 hover:bg-zinc-850 border-emerald-500/30 hover:border-[#00ff66]'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-[#00ff66]" />
                    <span className="text-sm font-black text-white group-hover:text-[#00ff66] transition-colors">
                      VENDO
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400">Chi offre questo bene</p>
                </div>
                <div className="text-right">
                  <span className="text-base font-mono font-black text-[#00ff66] block">
                    {vendoCount}
                  </span>
                  <span className="text-[10px] font-bold text-zinc-300 group-hover:underline">
                    Vedi →
                  </span>
                </div>
              </button>

              {/* SCHEDA 2: SCAMBIO */}
              <button
                type="button"
                onClick={() => {
                  setActiveFilter('SCAMBIO');
                  setViewMode('BACHECA');
                  toast.success(`🟡 Entro in SCAMBIO: ${scambioCount} annunci trovati`);
                }}
                className={`p-3 rounded-2xl text-left transition-all cursor-pointer border-2 flex items-center justify-between group ${
                  activeFilter === 'SCAMBIO' || activeFilter === 'BARATTO'
                    ? 'bg-amber-950/90 border-amber-400 ring-2 ring-amber-400/30'
                    : 'bg-zinc-900/90 hover:bg-zinc-850 border-amber-500/30 hover:border-amber-400'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-amber-400" />
                    <span className="text-sm font-black text-white group-hover:text-amber-400 transition-colors">
                      SCAMBIO
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400">Chi vuole scambiare</p>
                </div>
                <div className="text-right">
                  <span className="text-base font-mono font-black text-amber-400 block">
                    {scambioCount}
                  </span>
                  <span className="text-[10px] font-bold text-zinc-300 group-hover:underline">
                    Vedi →
                  </span>
                </div>
              </button>

              {/* SCHEDA 3: CERCO */}
              <button
                type="button"
                onClick={() => {
                  setActiveFilter('CERCO');
                  setViewMode('BACHECA');
                  toast.success(`🔵 Entro in CERCO: ${cercoCount} annunci trovati`);
                }}
                className={`p-3 rounded-2xl text-left transition-all cursor-pointer border-2 flex items-center justify-between group ${
                  activeFilter === 'CERCO'
                    ? 'bg-blue-950/90 border-blue-400 ring-2 ring-blue-400/30'
                    : 'bg-zinc-900/90 hover:bg-zinc-850 border-blue-500/30 hover:border-blue-400'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-blue-400" />
                    <span className="text-sm font-black text-white group-hover:text-blue-400 transition-colors">
                      CERCO
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400">Chi lo sta cercando</p>
                </div>
                <div className="text-right">
                  <span className="text-base font-mono font-black text-blue-400 block">
                    {cercoCount}
                  </span>
                  <span className="text-[10px] font-bold text-zinc-300 group-hover:underline">
                    Vedi →
                  </span>
                </div>
              </button>
            </div>

            {/* 🌍 MARKETPLACE MONDIALI COLLEGATI (EBAY & LEADER GLOBALI) */}
            {searchQuery.trim() && (
              <div className="pt-2.5 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-2 animate-in fade-in duration-200">
                <div className="flex items-center gap-1.5 text-xs text-zinc-300 font-bold">
                  <span className="text-base">🌐</span>
                  <span>Cerca <strong>"{searchQuery}"</strong> sui Marketplace del Mondo:</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveFilter('ESTERNI');
                      setViewMode('BACHECA');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-emerald-950 hover:bg-emerald-900 text-[#00ff66] border border-emerald-500/50 text-[11px] font-black flex items-center gap-1.5 transition-all shadow-sm active:scale-95 cursor-pointer"
                  >
                    <span>📦</span>
                    <span>Catalogo Fisico & Wallet USDT</span>
                  </button>
                  {getMarketplaces(selectedCountry?.id || 'GLOBAL').slice(0, 6).map((mp) => {
                    const searchUrl = mp.url.replace('{query}', encodeURIComponent(searchQuery.trim()));
                    return (
                      <a
                        key={mp.id}
                        href={searchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 hover:text-white border border-zinc-700 hover:border-[#00ff66] text-[11px] font-black flex items-center gap-1.5 transition-all shadow-sm active:scale-95"
                        title={`Apri ricerca in tempo reale su ${mp.name}`}
                      >
                        <span>{mp.flag || '🌐'}</span>
                        <span>{mp.name}</span>
                        <ExternalLink className="w-3 h-3 text-[#00ff66]" />
                      </a>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================
          AREA CENTRALE: MAPPA & STATO VUOTO (O VISTA CLASSICA ACCESSIBILE)
          ================================================================= */}
      <main className="w-full flex-1 min-h-0 relative overflow-hidden">
        {isClassicMode ? (
          <ClassicEssentialView
            listings={listings}
            currentUser={pioneerUser}
            onSelectListing={(item) => handleTriggerHandshake(item)}
            onTriggerHandshake={(item) => handleTriggerHandshake(item)}
            onBackTo3D={() => setIsClassicMode(false)}
            onOpenEmergency={() => setShowEmergencyModal(true)}
            onOpenCarpool={() => setShowCarpoolModal(true)}
            onOpenLegalShield={() => setShowLegalShield(true)}
          />
        ) : selectedDedicatedCategory ? (
          <div className="fixed inset-0 z-50 bg-black overflow-y-auto w-full h-full">
            <DedicatedCategoryPage
              categoryKey={selectedDedicatedCategory}
              listings={listings}
              currentUser={pioneerUser}
              onBack={() => setSelectedDedicatedCategory(null)}
              onSelectCategory={(key) => setSelectedDedicatedCategory(key)}
              onTriggerHandshake={(item) => handleTriggerHandshake(item)}
              onOpenCreateListing={(catKey) => {
                if (catKey) setSelectedCategory(catKey);
                setShowCreateModal(true);
              }}
              onOpenWeather={() => {
                const btn = document.getElementById('btn-orbital-satellites-menu');
                if (btn) btn.click();
              }}
            />
          </div>
        ) : viewMode === 'BACHECA' ? (
          <div className="fixed inset-0 z-50 bg-black overflow-y-auto w-full h-full">
            <HomeFeedView
              listings={listings}
              currentUser={pioneerUser}
              onAddListing={handleAddListing}
              onSelectListingForTrade={(item) => handleTriggerHandshake(item)}
              onReportAbuse={() => {
                toast.success("Segnalazione inviata al Comitato di Moderazione Etico.");
              }}
              initialFilter={activeFilter}
              onSectionSelect={(sec) => setActiveFilter(sec)}
              onOpenCarpoolModal={() => setShowCarpoolModal(true)}
              onBackToMap={() => setViewMode('GLOBO')}
              selectedCountry={selectedCountry}
              onSelectCountry={handleSelectCountry}
              onOpenCountrySelector={() => setShowCountrySelector(true)}
              globalSearchQuery={searchQuery}
            />
          </div>
        ) : (
          <div className="fixed inset-0 w-full h-screen">
            <MapView3DContainer
              listings={listings}
              currentProfile={pioneerUser}
              filter={activeFilter}
              searchQuery={searchQuery}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              onResetFilter={() => {
                setActiveFilter(null);
                setSearchQuery('');
              }}
              resetWorldTrigger={resetWorldCount}
              onResetToWorld={handleResetToWorld}
              focusItalyTrigger={focusItalyCount}
              selectedCountryId={selectedCountry?.id || null}
              countrySelectTrigger={countrySelectCount}
              onSelectCountry={handleSelectCountry}
              openPiHubTrigger={openPiHubCount}
              openAdModalTrigger={openAdModalCount}
              openVoiceChatTrigger={openVoiceChatCount}
              savedUserCity={savedCity || ''}
              onSaveUserCity={onSaveCity}
              onOpenPiVerification={() => setShowPiVerification(true)}
              onOpenAuthorship={() => setShowAuthorshipModal(true)}
              onOpenCountrySelector={() => setShowCountrySelector(true)}
              isDiscreetMode={isDiscreetMode}
              onToggleDiscreetMode={handleToggleDiscreetMode}
              proximityPreference={proximityPreference}
              onProximityPreferenceChange={setProximityPreference}
              onTriggerHandshake={handleTriggerHandshake}
              onAddListing={handleAddListing}
              onSelectListing={handleTriggerHandshake}
              onOpenAdHub={handleOpenAdHub}
              onOpenCreateListing={() => setShowCreateModal(true)}
              onOpenGuides={() => setShowGuides(true)}
              onOpenTutor={() => setShowTutorModal(true)}
              activeSatelliteChannel={activeSatelliteChannel}
              onActiveSatelliteChannelChange={setActiveSatelliteChannel}
              focusedSatelliteId={focusedSatelliteId}
              focusSatelliteTrigger={focusSatelliteTrigger}
              horizontalIndex={currentPageIndex}
              onHorizontalIndexChange={setCurrentPageIndex}
              verticalLevel={verticalLevel}
              onVerticalLevelChange={setVerticalLevel}
              isClassicMode={isClassicMode}
              onOpenBacheca={() => setViewMode('BACHECA')}
              onToggleClassicMode={() => setIsClassicMode((prev) => !prev)}
              onOpenCarpool={() => setShowCarpoolModal(true)}
              onOpenMeetingPoints={() => setShowMeetingPoints(true)}
              onOpenDriveBackup={() => setShowDriveExport(true)}
              onOpenSettings={() => setShowInterruttoriModal(true)}
              onOpenSearch={() => {}}
              onCycleProximity={() => {
                const next =
                  proximityPreference === 'EVERYWHERE'
                    ? 'COMMUNITY'
                    : proximityPreference === 'COMMUNITY'
                    ? 'NEAR_YOU'
                    : 'EVERYWHERE';
                setProximityPreference(next);
              }}
              proximityLabel={
                proximityPreference === 'NEAR_YOU'
                  ? '≤25km'
                  : proximityPreference === 'COMMUNITY'
                  ? '≤80km'
                  : 'Mondo'
              }
          />
          </div>
        )}
      </main>

      {/* 💡 TUTOR AUTOMATICO: Attivo nelle viste testuali e bacheca, nascosto sul Globo 3D per visuale 100% pulita */}
      {viewMode !== 'GLOBO' && (
        <AutoTutorPill
          currentView={viewMode}
          isClassicMode={isClassicMode}
          isDiscreetMode={isDiscreetMode}
          activeFilter={activeFilter}
          selectedCountry={selectedCountry}
          hasActiveModal={hasActiveModal}
          isEnabled={isAutoTutorActive}
          onToggleEnabled={() => setIsAutoTutorActive((prev) => !prev)}
          onOpenInterruttori={() => setShowInterruttoriModal(true)}
          onOpenTutor={() => setShowTutorModal(true)}
        />
      )}

      {/* CREATE LISTING MODAL */}
      <CreateListingModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onAddListing={handleAddListing}
        currentUser={pioneerUser}
        defaultIntent={activeFilter === 'VENDO' ? 'VENDO' : activeFilter === 'CERCO' ? 'ACQUISTO_CERCO' : 'BARATTO_SCAMBIO'}
        defaultCategory={activeFilter === 'LIBRI' ? 'libri_scuola_cultura' : 'casa_fai_da_te'}
      />

      {/* ASSISTENTE AI DISCRETO */}
      {showAIAssistant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
          <div className="relative w-full max-w-2xl bg-[#070b19] border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-2xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">Assistente AI Discreto</h3>
                  <p className="text-xs text-slate-400">Simply Discreet • Zero tracciamento • Risponde a comando</p>
                </div>
              </div>
              <button
                onClick={() => setShowAIAssistant(false)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto pt-3">
              <DiscreetAIAssistant
                listings={listings}
                guides={guides}
                onNavigate={(target) => {
                  if (target === 'BACHECA') setViewMode('BACHECA');
                  else if (target === 'SALVAVATUTTO') setShowGuides(true);
                  else if (target === 'PI_HUB') setOpenPiHubCount((c) => c + 1);
                  setShowAIAssistant(false);
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* PUNTI D'INCONTRO CERTIFICATI */}
      {showMeetingPoints && (
        <CertifiedMeetingPointsModal
          city={user?.city || "Territorio"}
          onSelectMeetingPoint={(point) => {
            toast.success(`Punto Certificato selezionato: ${point.name} (${point.address})`);
            setShowMeetingPoints(false);
          }}
          onClose={() => setShowMeetingPoints(false)}
        />
      )}

      {/* SALVAVATUTTO — GUIDE PRATICHE */}
      {showGuides && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
          <div className="relative w-full max-w-4xl bg-[#070b19] border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-2xl max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">Guide Pratiche & Riparazioni</h3>
                  <p className="text-xs text-slate-400">Manuali fai-da-te, consigli di riuso e autoproduzione per la comunità</p>
                </div>
              </div>
              <button
                onClick={() => setShowGuides(false)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto pt-3">
              <SalvavatuttoArchive
                guides={guides}
                onAddGuide={(newGuide) => {
                  setGuides((prev) => [newGuide, ...prev]);
                  toast.success("Guida aggiunta a Salvavatutto!");
                }}
                onSelectListingForTrade={(item) => handleTriggerHandshake(item)}
              />
            </div>
          </div>
        </div>
      )}

      {/* GOOGLE DRIVE EXPORT */}
      {showDriveExport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
          <div className="relative w-full max-w-xl bg-[#070b19] border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-2xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-sky-500/20 text-sky-400 border border-sky-500/30">
                  <CloudUpload className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">Google Drive Export</h3>
                  <p className="text-xs text-slate-400">Archiviazione documentale crittografata</p>
                </div>
              </div>
              <button
                onClick={() => setShowDriveExport(false)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto pt-3">
              <DriveExporter
                documentTitle="HAVE2WANT_SPECIFICHE_TECNICHE"
                markdownContent={MASTER_SPEC_DOCUMENT}
              />
            </div>
          </div>
        </div>
      )}

      {/* AD REWARD HUB MODAL */}
      {showAdHub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="relative w-full max-w-md">
            <button
              onClick={() => setShowAdHub(false)}
              className="absolute -top-3 -right-3 z-10 p-2 rounded-full bg-[#070b19] hover:bg-slate-800 text-slate-200 border border-slate-700 shadow-xl cursor-pointer"
            >
              ✕
            </button>
            <AdRewardHub />
          </div>
        </div>
      )}

      {/* LEGAL SHIELD */}
      {showLegalShield && (
        <LegalWelcomeShield onAcceptTerms={() => setShowLegalShield(false)} />
      )}

      {/* AUTHORSHIP & COPYRIGHT CERTIFICATE MODAL */}
      <AuthorshipCertificateModal
        isOpen={showAuthorshipModal}
        onClose={() => setShowAuthorshipModal(false)}
      />

      {/* PI NETWORK VERIFICATION & DIAGNOSTICS MODAL */}
      <PiVerificationModal
        isOpen={showPiVerification}
        onClose={() => setShowPiVerification(false)}
      />

      {/* MODALI EMERGENZE, TRASFERTE E MEMORIA STORICA (Trigger da Vista Classica) */}
      <WorldEmergencyModal
        isOpen={showEmergencyModal}
        onClose={() => setShowEmergencyModal(false)}
        defaultCountryCode={selectedCountry?.code || selectedCountry?.id || 'GLOBAL'}
      />

      <GlobalCarpoolModal
        isOpen={showCarpoolModal}
        onClose={() => setShowCarpoolModal(false)}
        onPublishTripToListing={handlePublishTripToListing}
      />

      {/* SELETTORE TERRITORIALE DINAMICO GLOBALE */}
      <CountrySelectorModal
        isOpen={showCountrySelector}
        onClose={() => setShowCountrySelector(false)}
        selectedCountry={selectedCountry}
        onSelectCountry={handleSelectCountry}
        listingsCountsByCountry={listingsCountsByCountry}
      />

      {/* 🎓 TUTOR UFFICIALE APP (GUIDA PASSO-PASSO) */}
      <AppTutorModal
        isOpen={showTutorModal}
        onClose={() => setShowTutorModal(false)}
        onActionTrigger={(action) => {
          if (action === 'open_create') {
            setShowTutorModal(false);
            setShowCreateModal(true);
          } else if (action === 'open_voice') {
            setShowTutorModal(false);
            handleOpenVoiceChat();
          } else if (action === 'open_carpool') {
            setShowTutorModal(false);
            setShowCarpoolModal(true);
          } else if (action === 'open_meeting') {
            setShowTutorModal(false);
            setShowMeetingPoints(true);
          } else if (action === 'open_legal') {
            setShowTutorModal(false);
            setShowLegalShield(true);
          } else if (action === 'reset_world') {
            setShowTutorModal(false);
            handleResetToWorld();
          }
        }}
      />

      {/* 🎛️ PANNELLO INTERRUTTORI RAPIDI */}
      <InterruttoriRapidiModal
        isOpen={showInterruttoriModal}
        onClose={() => setShowInterruttoriModal(false)}
        isClassicMode={isClassicMode}
        onToggleClassicMode={() => {
          setIsClassicMode((prev) => !prev);
          toast.info(!isClassicMode ? "👓 Modalità Classica Attiva" : "🌐 Modalità 3D Attiva");
        }}
        isDiscreetMode={isDiscreetMode}
        onToggleDiscreetMode={handleToggleDiscreetMode}
        isAutoTutorActive={isAutoTutorActive}
        onToggleAutoTutor={() => {
          setIsAutoTutorActive((prev) => !prev);
          toast.info(!isAutoTutorActive ? "💡 Aiuto Automatico Contestuale Attivato" : "Aiuto Automatico Disattivato");
        }}
        onOpenCreateModal={() => setShowCreateModal(true)}
        onOpenVoiceChat={handleOpenVoiceChat}
        onOpenCarpool={() => setShowCarpoolModal(true)}
        onOpenShops={handleOpenAdModal}
        onOpenTutor={() => setShowTutorModal(true)}
        onOpenLegalShield={() => setShowLegalShield(true)}
        onOpenSafePoints={() => setShowMeetingPoints(true)}
        onResetWorld={handleResetToWorld}
      />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <div className="w-screen h-screen h-[100vh] w-[100vw] overflow-hidden bg-black text-white relative selection:bg-[#00ff66]/30 selection:text-[#00ff66] font-sans antialiased">
          <Have2WantPlusMain />
          <Toaster 
            position="top-right" 
            richColors 
            closeButton 
            theme="dark" 
            duration={5000}
            toastOptions={{
              className: '!text-sm sm:!text-[15px] !font-bold !py-3.5 !px-4 !bg-[#070b14] !border-2 !border-[#00ff66]/70 !shadow-[0_10px_30px_rgba(0,0,0,0.9)] !text-white',
              descriptionClassName: '!text-xs !text-zinc-300',
            }}
          />
        </div>
      </AuthProvider>
    </ThemeProvider>
  );
}
