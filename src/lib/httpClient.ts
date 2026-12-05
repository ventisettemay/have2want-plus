export async function httpRequest(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const method = (init?.method || 'GET').toUpperCase();
  const url =
    typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : (input as Request).url;
  try {
    return await fetch(input, init);
  } catch (err) {
    // Log strutturato con contesto (metodo + URL) e propagazione pulita all chiamante
    console.error(`[httpClient] Richiesta di rete fallita: ${method} ${url}`, err);
    throw err;
  }
}
