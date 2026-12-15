// Direttiva economica — separazione tra economia interna Pi ed economia esterna.
// Le quattro registrazioni restano distinte (DEC_19) e nessuna voce esterna può
// modificare saldi, budget o commissioni dell'economia interna Pi.

import type { AdLedgerAccount, AdLedgerEntry, AdLedgerRegister } from './adTypes';
import { recordLedgerEntry, resolveLedgerRegister } from './adLedger';

export type EconomicCircuit = 'INTERNAL_PI' | 'EXTERNAL';

export class EconomySeparationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EconomySeparationError';
  }
}

export const ACCOUNT_CIRCUIT: Record<AdLedgerAccount, EconomicCircuit> = {
  campaign_budget: 'INTERNAL_PI',
  platform_commission: 'INTERNAL_PI',
  refund: 'INTERNAL_PI',
  user_promo_points: 'INTERNAL_PI',
  user_monetary_balance: 'INTERNAL_PI',
  user_pi_balance: 'INTERNAL_PI',
  affiliate_payable: 'EXTERNAL',
  partner_payable: 'EXTERNAL',
};

export const REGISTER_CIRCUIT: Record<AdLedgerRegister, EconomicCircuit> = {
  PI_INTERNAL_LEDGER: 'INTERNAL_PI',
  PLATFORM_AD_REVENUE: 'INTERNAL_PI',
  AFFILIATE_COMMISSION_LEDGER: 'EXTERNAL',
  EXTERNAL_CRYPTO_SETTLEMENT: 'EXTERNAL',
};

export function circuitOfAccount(account: AdLedgerAccount): EconomicCircuit {
  const circuit = ACCOUNT_CIRCUIT[account];
  if (!circuit) throw new EconomySeparationError(`conto sconosciuto: ${account}`);
  return circuit;
}

export function circuitOfRegister(register: AdLedgerRegister): EconomicCircuit {
  const circuit = REGISTER_CIRCUIT[register];
  if (!circuit) throw new EconomySeparationError(`registro sconosciuto: ${register}`);
  return circuit;
}

/** Il registro dichiarato deve corrispondere al conto della voce. */
export function assertRegisterForAccount(account: AdLedgerAccount, register: AdLedgerRegister): void {
  const expected = resolveLedgerRegister(account);
  if (expected !== register) {
    throw new EconomySeparationError(
      `registro ${register} incompatibile con il conto ${account} (atteso ${expected})`
    );
  }
}

/** Nessun movimento può collegare un conto interno a un conto esterno. */
export function assertNoCrossCircuitTransfer(
  from: AdLedgerAccount,
  to: AdLedgerAccount
): void {
  const fromCircuit = circuitOfAccount(from);
  const toCircuit = circuitOfAccount(to);
  if (fromCircuit !== toCircuit) {
    throw new EconomySeparationError(
      `trasferimento vietato tra circuiti: ${from} (${fromCircuit}) -> ${to} (${toCircuit})`
    );
  }
}

export interface ExternalSettlementInput {
  partnerId: string;
  amount: number;
  asset: string;
  chain: string;
  txHash: string;
  referenceId: string;
  idempotencyKey: string;
  description?: string;
}

function assertPositiveAmount(amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new EconomySeparationError('importo non valido');
  }
  return amount;
}

function assertExternalProof(input: { txHash?: string; chain?: string; asset?: string }): void {
  if (!input.txHash || !input.txHash.trim()) {
    throw new EconomySeparationError('txHash obbligatorio: nessuna conferma simulata ammessa');
  }
  if (!input.chain || !input.chain.trim()) {
    throw new EconomySeparationError('chain obbligatoria per la liquidazione esterna');
  }
  if (!input.asset || !input.asset.trim()) {
    throw new EconomySeparationError('asset obbligatorio per la liquidazione esterna');
  }
}

/**
 * Commissione di affiliazione: vive solo nel circuito esterno.
 * Non tocca saldi, punti o budget dell'economia Pi.
 */
export function recordAffiliateCommission(input: {
  affiliateId: string;
  amount: number;
  asset: string;
  chain: string;
  txHash: string;
  referenceId: string;
  idempotencyKey: string;
  description?: string;
}): { ok: boolean; entry?: AdLedgerEntry; duplicate?: boolean; error?: string } {
  try {
    const amount = assertPositiveAmount(input.amount);
    assertExternalProof(input);
    if (!input.affiliateId?.trim()) {
      throw new EconomySeparationError('affiliateId obbligatorio');
    }

    const result = recordLedgerEntry({
      type: 'credit',
      account: 'affiliate_payable',
      register: 'AFFILIATE_COMMISSION_LEDGER',
      amount,
      referenceId: input.referenceId,
      description: input.description || `Commissione affiliazione ${input.affiliateId}`,
      idempotencyKey: input.idempotencyKey,
      metadata: {
        circuit: 'EXTERNAL',
        affiliateId: input.affiliateId,
        asset: input.asset,
        chain: input.chain,
        txHash: input.txHash,
        custody: 'none',
      },
    });
    return { ok: true, entry: result.entry, duplicate: result.duplicate };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'commissione affiliazione non registrata' };
  }
}

/**
 * Liquidazione su wallet esterno non-custodial: solo registrazione della prova
 * on-chain. TRACK TRICK non custodisce chiavi né fondi.
 */
export function recordExternalSettlement(
  input: ExternalSettlementInput
): { ok: boolean; entry?: AdLedgerEntry; duplicate?: boolean; error?: string } {
  try {
    const amount = assertPositiveAmount(input.amount);
    assertExternalProof(input);
    if (!input.partnerId?.trim()) {
      throw new EconomySeparationError('partnerId obbligatorio');
    }

    const result = recordLedgerEntry({
      type: 'credit',
      account: 'partner_payable',
      register: 'EXTERNAL_CRYPTO_SETTLEMENT',
      amount,
      referenceId: input.referenceId,
      description: input.description || `Liquidazione esterna ${input.partnerId}`,
      idempotencyKey: input.idempotencyKey,
      metadata: {
        circuit: 'EXTERNAL',
        partnerId: input.partnerId,
        asset: input.asset,
        chain: input.chain,
        txHash: input.txHash,
        custody: 'none',
      },
    });
    return { ok: true, entry: result.entry, duplicate: result.duplicate };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'liquidazione esterna non registrata' };
  }
}

export function assertExternalEntryPlacement(entry: Pick<AdLedgerEntry, 'account' | 'register'>): void {
  if (!entry.register) return;
  if (circuitOfAccount(entry.account) !== circuitOfRegister(entry.register)) {
    throw new EconomySeparationError(
      `voce ${entry.account} incompatibile con il circuito del registro ${entry.register}`
    );
  }
}
