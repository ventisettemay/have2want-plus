#!/usr/bin/env node
// Verifica che il bundle di produzione contenga la rete Pi iniettata a build time.
// Uso: node scripts/pi-build-check.mjs [testnet|mainnet]  (default: mainnet)

import fs from 'node:fs';
import path from 'node:path';

const expected = process.argv[2] || 'mainnet';
const distDir = path.resolve('dist');
const indexPath = path.join(distDir, 'index.html');

if (!fs.existsSync(indexPath)) {
  console.error('dist/index.html assente: esegui prima npm run build.');
  process.exit(2);
}

const html = fs.readFileSync(indexPath, 'utf8');
const match = html.match(/src="(\/assets\/index-[^"]+\.js)"/);
if (!match) {
  console.error('Entry JS non trovato in dist/index.html.');
  process.exit(2);
}

const bundlePath = path.join(distDir, match[1]);
const bundle = fs.readFileSync(bundlePath, 'utf8');
const marker = `VITE_PI_NETWORK:"${expected}"`;

if (!bundle.includes(marker)) {
  console.error(
    `Bundle senza ${marker}. La rete Pi non è stata iniettata: in produzione i flussi Pi verrebbero bloccati.`
  );
  process.exit(1);
}

console.log(`OK: ${path.basename(bundlePath)} contiene ${marker}`);
