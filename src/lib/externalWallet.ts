// Economia esterna — wallet non-custodial.
// TRACK TRICK non custodisce chiavi private né fondi: si limita a inoltrare
// richieste al provider del wallet scelto dall'utente (EIP-1193).
// Nessuna sessione, firma o conferma viene simulata.

export interface ExternalWalletProvider {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>;
}

export interface ExternalWalletSession {
  address: string;
  chainId: string;
  provider: 'injected';
  custody: 'none';
}

export const EXTERNAL_WALLET_CUSTODY = 'none' as const;

const FORBIDDEN_SECRET_KEYS = [
  'privatekey',
  'private_key',
  'mnemonic',
  'seedphrase',
  'seed_phrase',
  'secretkey',
  'secret_key',
];

function collectForbiddenKeys(value: unknown, found: string[], depth = 0): void {
  if (!value || typeof value !== 'object' || depth > 4) return;
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_SECRET_KEYS.includes(key.toLowerCase())) {
      found.push(key);
    }
    collectForbiddenKeys(nested, found, depth + 1);
  }
}

/** Rifiuta qualunque input che contenga materiale di chiave privata o seed. */
export function assertNoCustodialSecrets(input: unknown): void {
  const found: string[] = [];
  collectForbiddenKeys(input, found);
  if (found.length > 0) {
    throw new Error(`materiale di chiave non ammesso: ${found.join(', ')}`);
  }
}

export function getInjectedExternalProvider(): ExternalWalletProvider | null {
  if (typeof window === 'undefined') return null;
  const candidate = (window as any).ethereum;
  if (candidate && typeof candidate.request === 'function') {
    return candidate as ExternalWalletProvider;
  }
  return null;
}

function resolveProvider(provider?: ExternalWalletProvider | null): ExternalWalletProvider | null {
  if (provider) {
    assertNoCustodialSecrets(provider);
    return provider;
  }
  return getInjectedExternalProvider();
}

function normalizeChainId(raw: unknown): string {
  const value = String(raw ?? '');
  return /^0x[0-9a-f]+$/i.test(value) ? String(parseInt(value, 16)) : value;
}

/** Connessione non-custodial: l'utente autorizza l'accesso nel proprio wallet. */
export async function connectExternalWallet(
  provider?: ExternalWalletProvider | null
): Promise<{ ok: true; session: ExternalWalletSession } | { ok: false; error: string }> {
  const resolved = resolveProvider(provider);
  if (!resolved) {
    return { ok: false, error: 'Wallet esterno non disponibile: nessuna connessione simulata.' };
  }
  try {
    const accounts = (await resolved.request({ method: 'eth_requestAccounts' })) as string[];
    const address = Array.isArray(accounts) ? accounts[0] : '';
    if (!address) {
      return { ok: false, error: 'Nessun account autorizzato dal wallet esterno.' };
    }
    const chainId = normalizeChainId(await resolved.request({ method: 'eth_chainId' }));
    return {
      ok: true,
      session: { address, chainId, provider: 'injected', custody: EXTERNAL_WALLET_CUSTODY },
    };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Connessione al wallet esterno rifiutata.' };
  }
}

/** Firma di un messaggio: avviene nel wallet, TRACK TRICK non vede la chiave. */
export async function requestExternalSignature(
  message: string,
  provider?: ExternalWalletProvider | null
): Promise<{ ok: true; signature: string; address: string } | { ok: false; error: string }> {
  const resolved = resolveProvider(provider);
  if (!resolved) {
    return { ok: false, error: 'Wallet esterno non disponibile: nessuna firma simulata.' };
  }
  if (!message?.trim()) {
    return { ok: false, error: 'Messaggio da firmare mancante.' };
  }
  try {
    const accounts = (await resolved.request({ method: 'eth_accounts' })) as string[];
    const address = Array.isArray(accounts) ? accounts[0] : '';
    if (!address) {
      return { ok: false, error: 'Wallet esterno non connesso.' };
    }
    const signature = String(
      await resolved.request({ method: 'personal_sign', params: [message, address] })
    );
    if (!signature) {
      return { ok: false, error: 'Firma non restituita dal wallet esterno.' };
    }
    return { ok: true, signature, address };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Firma rifiutata dal wallet esterno.' };
  }
}
