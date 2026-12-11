// SATELLITE MODULAR ENGINE – HAVE2WANT PLUS
// Registro centrale e centro di controllo degli 8 satelliti tridimensionali.
// Gestisce l'attivazione/disattivazione autonoma (ON/OFF), le orbite, i preset
// e la persistenza locale/cloud, preservando l'integrità di tutti i servizi esistenti.

export type SatelliteId =
  | 'MAP_SAT'
  | 'METEO_SAT'
  | 'KM0_SAT'
  | 'GLOBAL_MARKET_SAT'
  | 'PI_CHAT_SAT'
  | 'SOCCORSO_SAT'
  | 'DEFIANCE_PULSE_SAT'
  | 'ACTIONFLOW_SAT'
  | 'EXTERNAL_MARKET_SAT'
  | 'CREATOR_ADS_SAT'
  | 'PUBLISH_STORE_SAT'
  | 'STREET_360_SAT'
  | 'COMMUNITY_RESCUE_SAT'
  | 'BUSINESS_ADS_SAT'
  | 'RADAR_SAT'
  | 'RADAR'
  | 'WEBCAM'
  | 'METEO_ROUTE'
  | 'MAP';

export type PresetType =
  | 'ACCENDI_TUTTI'
  | 'SPEGNI_TUTTI'
  | 'SOLO_METEO'
  | 'SOLO_CHAT'
  | 'KM0_METEO'
  | 'SOLO_MERCATI'
  | 'SOLO_TERRITORIO'
  | 'SOLO_CREATOR'
  | 'RIPRISTINA_TUTTI';

export interface SatelliteConfig {
  id: SatelliteId;
  name: string;
  codeName: string;
  category: 'TERRITORIO' | 'METEO' | 'MERCATI' | 'COMUNICAZIONE' | 'COMUNITA' | 'CREATOR' | 'AZIONE';
  icon: string;
  color: string;
  foilColor: number; // Colore lamina termica (oro 0xd4af37, argento 0xe2e8f0, titanio 0x64748b)
  altitudeKm: number;
  orbitMultiplier: number;
  speed: number;
  inclination: number; // Inclinazione orbitale in radianti
  startAngle: number;
  h2wRole: string;
  targetComponent: string;
  isActive: boolean;
  noradId?: number;
  officialDesignation?: string;
  isPhysicalSpacecraft?: boolean;
}

// Configurazione Ingegneristica degli 11 Satelliti Ufficiali
export const INITIAL_SATELLITES_CATALOG: SatelliteConfig[] = [
  {
    id: 'MAP_SAT',
    name: 'Mappa & Navigazione',
    codeName: 'MAPSAT-1',
    category: 'TERRITORIO',
    icon: '🗺️',
    color: '#06b6d4',
    foilColor: 0x18181b,
    altitudeKm: null,
    orbitMultiplier: 1.25,
    speed: 0.0008,
    inclination: 0.60,
    startAngle: 0.90,
    h2wRole: 'Mappa 3D, navigazione GPS, strade e rotte OSRM globali.',
    targetComponent: 'MapView3DContainer',
    isActive: true,
    noradId: null,
    officialDesignation: 'MAPSAT-1',
    isPhysicalSpacecraft: false,
  },
  {
    id: 'METEO_SAT',
    name: 'Meteo & Clima Live',
    codeName: 'METEOSAT-3G',
    category: 'METEO',
    icon: '🌦️',
    color: '#38bdf8',
    foilColor: 0xe2e8f0,
    altitudeKm: 35786,
    orbitMultiplier: 1.66,
    speed: 0.0006,
    inclination: 0.08,
    startAngle: 0.0,
    h2wRole: 'Previsioni climatologiche Open-Meteo per ogni comune e regione',
    targetComponent: 'LiveWeatherModal',
    isActive: true,
    noradId: 54743,
    officialDesignation: 'METEOSAT-3G',
    isPhysicalSpacecraft: true,
  },
  {
    id: 'KM0_SAT',
    name: 'Produttori a Km 0',
    codeName: 'SENTINEL-2 (ESA)',
    category: 'TERRITORIO',
    icon: '🌾',
    color: '#10b981',
    foilColor: 0xd4af37,
    altitudeKm: 786,
    orbitMultiplier: 1.20,
    speed: 0.0011,
    inclination: 1.35,
    startAngle: 0.785,
    h2wRole: 'Botteghe locali, agricoltori e filiera corta a chilometro zero',
    targetComponent: 'VetrinaKmZero',
    isActive: true,
    noradId: 40697,
    officialDesignation: 'SENTINEL-2 (ESA)',
    isPhysicalSpacecraft: true,
  },
  {
    id: 'GLOBAL_MARKET_SAT',
    name: 'Marketplace Globale',
    codeName: 'TELSTAR 19V',
    category: 'MERCATI',
    icon: '🌐',
    color: '#a855f7',
    foilColor: 0xd4af37,
    altitudeKm: 35786,
    orbitMultiplier: 1.60,
    speed: 0.00065,
    inclination: 0.22,
    startAngle: 3.141,
    h2wRole: 'Supermarket mondiale con prezzi in valuta locale e conversione Pi Network reale',
    targetComponent: 'GlobalMarketplaceView',
    isActive: true,
    noradId: 43562,
    officialDesignation: 'TELSTAR 19V',
    isPhysicalSpacecraft: true,
  },
  {
    id: 'PI_CHAT_SAT',
    name: 'Chat Vocale & Video',
    codeName: 'STARLINK-COMM',
    category: 'COMUNICAZIONE',
    icon: '🎙️',
    color: '#22c55e',
    foilColor: 0x18181b,
    altitudeKm: 550,
    orbitMultiplier: 1.22,
    speed: 0.0010,
    inclination: -0.92,
    startAngle: 2.356,
    h2wRole: 'Messaggistica discreta, note vocali da microfono e videochiamata diretta',
    targetComponent: 'PiChatUnifiedHub',
    isActive: true,
    noradId: 49143,
    officialDesignation: 'STARLINK-COMM',
    isPhysicalSpacecraft: true,
  },
  {
    id: 'SOCCORSO_SAT',
    name: 'Soccorso & Emergenze',
    codeName: 'COSPAS-SARSAT',
    category: 'COMUNITA',
    icon: '🤝',
    color: '#ef4444',
    foilColor: 0xe2e8f0,
    altitudeKm: 19000,
    orbitMultiplier: 1.52,
    speed: 0.0007,
    inclination: 1.10,
    startAngle: 4.712,
    h2wRole: 'Numeri di emergenza civica mondiali, carpooling solidale e mutuo aiuto',
    targetComponent: 'WorldEmergencyModal',
    isActive: true,
    noradId: 43566,
    officialDesignation: 'COSPAS-SARSAT',
    isPhysicalSpacecraft: true,
  },
  {
    id: 'DEFIANCE_PULSE_SAT',
    name: 'Defiance Pulse',
    codeName: 'DEFIANCE-PULSE',
    category: 'CREATOR',
    icon: '🎬',
    color: '#ec4899',
    foilColor: 0x18181b,
    altitudeKm: null,
    orbitMultiplier: 1.30,
    speed: 0.0009,
    inclination: 0.80,
    startAngle: 1.20,
    h2wRole: 'Video creator, Defiance Pulse Hub, contenuti AI e creator.',
    targetComponent: 'DefiancePulseHub',
    isActive: true,
    noradId: null,
    officialDesignation: 'DEFIANCE-PULSE',
    isPhysicalSpacecraft: false,
  },
  {
    id: 'ACTIONFLOW_SAT',
    name: 'ActionFlow Hub',
    codeName: 'ACTIONFLOW-1',
    category: 'AZIONE',
    icon: '⚡',
    color: '#8b5cf6',
    foilColor: 0x18181b,
    altitudeKm: null,
    orbitMultiplier: 1.35,
    speed: 0.0010,
    inclination: -0.50,
    startAngle: 2.10,
    h2wRole: 'Airdrop verificati, campagne ufficiali, ActionFlow Hub.',
    targetComponent: 'ActionFlowHubModal',
    isActive: true,
    noradId: null,
    officialDesignation: 'ACTIONFLOW-1',
    isPhysicalSpacecraft: false,
  },
  {
    id: 'EXTERNAL_MARKET_SAT',
    name: 'Marketplace Esterni',
    codeName: 'GATEWAY-RELAIS',
    category: 'MERCATI',
    icon: '🛒',
    color: '#f97316',
    foilColor: 0xd4af37,
    altitudeKm: null,
    orbitMultiplier: 1.44,
    speed: 0.00075,
    inclination: -0.62,
    startAngle: 3.927,
    h2wRole: 'Articoli da canali esterni (Amazon, eBay, AliExpress) con guadagno per l\'app',
    targetComponent: 'ExternalListings',
    isActive: true,
    noradId: null,
    officialDesignation: 'GATEWAY-RELAIS',
    isPhysicalSpacecraft: false,
  },
  {
    id: 'CREATOR_ADS_SAT',
    name: 'Pubblicità Creator',
    codeName: 'CREATOR-ADS-1',
    category: 'CREATOR',
    icon: '🎨',
    color: '#ffd700',
    foilColor: 0x18181b,
    altitudeKm: null,
    orbitMultiplier: 1.28,
    speed: 0.00085,
    inclination: 0.40,
    startAngle: 5.00,
    h2wRole: 'Spazi pubblicitari per creator e contenuti sponsorizzati.',
    targetComponent: 'CreativeStudio',
    isActive: true,
    noradId: null,
    officialDesignation: 'CREATOR-ADS-1',
    isPhysicalSpacecraft: false,
  },
  {
    id: 'PUBLISH_STORE_SAT',
    name: 'Pubblicazione Vetrina',
    codeName: 'PUBLISH-STORE-1',
    category: 'TERRITORIO',
    icon: '🏪',
    color: '#8b5cf6',
    officialDesignation: 'PUBLISH-STORE-1',
    foilColor: 0xd4af37,
    altitudeKm: null,
    orbitMultiplier: 1.32,
    speed: 0.00088,
    inclination: -0.30,
    startAngle: 5.80,
    h2wRole: 'Pubblicazione e gestione vetrine esercenti, Quota X (0.15).',
    targetComponent: 'BusinessSponsorModal',
    isActive: true,
    noradId: null,
    isPhysicalSpacecraft: false,
  },
];

const STORAGE_KEY = 'h2w_satellites_modular_state_v4';
const VAULT_KEY = 'h2w_vault_seed';

function xorEncode(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    out += String.fromCharCode(raw.charCodeAt(i) ^ VAULT_KEY.charCodeAt(i % VAULT_KEY.length));
  }
  return btoa(out);
}

function xorDecode(enc: string): string | null {
  try {
    const raw = atob(enc);
    let out = '';
    for (let i = 0; i < raw.length; i++) {
      out += String.fromCharCode(raw.charCodeAt(i) ^ VAULT_KEY.charCodeAt(i % VAULT_KEY.length));
    }
    return out;
  } catch {
    return null;
  }
}

class SatelliteModularEngine {
  private state: Record<SatelliteId, boolean>;
  private listeners: Set<(state: Record<SatelliteId, boolean>) => void> = new Set();

  constructor() {
    this.state = this.loadState();
  }

  private loadState(): Record<SatelliteId, boolean> {
    const defaultState: Record<SatelliteId, boolean> = {} as any;
    INITIAL_SATELLITES_CATALOG.forEach((sat) => {
      defaultState[sat.id] = sat.isActive;
    });

    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
          const decoded = xorDecode(stored);
          if (decoded) {
            const parsed = JSON.parse(decoded);
            INITIAL_SATELLITES_CATALOG.forEach((sat) => {
              if (typeof parsed[sat.id] === 'boolean') {
                defaultState[sat.id] = parsed[sat.id];
              }
            });
          }
        }
      } catch (err) {
        console.warn('Impossibile caricare stato satelliti da localStorage:', err);
      }
    }
    return defaultState;
  }

  private saveState() {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, xorEncode(JSON.stringify(this.state)));
      } catch (err) {
        console.warn('Impossibile salvare stato satelliti su localStorage:', err);
      }
    }
    this.notify();
  }

  private notify() {
    this.listeners.forEach((listener) => {
      try {
        listener({ ...this.state });
      } catch (err) {
        console.error('Errore listener satellite:', err);
      }
    });
  }

  public isSatelliteActive(id: SatelliteId): boolean {
    return Boolean(this.state[id]);
  }

  public getActiveCount(): number {
    return Object.values(this.state).filter(Boolean).length;
  }

  public getTotalCount(): number {
    return INITIAL_SATELLITES_CATALOG.length;
  }

  public getAllSatellites(): (SatelliteConfig & { isActive: boolean })[] {
    return INITIAL_SATELLITES_CATALOG.map((sat) => ({
      ...sat,
      isActive: Boolean(this.state[sat.id]),
    }));
  }

  public getActiveSatellites(): SatelliteConfig[] {
    return INITIAL_SATELLITES_CATALOG.filter((sat) => Boolean(this.state[sat.id]));
  }

  public toggleSatellite(id: SatelliteId): boolean {
    const current = Boolean(this.state[id]);
    this.state[id] = !current;
    this.saveState();
    return this.state[id];
  }

  public setSatelliteActive(id: SatelliteId, active: boolean) {
    if (this.state[id] !== active) {
      this.state[id] = active;
      this.saveState();
    }
  }

  // Applicazione dei Sette Preset Concordati
  public applyPreset(preset: PresetType) {
    const newState: Record<SatelliteId, boolean> = {} as any;

    switch (preset) {
      case 'ACCENDI_TUTTI':
      case 'RIPRISTINA_TUTTI':
        INITIAL_SATELLITES_CATALOG.forEach((sat) => {
          newState[sat.id] = true;
        });
        break;

      case 'SPEGNI_TUTTI':
        INITIAL_SATELLITES_CATALOG.forEach((sat) => {
          newState[sat.id] = false;
        });
        break;

      case 'SOLO_METEO':
        INITIAL_SATELLITES_CATALOG.forEach((sat) => {
          newState[sat.id] = sat.id === 'METEO_SAT';
        });
        break;

      case 'SOLO_CHAT':
        INITIAL_SATELLITES_CATALOG.forEach((sat) => {
          newState[sat.id] = sat.id === 'PI_CHAT_SAT';
        });
        break;

      case 'KM0_METEO':
        INITIAL_SATELLITES_CATALOG.forEach((sat) => {
          newState[sat.id] = sat.id === 'KM0_SAT' || sat.id === 'METEO_SAT';
        });
        break;

      case 'SOLO_MERCATI':
        INITIAL_SATELLITES_CATALOG.forEach((sat) => {
          newState[sat.id] =
            sat.id === 'GLOBAL_MARKET_SAT' ||
            sat.id === 'EXTERNAL_MARKET_SAT';
        });
        break;

      case 'SOLO_TERRITORIO':
        INITIAL_SATELLITES_CATALOG.forEach((sat) => {
          newState[sat.id] =
            sat.id === 'KM0_SAT' ||
            sat.id === 'MAP_SAT' ||
            sat.id === 'PUBLISH_STORE_SAT' ||
            sat.id === 'CREATOR_ADS_SAT';
        });
        break;

      case 'SOLO_CREATOR':
        INITIAL_SATELLITES_CATALOG.forEach((sat) => {
          newState[sat.id] =
            sat.id === 'DEFIANCE_PULSE_SAT' ||
            sat.id === 'ACTIONFLOW_SAT' ||
            sat.id === 'CREATOR_ADS_SAT' ||
            sat.id === 'PI_CHAT_SAT';
        });
        break;

      default:
        return;
    }

    this.state = newState;
    this.saveState();
  }

  public subscribe(listener: (state: Record<SatelliteId, boolean>) => void): () => void {
    this.listeners.add(listener);
    listener({ ...this.state });
    return () => {
      this.listeners.delete(listener);
    };
  }
}

// Istanza Singleton del Motore Modulare
export const satelliteEngine = new SatelliteModularEngine();

// Mappatura satellite -> canale territoriale (per integrazione con moduli AI Studio)
export const SATELLITE_TO_CHANNEL: Record<string, string> = {
  MAP_SAT: 'MAP',
  METEO_SAT: 'WEATHER',
  KM0_SAT: 'KMZERO',
  GLOBAL_MARKET_SAT: 'SUPERMARKET',
  PI_CHAT_SAT: 'CHAT',
  SOCCORSO_SAT: 'EMERGENCY',
  DEFIANCE_PULSE_SAT: 'DEFIANCE_PULSE',
  ACTIONFLOW_SAT: 'ACTIONFLOW',
  EXTERNAL_MARKET_SAT: 'EXTERNAL',
  CREATOR_ADS_SAT: 'CREATOR_ADS',
  PUBLISH_STORE_SAT: 'PUBLISH_STORE',
  STREET_360_SAT: 'STRADARIO',
  COMMUNITY_RESCUE_SAT: 'COMUNITA',
  BUSINESS_ADS_SAT: 'BUSINESS_ADS',
  RADAR_SAT: 'RADAR',
  RADAR: 'RADAR',
  WEBCAM: 'WEBCAM',
  METEO_ROUTE: 'METEO_ROUTE',
  MAP: 'MAP',
};

// Mappatura satellite -> componente React target
export const SATELLITE_TO_COMPONENT: Record<string, string> = {
  MAP_SAT: 'MapView3DContainer',
  METEO_SAT: 'LiveWeatherModal',
  KM0_SAT: 'VetrinaKmZero',
  GLOBAL_MARKET_SAT: 'GlobalMarketplaceView',
  PI_CHAT_SAT: 'PiChatUnifiedHub',
  SOCCORSO_SAT: 'WorldEmergencyModal',
  DEFIANCE_PULSE_SAT: 'DefiancePulseHub',
  ACTIONFLOW_SAT: 'ActionFlowHubModal',
  EXTERNAL_MARKET_SAT: 'ExternalListings',
  CREATOR_ADS_SAT: 'BusinessSponsorModal',
  PUBLISH_STORE_SAT: 'MerchantDetailModal',
  STREET_360_SAT: 'StreetView360Modal',
  COMMUNITY_RESCUE_SAT: 'WorldEmergencyModal',
  BUSINESS_ADS_SAT: 'BusinessSponsorModal',
  RADAR_SAT: 'OrbitalSatellitesHub',
  RADAR: 'OrbitalSatellitesHub',
  WEBCAM: 'LiveWebcamsModal',
  METEO_ROUTE: 'MeteoNavigazioneModal',
  MAP: 'MapView3DContainer',
};

// Mappatura canale -> colore (per UI globo e indicatori)
export const CHANNEL_TO_COLOR: Record<string, string> = {
  MAP: '#06b6d4',
  WEATHER: '#38bdf8',
  KMZERO: '#10b981',
  SUPERMARKET: '#a855f7',
  CHAT: '#22c55e',
  EMERGENCY: '#ef4444',
  DEFIANCE_PULSE: '#ec4899',
  ACTIONFLOW: '#8b5cf6',
  EXTERNAL: '#f97316',
  CREATOR_ADS: '#ffd700',
  PUBLISH_STORE: '#8b5cf6',
};

/**
 * Risolve il colore associato a un canale.
 */
export function resolveChannelColor(channel: string): string {
  return CHANNEL_TO_COLOR[channel] ?? '#06b6d4';
}

/**
 * Risolve il canale territoriale associato a un satellite.
 */
export function resolveSatelliteChannel(id: SatelliteId): string {
  return SATELLITE_TO_CHANNEL[id] ?? 'default';
}

