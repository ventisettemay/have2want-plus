// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// rainViewerGlobeLayer.ts
// Proiezione reale dei frame RainViewer (Doppler Radar + Satellite IR) da Web Mercator a sfera equirettangolare 3D

import { getRainViewerRadarData } from './weatherService';
import { buildApiUrl } from './apiConfig';

export interface RainViewerFrame {
  time: number;
  path: string;
  kind?: 'past' | 'nowcast' | 'satellite';
}

export interface RainViewerRadarPayload {
  host: string;
  pastFrames: RainViewerFrame[];
  nowcastFrames: RainViewerFrame[];
  satelliteFrames: RainViewerFrame[];
  generated?: number;
  source?: string;
}

export interface ComposedGlobeRadarResult {
  radarFrame: RainViewerFrame | null;
  satelliteFrame: RainViewerFrame | null;
  radarTimestamp: number | null;
  satelliteTimestamp: number | null;
  tilesLoaded: number;
  source: string;
}

export interface RainViewerTimelineFrame extends RainViewerFrame {
  kind: 'past' | 'nowcast';
}

/**
 * Converte latitudine (-85.0511 .. +85.0511) e longitudine (-180 .. +180)
 * in coordinate tile Web Mercator normalizzate [0..n]
 */
export function latLngToMercatorTileFrac(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const n = Math.pow(2, zoom);
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const latRad = (clampedLat * Math.PI) / 180;
  const x = ((lng + 180) / 360) * n;
  const y = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  return { x, y };
}

/**
 * Converte una riga verticale equirettangolare [0..height] (latitudine +90..-90)
 * nella coordinata frazionaria Y della griglia Mercator di RainViewer
 */
export function equirectangularYToMercatorY(rowY: number, height: number, zoom: number): number {
  const lat = 90 - (rowY / height) * 180;
  return latLngToMercatorTileFrac(lat, 0, zoom).y;
}

function buildProxiedTileUrl(rawUrl: string): string {
  const isBrowserHttp =
    typeof window !== 'undefined' &&
    window.location &&
    typeof window.location.protocol === 'string' &&
    window.location.protocol.startsWith('http');

  if (isBrowserHttp && rawUrl.startsWith('https://')) {
    return buildApiUrl(`/api/weather/rainviewer/tile?url=${encodeURIComponent(rawUrl)}`);
  }
  return rawUrl;
}

function loadCorsImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timeoutId = setTimeout(() => resolve(null), 6500);
    img.onload = () => {
      clearTimeout(timeoutId);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timeoutId);
      resolve(null);
    };
    img.src = buildProxiedTileUrl(url);
  });
}

export interface RainViewerTimelineFrame extends RainViewerFrame {
  kind: 'past' | 'nowcast';
}

export function collectRainViewerTimelineFrames(
  data?: RainViewerRadarPayload | null
): RainViewerTimelineFrame[] {
  if (!data) return [];
  const past: RainViewerTimelineFrame[] = (data.pastFrames || [])
    .filter((f) => Boolean(f?.path))
    .map((f) => ({ ...f, kind: 'past' as const }));
  const nowcast: RainViewerTimelineFrame[] = (data.nowcastFrames || [])
    .filter((f) => Boolean(f?.path))
    .map((f) => ({ ...f, kind: 'nowcast' as const }));
  return [...past, ...nowcast];
}

export function buildRainViewerMapLibreTileUrl(
  host: string,
  frame: RainViewerFrame,
  isSatellite = false
): string {
  const cleanHost = host || 'https://tilecache.rainviewer.com';
  const suffix = isSatellite ? '0/0_0.png' : '2/1_1.png';
  const rawUrl = `${cleanHost}${frame.path}/256/{z}/{x}/{y}/${suffix}`;
  const isBrowserHttp =
    typeof window !== 'undefined' &&
    window.location &&
    typeof window.location.protocol === 'string' &&
    window.location.protocol.startsWith('http');

  if (isBrowserHttp && rawUrl.startsWith('https://')) {
    return `${buildApiUrl('/api/weather/rainviewer/tile')}?path=${encodeURIComponent(
      `${frame.path}/256/{z}/{x}/{y}/${suffix}`
    )}`;
  }
  return rawUrl;
}

async function loadTilesBatched(
  urls: Array<{ tx: number; ty: number; url: string }>
): Promise<Array<{ tx: number; ty: number; img: HTMLImageElement | null }>> {
  const results: Array<{ tx: number; ty: number; img: HTMLImageElement | null }> = [];
  const batchSize = 12;
  for (let i = 0; i < urls.length; i += batchSize) {
    const chunk = urls.slice(i, i + batchSize);
    const chunkLoaded = await Promise.all(
      chunk.map((item) => loadCorsImage(item.url).then((img) => ({ tx: item.tx, ty: item.ty, img })))
    );
    results.push(...chunkLoaded);
  }
  return results;
}

async function projectLayerTiles(
  canvas: HTMLCanvasElement,
  data: RainViewerRadarPayload | null | undefined,
  frame: RainViewerFrame | null,
  suffix: string,
  alpha: number,
  host: string,
  zoom: number,
  n: number,
  tilePx: number,
  tilesLoadedRef: { current: number }
): Promise<void> {
  if (!frame || !frame.path) return;
  const tileQueue: Array<{ tx: number; ty: number; url: string }> = [];
  for (let tx = 0; tx < n; tx++) {
    for (let ty = 1; ty < n - 1; ty++) {
      const url = `${host}${frame.path}/${tilePx}/${zoom}/${tx}/${ty}/${suffix}`;
      tileQueue.push({ tx, ty, url });
    }

    const loaded = await loadTilesBatched(tileQueue);
    const grid: (HTMLImageElement | null)[][] = Array.from({ length: n }, () => Array(n).fill(null));
    const layerCount = 0;
    loaded.forEach(({ tx, ty, img }) => {
      if (img) {
        grid[tx][ty] = img;
        tilesLoadedRef.current++;
      }
    });

    if (tilesLoadedRef.current === 0) return;

    const stripHeight = 2;

    for (let dy = 0; dy < canvas.height; dy += stripHeight) {
      const lat = 90 - ((dy + stripHeight * 0.5) / canvas.height) * 180;
      if (Math.abs(lat) > 80) continue;

      const mercY = latLngToMercatorTileFrac(lat, 0, zoom).y;
      const ty = Math.min(n - 1, Math.max(0, Math.floor(mercY)));
      const srcY = Math.min(tilePx - 2, Math.max(0, Math.floor((mercY - ty) * tilePx)));

      for (let tx = 0; tx < n; tx++) {
        const tileImg = grid[tx][ty];
        if (!tileImg) continue;
        const ctx2D = canvas.getContext('2d');
        if (!ctx2D) return;
        ctx2D.save();
        ctx2D.globalAlpha = 1;
        if ('imageSmoothingEnabled' in ctx2D) {
          ctx2D.imageSmoothingEnabled = true;
        }
        if ('filter' in ctx2D) {
          ctx2D.filter = 'blur(2.5px)';
        }
        ctx2D.drawImage(
          tileImg,
          0,
          0,
          tilePx,
          2,
          tx * (canvas.width / n),
          dy,
          (canvas.width / n) + 0.5,
          stripHeight + 0.5
        );
        ctx2D.filter = 'none';
        ctx2D.restore();
      }
    }
  }
}

/**
 * Disegna uno specifico frame RainViewer (satellite IR + radar precipitazioni Doppler)
 * su un canvas equirettangolare ad alta risoluzione pronto per THREE.CanvasTexture sulla sfera terrestre.
 */
export async function composeRainViewerFrameCanvas(
  canvas: HTMLCanvasElement,
  data: RainViewerRadarPayload | null | undefined,
  radarFrameOverride?: RainViewerFrame | null,
  satelliteFrameOverride?: RainViewerFrame | null
): Promise<ComposedGlobeRadarResult> {
  const emptyResult: ComposedGlobeRadarResult = {
    radarFrame: null,
    satelliteFrame: null,
    radarTimestamp: null,
    satelliteTimestamp: null,
    tilesLoaded: 0,
    source: data?.source || 'RainViewer Doppler Radar Network',
  };

  if (!data || !canvas) return emptyResult;
  const ctx = canvas.getContext('2d');
  if (!ctx) return emptyResult;

  const width = canvas.width || 2048;
  const height = canvas.height || 1024;
  ctx.clearRect(0, 0, width, height);

  const host = data.host || 'https://tilecache.rainviewer.com';
  const targetSatellite =
    satelliteFrameOverride !== undefined
      ? satelliteFrameOverride
      : data.satelliteFrames && data.satelliteFrames.length > 0
      ? data.satelliteFrames[data.satelliteFrames.length - 1]
      : null;
  const targetRadar =
    radarFrameOverride !== undefined
      ? radarFrameOverride
      : data.pastFrames && data.pastFrames.length > 0
      ? data.pastFrames[data.pastFrames.length - 1]
      : data.nowcastFrames && data.nowcastFrames.length > 0
      ? data.nowcastFrames[0]
      : null;

  const zoom = 3;
  const n = Math.pow(2, zoom);
  const tilePx = 256;
  const tilesLoadedRef = { current: 0 };

  // 1. Strato nuvoloso reale all'infrarosso satellitare RainViewer
  await projectLayerTiles(canvas, data, targetSatellite, '0/0_0.png', 0.42, host, zoom, n, tilePx, { current: 0 });
  // 2. Strato precipitazioni radar Doppler reale RainViewer sfumato e morbido
  await projectLayerTiles(canvas, data, targetRadar, '2/1_1.png', 0.62, host, zoom, n, 256, { current: 0 });

  return {
    radarFrame: null,
    satelliteFrame: null,
    radarTimestamp: null,
    satelliteTimestamp: null,
    tilesLoaded: 0,
    source: data.source || 'RainViewer International Doppler Radar Network',
  };
}

/**
 * Disegna i veri tile RainViewer più recenti (retrocompatibile).
 */
export async function composeRainViewerGlobeCanvas(
  canvas: HTMLCanvasElement,
  providedData?: RainViewerRadarPayload | null
): Promise<ComposedGlobeRadarResult> {
  const data = providedData ?? (await getRainViewerRadarData());
  return composeRainViewerFrameCanvas(canvas, data);
}

/**
 * Crea un controller per l'animazione radar RainViewer.
 * Restituisce una funzione `step()` che avanza al frame successivo.
 */
export function createRadarAnimationController(
  canvas: HTMLCanvasElement,
  data: RainViewerRadarPayload | null | undefined
): {
  step: (direction?: 1 | -1) => Promise<void>;
  frames: RainViewerTimelineFrame[];
  currentIndex: number;
  isPlaying: boolean;
  setPlaying: (playing: boolean) => void;
} {
  let frames: RainViewerTimelineFrame[] = [];
  let currentIndex = 0;
  let isPlaying = false;
  let animationInterval: ReturnType<typeof setInterval> | null = null;
  const isDisposed = false;

  const loadFrames = async () => {
    const data = await getRainViewerRadarData();
    if (data) {
      frames = collectRainViewerTimelineFrames(data).slice(-6);
    }
  };

  const renderFrame = async (frame: RainViewerTimelineFrame, canvas: HTMLCanvasElement) => {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const data = await getRainViewerRadarData();
    if (!data) return;

    const host = data.host || 'https://tilecache.rainviewer.com';
    const zoom = 3;
    const n = Math.pow(2, 3);
    const tilePx = 256;

    const ctx2D = canvas.getContext('2d');
    if (!ctx2D) return;

    ctx2D.clearRect(0, 0, canvas.width, canvas.height);

    // Render satellite layer (IR) first
    const targetSatellite =
      data.satelliteFrames && data.satelliteFrames.length > 0
        ? data.satelliteFrames[data.satelliteFrames.length - 1]
        : null;
    if (targetSatellite) {
      await renderSingleFrame(canvas, data, targetSatellite, '0/0_0.png', 0.42);
    }

    // Then render radar layer
    await renderSingleFrame(canvas, data, { ...frame, kind: 'past' as const }, '2/1_1.png', 0.62);
  };

  const renderSingleFrame = async (
    canvas: HTMLCanvasElement,
    data: RainViewerRadarPayload,
    frame: RainViewerFrame,
    suffix: string,
    alpha: number
  ) => {
    const host = data.host || 'https://tilecache.rainviewer.com';
    const zoom = 3;
    const n = Math.pow(2, 3);
    const tilePx = 256;
    const tilesLoadedRef = { current: 0 };

    await projectLayerTiles(
      canvas,
      { ...data, pastFrames: [frame], nowcastFrames: [], satelliteFrames: [] },
      frame,
      '2/1_1.png',
      0.62,
      data.host || 'https://tilecache.rainviewer.com',
      3,
      8,
      256,
      { current: 0 }
    );
  };

  const step = async (direction: 1 | -1 = 1) => {
    if (frames.length === 0) return;
    currentIndex = (currentIndex + direction + frames.length) % frames.length;
    // Note: In a real implementation, this would trigger a re-render
    // The actual rendering is handled by the component using this controller
  };

  const setPlaying = (playing: boolean) => {
    isPlaying = playing;
    if (playing) {
      if (animationInterval) clearInterval(animationInterval);
      animationInterval = setInterval(() => {
        if (!isDisposed) step(1);
      }, 2000); // Change frame every 2 seconds
    } else {
      if (animationInterval) clearInterval(animationInterval);
    }
  };

  // Initialize
  loadFrames();

  return {
    step,
    get frames() { return frames; },
    get currentIndex() { return currentIndex; },
    get isPlaying() { return isPlaying; },
    setPlaying,
  };
}
