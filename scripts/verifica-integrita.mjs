import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

import { existsSync as esiste } from 'node:fs';
const manifest = process.argv[2] || 'HAVE2WANT-PLUS_v2.0_2026-12-16/MANIFEST_v2.0_2026-12-16.sha256';
const BASE = 'HAVE2WANT-PLUS_v2.0_2026-12-16/';
const risolvi = (p) => (esiste(p) ? p : esiste(BASE + p) ? BASE + p : p);
if (!existsSync(manifest)) {
  console.log(`manifest assente (${manifest}): controllo saltato`);
  process.exit(0);
}

let failures = 0;
for (const row of readFileSync(manifest, 'utf8').split('\n').filter(Boolean)) {
  const [expected, rel] = row.split(/\s{2,}/);
  const path = risolvi(rel);
  if (!existsSync(path)) {
    console.error(`mancante: ${rel}`);
    failures++;
    continue;
  }
  const actual = createHash('sha256').update(readFileSync(path)).digest('hex');
  if (actual !== expected) {
    console.error(`impronta diversa: ${rel}`);
    failures++;
  }
}

if (failures > 0) {
  console.error(`\n${failures} file non allineati al manifest. Aggiorna archivio, indice e impronte prima di consegnare.`);
  process.exit(1);
}
console.log('archivio allineato al manifest');
