import { describe, it, expect, beforeEach, vi } from 'vitest';
import { 
  INITIAL_SATELLITES_CATALOG, 
  satelliteEngine, 
  SATELLITE_TO_CHANNEL, 
  CHANNEL_TO_COLOR, 
  SATELLITE_TO_COMPONENT,
  resolveChannelColor,
  resolveSatelliteChannel
} from '@/lib/satelliteModularEngine';
import { vaultGet, vaultSet } from '@/lib/vaultStorage';

// Mock localStorage for satelliteEngine with XOR encoding support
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

const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => { store[key] = value.toString(); },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { store = {}; }
  };
})();

Object.defineProperty(global, 'localStorage', { value: localStorageMock, writable: true });

// Mock btoa/atob for Node.js environment
global.btoa = (str: string) => Buffer.from(str, 'binary').toString('base64');
global.atob = (str: string) => Buffer.from(str, 'base64').toString('binary');

describe('COLLAUDO 1: 11 Satelliti Ufficiali + Globo 3D', () => {
  beforeEach(() => {
    localStorageMock.clear();
    // Reset satelliteEngine state
    (satelliteEngine as any).state = {} as any;
    INITIAL_SATELLITES_CATALOG.forEach((sat) => {
      (satelliteEngine as any).state[sat.id] = sat.isActive;
    });
  });

  it('1.1 Tutti i 11 satelliti ufficiali sono definiti nel catalogo', () => {
    const expectedIds = [
      'MAP_SAT', 'METEO_SAT', 'KM0_SAT', 'GLOBAL_MARKET_SAT', 
      'PI_CHAT_SAT', 'SOCCORSO_SAT', 'DEFIANCE_PULSE_SAT', 
      'ACTIONFLOW_SAT', 'EXTERNAL_MARKET_SAT', 'CREATOR_ADS_SAT', 'PUBLISH_STORE_SAT'
    ];
    
    expect(INITIAL_SATELLITES_CATALOG).toHaveLength(11);
    
    expectedIds.forEach(id => {
      const sat = INITIAL_SATELLITES_CATALOG.find(s => s.id === id);
      expect(sat).toBeDefined();
      expect(sat!.isActive).toBe(true); // Tutti attivi di default
      expect(sat!.noradId).toBeDefined(); // Tutti hanno NORAD ID (reali o logici)
      expect(sat!.officialDesignation).toBeDefined();
      expect(sat!.isPhysicalSpacecraft).toBeDefined();
    });
  });

  it('1.2 Ogni satellite mappa a canale, colore e componente target corretti', () => {
    const expectedMappings: Record<string, { channel: string; color: string; component: string }> = {
      MAP_SAT: { channel: 'MAP', color: '#06b6d4', component: 'MapView3DContainer' },
      METEO_SAT: { channel: 'WEATHER', color: '#38bdf8', component: 'LiveWeatherModal' },
      KM0_SAT: { channel: 'KMZERO', color: '#10b981', component: 'VetrinaKmZero' },
      GLOBAL_MARKET_SAT: { channel: 'SUPERMARKET', color: '#a855f7', component: 'GlobalMarketplaceView' },
      PI_CHAT_SAT: { channel: 'CHAT', color: '#22c55e', component: 'PiChatUnifiedHub' },
      SOCCORSO_SAT: { channel: 'EMERGENCY', color: '#ef4444', component: 'WorldEmergencyModal' },
      DEFIANCE_PULSE_SAT: { channel: 'DEFIANCE_PULSE', color: '#ec4899', component: 'DefiancePulseHub' },
      ACTIONFLOW_SAT: { channel: 'ACTIONFLOW', color: '#8b5cf6', component: 'ActionFlowHubModal' },
      EXTERNAL_MARKET_SAT: { channel: 'EXTERNAL', color: '#f97316', component: 'ExternalListings' },
      CREATOR_ADS_SAT: { channel: 'CREATOR_ADS', color: '#ffd700', component: 'BusinessSponsorModal' },
      PUBLISH_STORE_SAT: { channel: 'PUBLISH_STORE', color: '#8b5cf6', component: 'MerchantDetailModal' },
    };

    INITIAL_SATELLITES_CATALOG.forEach(sat => {
      const expected = expectedMappings[sat.id];
      expect(SATELLITE_TO_CHANNEL[sat.id]).toBe(expected.channel);
      expect(CHANNEL_TO_COLOR[expected.channel]).toBe(expected.color);
      expect(SATELLITE_TO_COMPONENT[sat.id]).toBe(expected.component);
      expect(resolveSatelliteChannel(sat.id)).toBe(expected.channel);
      expect(resolveChannelColor(expected.channel)).toBe(expected.color);
    });
  });

  it('1.5 ogni satellite ha una destinazione reale nella T rovesciata', async () => {
    const fs = await import('node:fs');
    const { fileURLToPath } = await import('node:url');
    const file = fileURLToPath(new URL('../src/components/have2want/MapView3DContainer.jsx', import.meta.url));
    const src = fs.readFileSync(file, 'utf8');
    const startLevel = src.indexOf('const SATELLITE_LEVEL_MAP');
    const startPage = src.indexOf('const SATELLITE_PAGE_MAP');
    const endPage = src.indexOf('};', startPage);
    const routing = src.slice(startLevel, endPage);

    INITIAL_SATELLITES_CATALOG.forEach((sat) => {
      expect(routing.includes(`${sat.id}:`), `${sat.id} non porta a nessuna pagina o livello`).toBe(true);
    });

    // Il pulsante "Apri Canale" dell'ispettore deve passare dalla stessa mappa,
    // altrimenti apre un canale interno inesistente e non succede nulla.
    const launchStart = src.indexOf('onLaunchChannel={');
    const launchBlock = src.slice(launchStart, src.indexOf('onSelectSatellite={', launchStart));
    expect(launchBlock).toContain('SATELLITE_LEVEL_MAP[satId]');
    expect(launchBlock).toContain('SATELLITE_PAGE_MAP[satId]');
  });

  it('1.3 satelliteEngine gestisce stato ON/OFF e preset', () => {
    // Test toggle singolo
    const initialActive = satelliteEngine.getActiveCount();
    expect(initialActive).toBe(11);
    
    satelliteEngine.toggleSatellite('METEO_SAT');
    expect(satelliteEngine.isSatelliteActive('METEO_SAT')).toBe(false);
    expect(satelliteEngine.getActiveCount()).toBe(10);
    
    satelliteEngine.toggleSatellite('METEO_SAT');
    expect(satelliteEngine.isSatelliteActive('METEO_SAT')).toBe(true);
    expect(satelliteEngine.getActiveCount()).toBe(11);
    
    // Test preset SOLO_METEO
    satelliteEngine.applyPreset('SOLO_METEO');
    expect(satelliteEngine.isSatelliteActive('METEO_SAT')).toBe(true);
    INITIAL_SATELLITES_CATALOG.forEach(sat => {
      if (sat.id !== 'METEO_SAT') {
        expect(satelliteEngine.isSatelliteActive(sat.id)).toBe(false);
      }
    });
    
    // Test preset ACCENDI_TUTTI
    satelliteEngine.applyPreset('ACCENDI_TUTTI');
    expect(satelliteEngine.getActiveCount()).toBe(11);
  });

  it('1.4 satelliteEngine persiste stato su localStorage', () => {
    satelliteEngine.toggleSatellite('KM0_SAT');
    expect(satelliteEngine.isSatelliteActive('KM0_SAT')).toBe(false);
    
    // Verifica che vault storage abbia il valore salvato (usando vaultGet per decodificare XOR)
    const stored = vaultGet('h2w_satellites_modular_state_v4');
    expect(stored).toBeDefined();
    const parsed = JSON.parse(stored!);
    expect(parsed.KM0_SAT).toBe(false);
    expect(parsed.METEO_SAT).toBe(true);
  });
});

describe('COLLAUDO 1: Integrazione Globo 3D - canale attivo e fly-to', () => {
  it('1.5 Canali usati in MapView3DContainer hanno colori definiti in CHANNEL_TO_COLOR', () => {
    // Canali usati in MapView3DContainer (da handleCloseSatelliteModal e onOpenSatellite)
    const channelsInMapView = [
      'CHAT', 'EMERGENCY', 'MAP', 'WEATHER', 'ACTIONFLOW', 
      'KMZERO', 'SUPERMARKET', 'EXTERNAL', 'CREATOR_ADS', 'DEFIANCE_PULSE'
    ];
    
    channelsInMapView.forEach(ch => {
      expect(CHANNEL_TO_COLOR[ch]).toBeDefined();
    });
  });
});