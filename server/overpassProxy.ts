// OpenStreetMap Overpass proxy shared by Express and Cloudflare Worker.
// Only read-only Overpass QL is accepted. The query is length-limited and
// cannot contain URLs or admin statements.

export interface OverpassResult {
  status: number;
  body: {
    success: boolean;
    source: 'overpass';
    elements: any[];
    count: number;
    message?: string;
  };
  cacheSeconds: number;
}

const MAX_QUERY_LENGTH = 5000;
const FORBIDDEN_PATTERNS = [
  /https?:\/\//i,
  /\bdelete\b/i,
  /\bdrop\b/i,
  /\badmin\b/i,
];

export async function proxyOverpassQuery(
  rawQuery: string,
  fetchImpl: typeof fetch = globalThis.fetch
): Promise<OverpassResult> {
  const query = typeof rawQuery === 'string' ? rawQuery.trim() : '';

  if (!query) {
    return {
      status: 400,
      body: {
        success: false,
        source: 'overpass',
        elements: [],
        count: 0,
        message: 'Query Overpass mancante.',
      },
      cacheSeconds: 0,
    };
  }

  if (query.length > MAX_QUERY_LENGTH) {
    return {
      status: 413,
      body: {
        success: false,
        source: 'overpass',
        elements: [],
        count: 0,
        message: `Query Overpass troppo lunga (massimo ${MAX_QUERY_LENGTH} caratteri).`,
      },
      cacheSeconds: 0,
    };
  }

  if (!/\[out:json\]/i.test(query)) {
    return {
      status: 400,
      body: {
        success: false,
        source: 'overpass',
        elements: [],
        count: 0,
        message: 'La query Overpass deve includere [out:json].',
      },
      cacheSeconds: 0,
    };
  }

  if (FORBIDDEN_PATTERNS.some((pattern) => pattern.test(query))) {
    return {
      status: 400,
      body: {
        success: false,
        source: 'overpass',
        elements: [],
        count: 0,
        message: 'La query contiene istruzioni non consentite.',
      },
      cacheSeconds: 0,
    };
  }

  try {
    const upstream = await fetchImpl('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
      },
      body: `data=${encodeURIComponent(query)}`,
      redirect: 'error',
    });

    if (!upstream.ok) {
      return {
        status: 200,
        body: {
          success: false,
          source: 'overpass',
          elements: [],
          count: 0,
          message: `Overpass temporaneamente non disponibile (HTTP ${upstream.status}).`,
        },
        cacheSeconds: 0,
      };
    }

    const payload: any = await upstream.json();
    const elements = Array.isArray(payload?.elements) ? payload.elements : [];
    return {
      status: 200,
      body: {
        success: true,
        source: 'overpass',
        elements,
        count: elements.length,
      },
      cacheSeconds: 300,
    };
  } catch {
    return {
      status: 200,
      body: {
        success: false,
        source: 'overpass',
        elements: [],
        count: 0,
        message: 'Overpass temporaneamente non raggiungibile.',
      },
      cacheSeconds: 0,
    };
  }
}
