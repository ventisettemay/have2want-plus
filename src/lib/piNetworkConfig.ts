// Configurazione unica di rete Pi: Testnet e Mainnet restano separate.

export type PiNetworkName = 'testnet' | 'mainnet';

export interface PiNetworkConfig {
  network: PiNetworkName;
  sandbox: boolean;
  apiBase: string;
  horizonUrl: string;
  networkPassphrase: string;
}

const NETWORKS: Record<PiNetworkName, Omit<PiNetworkConfig, 'sandbox' | 'network'>> = {
  testnet: {
    apiBase: 'https://api.minepi.com/v2',
    horizonUrl: 'https://api.testnet.minepi.com',
    networkPassphrase: 'Pi Testnet',
  },
  mainnet: {
    apiBase: 'https://api.minepi.com/v2',
    horizonUrl: 'https://api.mainnet.minepi.com',
    networkPassphrase: 'Pi Network',
  },
};

export class PiNetworkConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PiNetworkConfigError';
  }
}

declare const __PI_ENV__:
  | { VITE_PI_NETWORK?: string; VITE_PI_SANDBOX?: string }
  | undefined;

/**
 * Legge la configurazione di rete. `__PI_ENV__` è iniettato a build time da vite.config.ts:
 * nel browser `import.meta.env` non esiste e un accesso dinamico restituirebbe sempre vuoto.
 * In test `__PI_ENV__` non è definito e vale `import.meta.env`, che Vitest rende modificabile.
 */
function readBuildEnv(): { network?: string; sandbox?: string } {
  let baked: { VITE_PI_NETWORK?: string; VITE_PI_SANDBOX?: string } | undefined;
  let live: Record<string, string | undefined> = {};
  try {
    baked = typeof __PI_ENV__ !== 'undefined' ? __PI_ENV__ : undefined;
  } catch {
    baked = undefined;
  }
  try {
    live = ((import.meta as any)?.env || {}) as Record<string, string | undefined>;
  } catch {
    live = {};
  }
  return {
    network: baked?.VITE_PI_NETWORK || live.VITE_PI_NETWORK,
    sandbox: baked?.VITE_PI_SANDBOX || live.VITE_PI_SANDBOX,
  };
}

/**
 * Risolve l'ambiente attivo: esplicito > VITE_PI_NETWORK > VITE_PI_SANDBOX > host/browser.
 * Senza configurazione solleva PiNetworkConfigError: nessun default implicito.
 */
export function resolvePiSandboxMode(explicitSandbox?: boolean): boolean {
  if (typeof explicitSandbox === 'boolean') return explicitSandbox;

  const env = readBuildEnv();
  const network = String(env.network || '').toLowerCase();
  if (network === 'testnet') return true;
  if (network === 'mainnet') return false;
  if (env.sandbox === 'true') return true;
  if (env.sandbox === 'false') return false;

  if (typeof window !== 'undefined' && window.location) {
    const href = window.location.href || '';
    const host = window.location.hostname || '';
    if (host.includes('sandbox.minepi.com') || href.includes('sandbox=true')) return true;
  }

  // Nessun default: scegliere Mainnet per omissione è pericoloso.
  throw new PiNetworkConfigError(
    'Rete Pi non configurata: imposta VITE_PI_NETWORK a "testnet" o "mainnet".'
  );
}

export function resolvePiNetworkConfig(explicitSandbox?: boolean): PiNetworkConfig {
  const sandbox = resolvePiSandboxMode(explicitSandbox);
  const network: PiNetworkName = sandbox ? 'testnet' : 'mainnet';
  return { network, sandbox, ...NETWORKS[network] };
}

/** Rifiuta combinazioni incoerenti tra ambiente dichiarato e Horizon usato. */
export function assertNetworkCoherence(config: PiNetworkConfig): void {
  const isTestnetHost = /testnet/i.test(config.horizonUrl);
  if (config.network === 'testnet' && !isTestnetHost) {
    throw new Error('Configurazione incoerente: ambiente Testnet con Horizon Mainnet.');
  }
  if (config.network === 'mainnet' && isTestnetHost) {
    throw new Error('Configurazione incoerente: ambiente Mainnet con Horizon Testnet.');
  }
}
