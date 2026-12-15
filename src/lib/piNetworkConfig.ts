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

/**
 * Risolve l'ambiente attivo: esplicito > VITE_PI_NETWORK > VITE_PI_SANDBOX > host/browser.
 * In assenza di configurazione resta Mainnet, come da default storico del progetto.
 */
export class PiNetworkConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PiNetworkConfigError';
  }
}

export function resolvePiSandboxMode(explicitSandbox?: boolean): boolean {
  if (typeof explicitSandbox === 'boolean') return explicitSandbox;

  try {
    const env = (import.meta as any)?.env || {};
    const network = String(env.VITE_PI_NETWORK || '').toLowerCase();
    if (network === 'testnet') return true;
    if (network === 'mainnet') return false;
    if (env.VITE_PI_SANDBOX === 'true') return true;
    if (env.VITE_PI_SANDBOX === 'false') return false;
  } catch {
    // fuori da Vite
  }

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
