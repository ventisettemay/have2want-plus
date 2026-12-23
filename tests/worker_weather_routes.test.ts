import { describe, it, expect, vi, afterEach } from 'vitest';
import { handleWorkerRequest } from '../worker';

const BASE = 'https://urbano3d.example';

const metnoUpstream = {
  properties: {
    timeseries: [
      {
        time: '2026-12-23T18:00:00Z',
        data: {
          instant: {
            details: {
              air_temperature: 0.8,
              wind_speed: 10,
              wind_from_direction: 200.4,
              relative_humidity: 88.4,
              air_pressure_at_sea_level: 1012.6,
              cloud_area_fraction: 91.6,
            },
          },
          next_1_hours: {
            summary: { symbol_code: 'snow' },
            details: { precipitation_amount: 1.2, probability_of_precipitation: 70 },
          },
        },
      },
      {
        time: '2026-12-23T19:00:00Z',
        data: {
          instant: { details: { air_temperature: 1.4 } },
          next_6_hours: { summary: { symbol_code: 'lightsnow' }, details: { precipitation_amount: 0.4 } },
        },
      },
    ],
  },
};

function jsonUpstream(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function stubFetch(handler: (input: any) => Response | Promise<Response>) {
  const spy = vi.fn(handler);
  vi.stubGlobal('fetch', spy);
  return spy;
}

describe('Worker — rotte meteo server-side su Cloudflare', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('metno rifiuta coordinate non valide', async () => {
    const res = await handleWorkerRequest(new Request(`${BASE}/api/weather/metno?lat=999&lng=9`));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain('Coordinate');
  });

  it('metno restituisce il payload normalizzato da MET Norway', async () => {
    const spy = stubFetch(() => jsonUpstream(metnoUpstream));

    const res = await handleWorkerRequest(
      new Request(`${BASE}/api/weather/metno?lat=45.46421&lng=9.19001`)
    );
    expect(res.status).toBe(200);

    const body: any = await res.json();
    expect(body.temperature).toBe(0.8);
    expect(body.windSpeedKmh).toBe(36);
    expect(body.windDirectionDeg).toBe(200);
    expect(body.humidity).toBe(88);
    expect(body.pressure).toBe(1013);
    expect(body.cloudCover).toBe(92);
    expect(body.precipitationMm).toBe(1.2);
    expect(body.precipitationProbability).toBe(70);
    expect(body.precipitationType).toBe('snow');
    expect(body.symbolCode).toBe('snow');
    expect(body.isDay).toBe(true);
    expect(body.timeseries).toHaveLength(2);
    expect(body.coordinates).toEqual({ lat: 45.4642, lng: 9.19 });

    const calledUrl = String(spy.mock.calls[0][0]);
    expect(calledUrl).toContain('api.met.no/weatherapi/locationforecast/2.0/compact');
    expect(calledUrl).toContain('lat=45.4642');
  });

  it('metno propaga lo stato di errore upstream senza inventare dati', async () => {
    stubFetch(() => new Response('rate limited', { status: 429 }));

    const res = await handleWorkerRequest(new Request(`${BASE}/api/weather/metno?lat=45.46&lng=9.19`));
    expect(res.status).toBe(429);
    expect((await res.json()).error).toContain('429');
  });

  it('metno-ocean traduce il 422 di MET Norway in entroterra coperto', async () => {
    stubFetch(() => new Response('', { status: 422 }));

    const res = await handleWorkerRequest(
      new Request(`${BASE}/api/weather/metno-ocean?lat=45.4642&lng=9.19`)
    );
    expect(res.status).toBe(200);

    const body: any = await res.json();
    expect(body.isCoastal).toBe(false);
    expect(body.waveHeightMeters).toBeNull();
    expect(body.seaState.label).toBe('Entroterra / Fuori griglia marina');
  });

  it('metno-ocean calcola lo stato del mare da onde e temperatura acqua', async () => {
    stubFetch(() =>
      jsonUpstream({
        properties: {
          timeseries: [
            {
              data: {
                instant: {
                  details: {
                    sea_surface_wave_height: 1.37,
                    sea_surface_wave_from_direction: 210.6,
                    sea_water_temperature: 16.44,
                  },
                },
              },
            },
          ],
        },
      })
    );

    const res = await handleWorkerRequest(
      new Request(`${BASE}/api/weather/metno-ocean?lat=44.1&lng=9.4`)
    );
    const body: any = await res.json();
    expect(body.isCoastal).toBe(true);
    expect(body.waveHeightMeters).toBe(1.37);
    expect(body.waveDirectionDeg).toBe(211);
    expect(body.seaWaterTemperature).toBe(16.4);
    expect(body.seaState.badge).toBe('Forza 4');
  });

  it('dwd-radar restituisce 8 frame con nowcast finale', async () => {
    const res = await handleWorkerRequest(new Request(`${BASE}/api/weather/dwd-radar`));
    expect(res.status).toBe(200);

    const body: any = await res.json();
    expect(body.frames).toHaveLength(8);
    expect(body.frames[6].label).toBe('Adesso');
    expect(body.frames[7].isNowcast).toBe(true);
    expect(body.wmsBaseUrl).toContain('maps.dwd.de');
  });

  it('dwd-radar/tile rifiuta bbox non valido', async () => {
    const res = await handleWorkerRequest(
      new Request(`${BASE}/api/weather/dwd-radar/tile?bbox=1,2,3`)
    );
    expect(res.status).toBe(400);
  });

  it('dwd-radar/tile non passa XML di errore al browser: restituisce PNG trasparente', async () => {
    stubFetch(
      () =>
        new Response('<ServiceExceptionReport/>', {
          status: 200,
          headers: { 'Content-Type': 'text/xml' },
        })
    );

    const res = await handleWorkerRequest(
      new Request(`${BASE}/api/weather/dwd-radar/tile?bbox=1,2,3,4&width=256&height=256`)
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('image/png');

    const bytes = new Uint8Array(await res.arrayBuffer());
    expect(bytes[0]).toBe(0x89);
    expect(bytes[1]).toBe(0x50);
    expect(bytes[2]).toBe(0x4e);
    expect(bytes[3]).toBe(0x47);
  });

  it('dwd-radar/tile inoltra il PNG valido di DWD', async () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
    stubFetch(() => new Response(png, { status: 200, headers: { 'Content-Type': 'image/png' } }));

    const res = await handleWorkerRequest(
      new Request(`${BASE}/api/weather/dwd-radar/tile?bbox=1,2,3,4&layers=dwd:RADOLAN-RY`)
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('image/png');
    expect(new Uint8Array(await res.arrayBuffer())).toHaveLength(png.length);
  });

  it('metalerts filtra per geometria e restituisce solo le allerte che coprono il punto', async () => {
    stubFetch(() =>
      jsonUpstream({
        features: [
          {
            id: 'alert-milano',
            properties: { event: 'Wind', severity: 'Moderate', area: 'Lombardia' },
            when: { interval: ['2026-12-23T18:00:00Z', '2026-12-24T06:00:00Z'] },
            geometry: {
              type: 'Polygon',
              coordinates: [
                [
                  [9.0, 45.3],
                  [9.4, 45.3],
                  [9.4, 45.6],
                  [9.0, 45.6],
                  [9.0, 45.3],
                ],
              ],
            },
          },
          {
            id: 'alert-nord',
            properties: { event: 'Snow', severity: 'Severe', area: 'Troms' },
            geometry: {
              type: 'Polygon',
              coordinates: [
                [
                  [18.0, 69.0],
                  [19.0, 69.0],
                  [19.0, 70.0],
                  [18.0, 70.0],
                  [18.0, 69.0],
                ],
              ],
            },
          },
        ],
      })
    );

    const res = await handleWorkerRequest(
      new Request(`${BASE}/api/weather/metalerts?lat=45.46&lng=9.19&radiusKm=50`)
    );
    expect(res.status).toBe(200);

    const body: any = await res.json();
    expect(body.totalActive).toBe(2);
    expect(body.filtered).toBe(true);
    expect(body.alerts).toHaveLength(1);
    expect(body.alerts[0].id).toBe('alert-milano');
    expect(body.alerts[0].event).toBe('Wind');
    expect(body.alerts[0].lat).toBeCloseTo(45.42, 2);
  });

  it('metalerts senza coordinate restituisce le allerte attive non filtrate', async () => {
    stubFetch(() => jsonUpstream({ features: [{ id: 'a1', properties: { event: 'Rain' } }] }));

    const res = await handleWorkerRequest(new Request(`${BASE}/api/weather/metalerts`));
    const body: any = await res.json();
    expect(body.filtered).toBe(false);
    expect(body.alerts).toHaveLength(1);
  });
});
