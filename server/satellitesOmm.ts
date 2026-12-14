// Orbital Mean Motion (OMM) proxy shared by Express and Cloudflare Worker.
// Primary source: CelesTrak GP JSON. The payload is normalized so the frontend
// can render satellite positions without depending on provider-specific names.

export interface SatelliteOmm {
  name: string;
  noradId: string;
  objectId: string;
  epoch: string;
  meanMotion: number;
  eccentricity: number;
  inclination: number;
  raan: number;
  argPerigee: number;
  meanAnomaly: number;
  bstar: number;
  meanMotionDot: number;
  meanMotionDdot: number;
  elementSetNo: number;
  revAtEpoch: number;
}

export interface SatellitesOmmResult {
  status: number;
  body: {
    success: boolean;
    source: 'celestrak';
    group: string;
    satellites: SatelliteOmm[];
    count: number;
    message?: string;
  };
  cacheSeconds: number;
}

const ALLOWED_GROUPS = new Set([
  'stations',
  'weather',
  'gps-ops',
  'science',
  'visual',
  'active',
  'starlink',
]);

function toNumber(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

export async function fetchOmmSatellites(
  group: string = 'stations',
  limit: number = 100,
  fetchImpl: typeof fetch = globalThis.fetch,
  noradId?: string
): Promise<SatellitesOmmResult> {
  const safeGroup = ALLOWED_GROUPS.has(group) ? group : 'stations';
  const safeLimit = Number.isFinite(Number(limit))
    ? Math.min(500, Math.max(1, Number(limit)))
    : 100;

  const upstreamUrl = new URL('https://celestrak.org/NORAD/elements/gp.php');
  if (noradId) {
    upstreamUrl.searchParams.set('CATNR', noradId.replace(/[^0-9]/g, '').slice(0, 9));
  } else {
    upstreamUrl.searchParams.set('GROUP', safeGroup);
  }
  upstreamUrl.searchParams.set('FORMAT', 'json');

  try {
    const upstream = await fetchImpl(upstreamUrl.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      redirect: 'follow',
    });

    if (!upstream.ok) {
      return {
        status: 200,
        body: {
          success: false,
          source: 'celestrak',
          group: safeGroup,
          satellites: [],
          count: 0,
          message: `CelesTrak temporaneamente non disponibile (HTTP ${upstream.status}).`,
        },
        cacheSeconds: 0,
      };
    }

    const payload: any = await upstream.json();
    const rows = Array.isArray(payload) ? payload : [];
    const satellites: SatelliteOmm[] = rows
      .slice(0, safeLimit)
      .map((row: any) => ({
        name: String(row.OBJECT_NAME ?? ''),
        noradId: String(row.NORAD_CAT_ID ?? ''),
        objectId: String(row.OBJECT_ID ?? ''),
        epoch: String(row.EPOCH ?? ''),
        meanMotion: toNumber(row.MEAN_MOTION),
        eccentricity: toNumber(row.ECCENTRICITY),
        inclination: toNumber(row.INCLINATION),
        raan: toNumber(row.RA_OF_ASC_NODE),
        argPerigee: toNumber(row.ARG_OF_PERICENTER),
        meanAnomaly: toNumber(row.MEAN_ANOMALY),
        bstar: toNumber(row.BSTAR),
        meanMotionDot: toNumber(row.MEAN_MOTION_DOT),
        meanMotionDdot: toNumber(row.MEAN_MOTION_DDOT),
        elementSetNo: toNumber(row.ELEMENT_SET_NO),
        revAtEpoch: toNumber(row.REV_AT_EPOCH),
      }))
      .filter((satellite: SatelliteOmm) => satellite.name && satellite.noradId);

    return {
      status: 200,
      body: {
        success: true,
        source: 'celestrak',
        group: safeGroup,
        satellites,
        count: satellites.length,
        message: satellites.length === 0
          ? 'Nessun satellite OMM disponibile per il gruppo selezionato.'
          : undefined,
      },
      cacheSeconds: 600,
    };
  } catch {
    return {
      status: 200,
      body: {
        success: false,
        source: 'celestrak',
        group: safeGroup,
        satellites: [],
        count: 0,
        message: 'CelesTrak temporaneamente non raggiungibile.',
      },
      cacheSeconds: 0,
    };
  }
}
