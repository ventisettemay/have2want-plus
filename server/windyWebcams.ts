// Windy Webcams API v3 proxy shared by Express and Cloudflare Worker.
// The function never invents webcam images: if the server key is missing it
// returns a configured:false payload that the UI can render honestly.

export interface WindyWebcamsEnv {
  WINDY_WEBCAMS_API_KEY?: string;
}

export interface WindyWebcamsQuery {
  lat: number;
  lng: number;
  radiusKm?: number;
  limit?: number;
  lang?: string;
}

export interface WindyWebcam {
  id: string;
  title: string;
  status: string;
  lat: number;
  lng: number;
  city: string;
  region: string;
  country: string;
  previewImageUrl: string;
  playerUrl: string | null;
  windyPageUrl: string;
  lastUpdatedIso: string | null;
}

export interface WindyWebcamsResult {
  status: number;
  body: {
    configured: boolean;
    source: 'windy';
    webcams: WindyWebcam[];
    message?: string;
  };
  cacheSeconds: number;
}

export async function fetchWindyWebcams(
  env: WindyWebcamsEnv,
  query: WindyWebcamsQuery,
  fetchImpl: typeof fetch = globalThis.fetch
): Promise<WindyWebcamsResult> {
  const lat = Number(query.lat);
  const lng = Number(query.lng);
  const radius = Number.isFinite(Number(query.radiusKm))
    ? Math.min(250, Math.max(1, Number(query.radiusKm)))
    : 50;
  const limit = Number.isFinite(Number(query.limit))
    ? Math.min(50, Math.max(1, Number(query.limit)))
    : 50;

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return {
      status: 400,
      body: {
        configured: false,
        source: 'windy',
        webcams: [],
        message: 'Coordinate non valide per la ricerca webcam.',
      },
      cacheSeconds: 0,
    };
  }

  const apiKey = typeof env.WINDY_WEBCAMS_API_KEY === 'string'
    ? env.WINDY_WEBCAMS_API_KEY.trim()
    : '';

  if (!apiKey) {
    return {
      status: 200,
      body: {
        configured: false,
        source: 'windy',
        webcams: [],
        message:
          'WINDY_WEBCAMS_API_KEY non configurata. Imposta il secret lato server per abilitare le webcam live.',
      },
      cacheSeconds: 0,
    };
  }

  const upstreamUrl = new URL('https://api.windy.com/webcams/api/v3/webcams');
  upstreamUrl.searchParams.set('nearby', `${lat},${lng},${radius}`);
  upstreamUrl.searchParams.set('limit', String(limit));
  upstreamUrl.searchParams.set('include', 'images,location,player,urls');
  upstreamUrl.searchParams.set('lang', query.lang || 'en');

  try {
    const upstream = await fetchImpl(upstreamUrl.toString(), {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'x-windy-api-key': apiKey,
      },
      redirect: 'error',
    });

    if (!upstream.ok) {
      const authFailure = upstream.status === 401 || upstream.status === 403;
      return {
        status: 200,
        body: {
          configured: !authFailure,
          source: 'windy',
          webcams: [],
          message: authFailure
            ? `Chiave Windy non valida o non autorizzata (HTTP ${upstream.status}).`
            : `Servizio webcam Windy temporaneamente non disponibile (HTTP ${upstream.status}).`,
        },
        cacheSeconds: 0,
      };
    }

    const payload: any = await upstream.json();
    const rawWebcams = Array.isArray(payload?.webcams) ? payload.webcams : [];
    const webcams: WindyWebcam[] = rawWebcams
      .filter((w: any) => w && w.status === 'active')
      .map((w: any) => {
        const location = w.location || {};
        const currentImage = w.images?.current || {};
        return {
          id: String(w.webcamId ?? ''),
          title: String(w.title ?? 'Webcam'),
          status: String(w.status ?? 'active'),
          lat: Number(location.latitude),
          lng: Number(location.longitude),
          city: String(location.city ?? ''),
          region: String(location.region ?? ''),
          country: String(location.country ?? ''),
          previewImageUrl: String(currentImage.preview || currentImage.thumbnail || ''),
          playerUrl: w.player?.live ? String(w.player.live) : null,
          windyPageUrl: w.urls?.detail
            ? String(w.urls.detail)
            : `https://www.windy.com/webcams/${w.webcamId}`,
          lastUpdatedIso: w.lastUpdatedOn ? String(w.lastUpdatedOn) : null,
        };
      })
      .filter(
        (w: WindyWebcam) =>
          w.id &&
          w.previewImageUrl &&
          Number.isFinite(w.lat) &&
          Number.isFinite(w.lng) &&
          w.lat >= -90 &&
          w.lat <= 90 &&
          w.lng >= -180 &&
          w.lng <= 180
      );

    return {
      status: 200,
      body: {
        configured: true,
        source: 'windy',
        webcams,
        message: webcams.length === 0
          ? 'Nessuna webcam live attiva rilevata nel raggio selezionato.'
          : undefined,
      },
      cacheSeconds: 300,
    };
  } catch {
    return {
      status: 200,
      body: {
        configured: true,
        source: 'windy',
        webcams: [],
        message: 'Servizio webcam Windy temporaneamente non raggiungibile.',
      },
      cacheSeconds: 0,
    };
  }
}
