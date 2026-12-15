#!/usr/bin/env node
// Verifica la fee reale sulle reti Pi leggendo Horizon (nessuna credenziale richiesta).
// Uso: node scripts/pi-fee-check.mjs [testnet|mainnet|all]

const NETWORKS = {
  testnet: 'https://api.testnet.minepi.com',
  mainnet: 'https://api.mainnet.minepi.com',
};

// Tetto dichiarato in server/piA2uService.ts (PI_MAX_FEE_STROOPS)
const MAX_FEE_STROOPS = 200000;
const STROOPS_PER_PI = 10_000_000;

const target = process.argv[2] || 'all';
const networks = target === 'all' ? Object.keys(NETWORKS) : [target];

if (!NETWORKS[target] && target !== 'all') {
  console.error(`Rete non valida: ${target}. Usa testnet, mainnet o all.`);
  process.exit(2);
}

let failures = 0;

for (const network of networks) {
  const base = NETWORKS[network];
  console.log(`\n=== Pi ${network} (${base}) ===`);

  const statsRes = await fetch(`${base}/fee_stats`);
  if (!statsRes.ok) {
    console.error(`fee_stats non disponibile: HTTP ${statsRes.status}`);
    failures += 1;
    continue;
  }
  const stats = await statsRes.json();
  const baseFee = Number(stats.last_ledger_base_fee);
  const charged = stats.fee_charged || {};
  console.log(
    `base_fee=${baseFee} stroops (${(baseFee / STROOPS_PER_PI).toFixed(7)} π) | ledger=${stats.last_ledger}`
  );
  console.log(
    `fee_charged p50=${charged.p50} p95=${charged.p95} max=${charged.max} (stroops)`
  );

  const txRes = await fetch(`${base}/transactions?limit=5&order=desc`);
  if (txRes.ok) {
    const txs = await txRes.json();
    const records = txs?._embedded?.records || [];
    const fees = records.map((r) => Number(r.fee_charged)).filter((n) => Number.isFinite(n));
    console.log(`ultime ${fees.length} transazioni fee_charged: ${fees.join(', ') || 'nessuna'}`);
    const observedMax = fees.length ? Math.max(...fees) : 0;
    if (observedMax > MAX_FEE_STROOPS) {
      console.error(
        `ATTENZIONE: fee osservata ${observedMax} stroops oltre il tetto ${MAX_FEE_STROOPS}. Aggiorna PI_MAX_FEE_STROOPS.`
      );
      failures += 1;
    }
  }

  const p95 = Number(charged.p95 || 0);
  if (p95 > MAX_FEE_STROOPS) {
    console.error(
      `ATTENZIONE: p95 ${p95} stroops oltre il tetto ${MAX_FEE_STROOPS}. Aggiorna PI_MAX_FEE_STROOPS.`
    );
    failures += 1;
  }
}

console.log(
  failures === 0
    ? '\nEsito: fee entro il tetto dichiarato.'
    : `\nEsito: ${failures} problemi di fee da rivedere.`
);
process.exit(failures === 0 ? 0 : 1);
