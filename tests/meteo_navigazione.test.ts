import { describe, it, expect, vi, beforeEach } from 'vitest';
import { calculateRealRoute } from '../src/lib/routingService';
import {
  getRealtimeWeather,
  getSnowGridSnapshots,
  buildSnowSampleGrid,
} from '../src/lib/weatherService';

describe('MeteoNavigazioneModal — Meteo Lungo Percorso', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('calculateRealRoute calcola percorso OSRM con passi in italiano', async () => {
    const mockOsrm = {
      code: 'Ok',
      routes: [{
        geometry: { coordinates: [[12.5, 41.9], [12.6, 42.0]] },
        distance: 15000,
        duration: 1200,
        legs: [{ steps: [{ maneuver: { type: 'depart' }, name: 'Via Test', distance: 5000, duration: 400 }] }],
      }],
    };

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => mockOsrm,
    } as unknown as Response);

    const route = await calculateRealRoute(41.9, 12.5, 42.0, 12.6, 'driving');
    expect(route).not.toBeNull();
    expect(route?.totalDistanceKm).toBeCloseTo(15, 1);
    expect(route?.totalDurationMinutes).toBeGreaterThan(0);
  });

  it('getRealtimeWeather restituisce null se rete non disponibile', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Network error'));
    const weather = await getRealtimeWeather(41.9, 12.5);
    expect(weather).toBeNull();
  });

  it('getRealtimeWeather legge il proxy MET Norway e completa neve e raffiche con Open-Meteo', async () => {
    const metnoPayload = {
      temperature: 2,
      symbolCode: 'snow',
      isDay: true,
      windDirectionDeg: 180,
      windSpeedKmh: 25,
      precipitationMm: 4,
      precipitationType: 'snow',
      humidity: 85,
      pressure: 1008,
      cloudCover: 90,
      timeseries: [
        {
          time: '2026-01-01T10:00:00Z',
          temperature: 2,
          precipitation: 2.5,
          probabilityOfPrecipitation: 80,
          windSpeed: 6.9,
          windDirectionDeg: 180,
          cloudCover: 90,
          symbolCode: 'snow',
        },
      ],
    };
    const openMeteoPayload = {
      current: { snowfall: 2.5, snow_depth: 0.15, wind_gusts_10m: 45 },
      hourly: { freezing_level_height: [1450] },
    };

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: any) => {
      const url = String(input);
      const body = url.includes('/api/weather/metno') ? metnoPayload : openMeteoPayload;
      return { ok: true, json: async () => body } as unknown as Response;
    });

    const weather = await getRealtimeWeather(45.0, 7.0);
    expect(weather).not.toBeNull();
    expect(weather?.temperature).toBe(2);
    expect(weather?.windDirection).toBe('Sud (S)');
    expect(weather?.freezingLevelMeters).toBe(1450);
    expect(weather?.snowDepthCm).toBe(15);
    expect(weather?.windGusts).toBe(45);
    expect(fetchSpy.mock.calls.some(([url]) => String(url).includes('/api/weather/metno'))).toBe(true);
    expect(fetchSpy.mock.calls.some(([url]) => String(url).includes('open-meteo.com'))).toBe(true);
  });

  it('detectUserIpGeo rileva il Paese e le coordinate da /api/geo/ip senza forzare Roma', async () => {
    const { detectUserIpGeo } = await import('../src/lib/ipGeoService');
    const mockGeo = {
      detected: true,
      countryCode: 'FR',
      countryName: 'Francia',
      city: 'Parigi',
      lat: 48.8566,
      lng: 2.3522,
      timezone: 'Europe/Paris',
      source: 'ip_test',
    };

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => mockGeo,
    } as unknown as Response);

    const geo = await detectUserIpGeo();
    expect(geo).not.toBeNull();
    expect(geo?.countryCode).toBe('FR');
    expect(geo?.city).toBe('Parigi');
    expect(geo?.lat).toBeCloseTo(48.8566, 2);
  });

  it('MeteoMapView è definito e si istanzia correttamente', async () => {
    const MeteoMapViewModule = await import('../src/components/have2want/MeteoMapView');
    const MeteoMapView = MeteoMapViewModule.default;
    expect(MeteoMapView).toBeDefined();
    expect(typeof MeteoMapView).toBe('function');
  });
});
describe('Livello neve — griglia di campionamento', () => {
  it('costruisce punti dentro i limiti richiesti e rispetta il tetto massimo', () => {
    const grid = buildSnowSampleGrid({ west: 10, south: 44, east: 11, north: 45 }, 42);
    expect(grid.length).toBeGreaterThan(0);
    expect(grid.length).toBeLessThanOrEqual(42);
    for (const point of grid) {
      expect(point.lat).toBeGreaterThanOrEqual(44);
      expect(point.lat).toBeLessThanOrEqual(45);
      expect(point.lng).toBeGreaterThanOrEqual(10);
      expect(point.lng).toBeLessThanOrEqual(11);
    }
  });

  it('restituisce vuoto su limiti invalidi invece di generare punti fuori mappa', () => {
    expect(buildSnowSampleGrid(null)).toEqual([]);
    expect(buildSnowSampleGrid({ west: 11, south: 44, east: 10, north: 45 })).toEqual([]);
    expect(buildSnowSampleGrid({ west: 10, south: 45, east: 11, north: 44 })).toEqual([]);
  });
});

describe('MeteoMapView — Livello Neve', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('buildSnowSampleGrid genera una griglia dentro i limiti della cartina', () => {
    const points = buildSnowSampleGrid({ west: 6, south: 36, east: 18, north: 47 });

    expect(points.length).toBeGreaterThan(0);
    expect(points.length).toBeLessThanOrEqual(42);
    for (const point of points) {
      expect(point.lat).toBeGreaterThan(36);
      expect(point.lat).toBeLessThan(47);
      expect(point.lng).toBeGreaterThan(6);
      expect(point.lng).toBeLessThan(18);
    }
  });

  it('buildSnowSampleGrid ignora limiti assenti o invertiti', () => {
    expect(buildSnowSampleGrid(null)).toEqual([]);
    expect(buildSnowSampleGrid({ west: 10, south: 40, east: 5, north: 45 })).toEqual([]);
  });

  it('getSnowGridSnapshots tiene solo i punti con neve reale e calcola l intensità', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => [
        { current: { temperature_2m: -1, snowfall: 2.5, snow_depth: 0.15, weather_code: 71 } },
        { current: { temperature_2m: 12, snowfall: 0, snow_depth: 0, weather_code: 0 } },
      ],
    } as unknown as Response);

    const snapshots = await getSnowGridSnapshots([
      { lat: 46.41, lng: 10.11 },
      { lat: 46.42, lng: 10.12 },
    ]);

    expect(snapshots).toHaveLength(1);
    expect(snapshots[0].snowDepthCm).toBe(15);
    expect(snapshots[0].snowfallCm).toBe(2.5);
    expect(snapshots[0].temperature).toBe(-1);
    expect(snapshots[0].intensity).toBeGreaterThan(0.5);
  });

  it('getSnowGridSnapshots restituisce lista vuota se la rete non risponde', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Network error'));

    const snapshots = await getSnowGridSnapshots([{ lat: 45.13, lng: 7.21 }]);
    expect(snapshots).toEqual([]);
  });
});
