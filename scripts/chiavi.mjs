import { readFileSync, existsSync } from 'node:fs';

const template = existsSync('.env.example') ? readFileSync('.env.example', 'utf8') : '';
const valori = new Map();
for (const file of ['.env', '.dev.vars', '.env.local']) {
  if (!existsSync(file)) continue;
  for (const row of readFileSync(file, 'utf8').split('\n')) {
    const m = row.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (m && m[2].trim() !== '') valori.set(m[1], true);
  }
}

const righe = template.split('\n')
  .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=/))
  .filter(Boolean)
  .map((m) => m[1]);

const chiavePubblica = (nome) => /^(VITE_|CLOUDINARY_|APP_URL|ALLOWED_ORIGINS|PRICE_LOCK_STORE_PATH)/.test(nome);
const stato = (nome) => (valori.has(nome) ? 'PRESENTE' : 'MANCANTE');

console.log('chiave | tipo | stato');
console.log('--- | --- | ---');
for (const nome of righe) {
  const tipo = chiavePubblica(nome) ? 'configurazione' : 'segreta';
  const segno = stato(nome) === 'PRESENTE' ? '✅' : '❌';
  console.log(`${nome} | ${tipo} | ${segno} ${stato(nome)}`);
}
const mancanti = righe.filter((n) => !valori.has(n));
console.log(`\n${righe.length - mancanti.length}/${righe.length} presenti nel .env locale. Inventario completo in CHIAVI.md.`);
