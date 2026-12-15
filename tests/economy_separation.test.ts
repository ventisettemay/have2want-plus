/**
 * Direttiva economica — separazione tra economia interna Pi ed economia esterna.
 * Verifica registri, divieti di trasferimento e assenza di custodia delle chiavi.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { resetForTests, listLedgerByAccount } from '../server/adStore';
import { recordLedgerEntry, getAccountBalance } from '../server/adLedger';
import {
  ACCOUNT_CIRCUIT,
  REGISTER_CIRCUIT,
  EconomySeparationError,
  assertRegisterForAccount,
  assertNoCrossCircuitTransfer,
  recordAffiliateCommission,
  recordExternalSettlement,
  assertExternalEntryPlacement,
  circuitOfAccount,
} from '../server/economySeparation';
import {
  connectExternalWallet,
  requestExternalSignature,
  assertNoCustodialSecrets,
  EXTERNAL_WALLET_CUSTODY,
  type ExternalWalletProvider,
} from '../src/lib/externalWallet';

const EXTERNAL_PROOF = {
  asset: 'USDT',
  chain: 'polygon',
  txHash: '0xabc123def456',
};

describe('Direttiva economica — classificazione dei circuiti', () => {
  it('ogni conto appartiene a un solo circuito', () => {
    expect(circuitOfAccount('user_pi_balance')).toBe('INTERNAL_PI');
    expect(circuitOfAccount('campaign_budget')).toBe('INTERNAL_PI');
    expect(circuitOfAccount('affiliate_payable')).toBe('EXTERNAL');
    expect(circuitOfAccount('partner_payable')).toBe('EXTERNAL');
  });

  it('i quattro registri sono classificati e distinti', () => {
    expect(REGISTER_CIRCUIT.PI_INTERNAL_LEDGER).toBe('INTERNAL_PI');
    expect(REGISTER_CIRCUIT.PLATFORM_AD_REVENUE).toBe('INTERNAL_PI');
    expect(REGISTER_CIRCUIT.AFFILIATE_COMMISSION_LEDGER).toBe('EXTERNAL');
    expect(REGISTER_CIRCUIT.EXTERNAL_CRYPTO_SETTLEMENT).toBe('EXTERNAL');
    expect(Object.keys(ACCOUNT_CIRCUIT)).toHaveLength(8);
  });

  it('rifiuta un registro incompatibile con il conto', () => {
    expect(() => assertRegisterForAccount('affiliate_payable', 'PI_INTERNAL_LEDGER')).toThrow(
      EconomySeparationError
    );
    expect(() => assertRegisterForAccount('user_pi_balance', 'EXTERNAL_CRYPTO_SETTLEMENT')).toThrow(
      EconomySeparationError
    );
    expect(() => assertRegisterForAccount('partner_payable', 'EXTERNAL_CRYPTO_SETTLEMENT')).not.toThrow();
  });

  it('vieta i trasferimenti tra circuiti in entrambe le direzioni', () => {
    expect(() => assertNoCrossCircuitTransfer('user_pi_balance', 'partner_payable')).toThrow(
      EconomySeparationError
    );
    expect(() => assertNoCrossCircuitTransfer('affiliate_payable', 'campaign_budget')).toThrow(
      EconomySeparationError
    );
    expect(() => assertNoCrossCircuitTransfer('user_pi_balance', 'campaign_budget')).not.toThrow();
    expect(() => assertNoCrossCircuitTransfer('affiliate_payable', 'partner_payable')).not.toThrow();
  });

  it('recordLedgerEntry rifiuta un registro incoerente', () => {
    expect(() =>
      recordLedgerEntry({
        type: 'credit',
        account: 'affiliate_payable',
        register: 'PI_INTERNAL_LEDGER',
        amount: 10,
        referenceId: 'ref_1',
        description: 'test',
        idempotencyKey: 'ledger_mismatch_001',
      })
    ).toThrow(/incompatibile/);
  });

  it('una voce esterna non può stare in un registro interno', () => {
    expect(() =>
      assertExternalEntryPlacement({ account: 'partner_payable', register: 'PI_INTERNAL_LEDGER' })
    ).toThrow(EconomySeparationError);
    expect(() =>
      assertExternalEntryPlacement({ account: 'partner_payable', register: 'EXTERNAL_CRYPTO_SETTLEMENT' })
    ).not.toThrow();
  });
});

describe('Direttiva economica — commissioni e liquidazioni esterne', () => {
  beforeEach(() => resetForTests());

  it('registra la commissione affiliata solo nel circuito esterno', () => {
    const result = recordAffiliateCommission({
      affiliateId: 'aff_01',
      amount: 12.5,
      ...EXTERNAL_PROOF,
      referenceId: 'video_42',
      idempotencyKey: 'aff_comm_001',
    });

    expect(result.ok).toBe(true);
    expect(result.entry?.register).toBe('AFFILIATE_COMMISSION_LEDGER');
    expect(result.entry?.account).toBe('affiliate_payable');
    expect(result.entry?.metadata).toMatchObject({ custody: 'none', txHash: EXTERNAL_PROOF.txHash });

    expect(listLedgerByAccount('affiliate_payable')).toHaveLength(1);
    expect(listLedgerByAccount('user_pi_balance')).toHaveLength(0);
    expect(listLedgerByAccount('campaign_budget')).toHaveLength(0);
    expect(listLedgerByAccount('platform_commission')).toHaveLength(0);
    expect(getAccountBalance('user_pi_balance')).toBe(0);
  });

  it('rifiuta commissioni senza prova on-chain', () => {
    const result = recordAffiliateCommission({
      affiliateId: 'aff_02',
      amount: 5,
      asset: 'USDT',
      chain: 'polygon',
      txHash: '',
      referenceId: 'video_43',
      idempotencyKey: 'aff_comm_002',
    });
    expect(result.ok).toBe(false);
    expect(result.error).toContain('txHash');
    expect(listLedgerByAccount('affiliate_payable')).toHaveLength(0);
  });

  it('è idempotente: nessun doppio accredito esterno', () => {
    const payload = {
      affiliateId: 'aff_03',
      amount: 7,
      ...EXTERNAL_PROOF,
      referenceId: 'video_44',
      idempotencyKey: 'aff_comm_003',
    };
    const first = recordAffiliateCommission(payload);
    const second = recordAffiliateCommission(payload);
    expect(first.ok).toBe(true);
    expect(second.duplicate).toBe(true);
    expect(listLedgerByAccount('affiliate_payable')).toHaveLength(1);
  });

  it('registra la liquidazione esterna con custodia none', () => {
    const result = recordExternalSettlement({
      partnerId: 'partner_01',
      amount: 30,
      ...EXTERNAL_PROOF,
      referenceId: 'settle_01',
      idempotencyKey: 'settle_001',
    });
    expect(result.ok).toBe(true);
    expect(result.entry?.register).toBe('EXTERNAL_CRYPTO_SETTLEMENT');
    expect(result.entry?.account).toBe('partner_payable');
    expect(result.entry?.metadata?.custody).toBe('none');
    expect(listLedgerByAccount('user_pi_balance')).toHaveLength(0);
  });

  it('rifiuta liquidazioni senza chain o asset', () => {
    const noChain = recordExternalSettlement({
      partnerId: 'partner_02',
      amount: 1,
      asset: 'USDT',
      chain: '',
      txHash: '0xdead',
      referenceId: 'settle_02',
      idempotencyKey: 'settle_002',
    });
    expect(noChain.ok).toBe(false);
    expect(noChain.error).toContain('chain');

    const noAsset = recordExternalSettlement({
      partnerId: 'partner_03',
      amount: 1,
      asset: '',
      chain: 'polygon',
      txHash: '0xdead',
      referenceId: 'settle_03',
      idempotencyKey: 'settle_003',
    });
    expect(noAsset.ok).toBe(false);
    expect(noAsset.error).toContain('asset');
  });
});

describe('Direttiva economica — wallet esterni non-custodial', () => {
  it('rifiuta materiale di chiave privata o seed', () => {
    expect(() => assertNoCustodialSecrets({ privateKey: '0xdeadbeef' })).toThrow(/chiave/);
    expect(() => assertNoCustodialSecrets({ wallet: { seedPhrase: 'a b c d' } })).toThrow(/chiave/);
    expect(() => assertNoCustodialSecrets({ address: '0x123', chainId: '1' })).not.toThrow();
  });

  it('senza provider non simula alcuna connessione', async () => {
    const result = await connectExternalWallet(null);
    expect(result.ok).toBe(false);
    if (!('error' in result)) throw new Error('errore atteso');
    expect(result.error).toContain('non disponibile');
  });

  it('connette il provider iniettato senza chiedere chiavi', async () => {
    const methods: string[] = [];
    const provider: ExternalWalletProvider = {
      async request({ method }) {
        methods.push(method);
        if (method === 'eth_requestAccounts') return ['0xabc0000000000000000000000000000000000001'];
        if (method === 'eth_chainId') return '0x89';
        throw new Error(`metodo inatteso ${method}`);
      },
    };

    const result = await connectExternalWallet(provider);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.session.address).toBe('0xabc0000000000000000000000000000000000001');
      expect(result.session.chainId).toBe('137');
      expect(result.session.custody).toBe(EXTERNAL_WALLET_CUSTODY);
    }
    expect(methods).toEqual(['eth_requestAccounts', 'eth_chainId']);
  });

  it('la firma avviene nel wallet e senza provider non è simulata', async () => {
    const provider: ExternalWalletProvider = {
      async request({ method }) {
        if (method === 'eth_accounts') return ['0xabc0000000000000000000000000000000000001'];
        if (method === 'personal_sign') return '0xsigned';
        throw new Error('inatteso');
      },
    };

    const signed = await requestExternalSignature('Autorizzo la liquidazione', provider);
    expect(signed.ok).toBe(true);
    if (signed.ok) expect(signed.signature).toBe('0xsigned');

    const missing = await requestExternalSignature('Autorizzo la liquidazione', null);
    expect(missing.ok).toBe(false);
  });
});
