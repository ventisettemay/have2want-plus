#!/usr/bin/env node
/**
 * guard-check.mjs — H2W 1.1 Pre-Build / Pre-Push Guard
 * Esegue 6 blocchi di controllo e blocca con ❌ FILE:RIGA — MOTIVO al primo errore.
 */
import { execSync, spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'src');
const APP_JSX = path.join(SRC, 'App.jsx');
const DIST = path.join(ROOT, 'dist');

let failures = 0;

function error(file, line, reason) {
  console.log(`❌ ${file}:${line} — ${reason}`);
  failures++;
}

function ok(msg) {
  console.log(`✅ ${msg}`);
}

function section(title) {
  console.log(`\n═══ BLOCCO: ${title} ═══`);
}

// ══════════════════════════════════════════════════════════════════════════════
// BLOCCO 1 — Variabili e Import non definiti (ESLint no-undef: error)
// ══════════════════════════════════════════════════════════════════════════════
async function block1() {
  section('Variabili e Import non definiti (no-undef: error)');

  const BASELINE_FILE = path.join(ROOT, 'scripts', 'eslint-baseline.txt');
  const baseline = new Set();
  if (fs.existsSync(BASELINE_FILE)) {
    for (const line of fs.readFileSync(BASELINE_FILE, 'utf8').trim().split('\n')) {
      if (line.trim()) baseline.add(line.trim());
    }
  }

  let output;
  try {
    output = execSync(`npx eslint --config eslint.config.mjs -f json --rule 'no-undef: error' --ext .jsx,.js ${SRC}/`, {
      encoding: 'utf8',
      maxBuffer: 50 * 1024 * 1024,
      cwd: ROOT
    });
  } catch (err) {
    output = err.stdout ? err.stdout.toString() : '';
  }

  let results;
  try {
    results = JSON.parse(output || '[]');
  } catch {
    if (output && output.includes('config')) {
      error('eslint.config.mjs', 0, 'mancante file di configurazione ESLint flat config');
    } else if (output) {
      console.log(output);
    }
    throw new Error('Blocco 1 fallito');
  }

  let hasNewErrors = false;
  let shownPreexisting = false;
  for (const result of results) {
    for (const msg of result.messages) {
      if (msg.ruleId === 'no-undef') {
        const rel = path.relative(ROOT, result.filePath);
        const key = `${result.filePath} — ${msg.message}`;
        if (baseline.has(key)) {
          if (!shownPreexisting) {
            console.log('   (errori no-undef preesistenti, documentati in scripts/eslint-baseline.txt)');
            shownPreexisting = true;
          }
          console.log(`   ↳ ${rel}:${msg.line} — ${msg.message}  [preesistente]`);
          continue;
        }
        error(rel, msg.line, msg.message);
        hasNewErrors = true;
      }
    }
  }

  if (hasNewErrors) throw new Error('Blocco 1 fallito: nuove variabili/import non definiti');
  if (shownPreexisting) ok('Nessuna nuova variabile/import non definita (solo preesistenti in baseline)');
  else ok('Nessuna variabile/import non definito in src/');
}

// ══════════════════════════════════════════════════════════════════════════════
// BLOCCO 2 — Prop e Tipi (tsc --noEmit)
// ══════════════════════════════════════════════════════════════════════════════
function block2() {
  section('Prop e Tipi (tsc --noEmit)');

  let output;
  try {
    output = execSync('npx tsc --noEmit -p tsconfig.guard.json', {
      encoding: 'utf8',
      maxBuffer: 100 * 1024 * 1024,
      cwd: ROOT
    });
  } catch (err) {
    output = err.stdout ? err.stdout.toString() : (err.stderr ? err.stderr.toString() : err.message);
  }

  if (!output || !output.trim()) {
    ok('Nessun errore di tipo');
    return;
  }

  const BASELINE_FILE = path.join(ROOT, 'scripts', 'tsc-baseline.txt');
  const baseline = new Set();
  if (fs.existsSync(BASELINE_FILE)) {
    for (const line of fs.readFileSync(BASELINE_FILE, 'utf8').trim().split('\n')) {
      if (line.trim()) baseline.add(line.trim());
    }
  }

  let hasNewErrors = false;
  let shownPreexisting = false;
  const lines = output.trim().split('\n');
  let inErrorBlock = false;
  for (const line of lines) {
    const m = line.match(/^([^(]+)\((\d+),(\d+)\):\s+error\s+TS\d+:\s+(.+)$/);
    if (m) {
      inErrorBlock = true;
      const rel = path.relative(ROOT, m[1].trim());
      if (rel.startsWith('tests/')) continue;
      const key = `${rel} — ${m[4]}`;
      if (baseline.has(key)) {
        if (!shownPreexisting) {
          console.log('   (errori di tipo preesistenti, documentati in scripts/tsc-baseline.txt)');
          shownPreexisting = true;
        }
        console.log(`   ↳ ${rel}:${m[2]} — ${m[4]}  [preesistente]`);
        continue;
      }
      error(rel, parseInt(m[2], 10), m[4]);
      hasNewErrors = true;
    } else if (line.trim() && inErrorBlock) {
      continue;
    } else {
      inErrorBlock = false;
    }
  }

  if (hasNewErrors) throw new Error('Blocco 2 fallito: nuovi errori di tipo');
  if (shownPreexisting) ok('Nessun nuovo errore di tipo (solo preesistenti in baseline)');
  else ok('Nessun errore di tipo');
}

// ══════════════════════════════════════════════════════════════════════════════
// BLOCCO 3 — Anti-sovrapposizione e Struttura (App.jsx)
// ══════════════════════════════════════════════════════════════════════════════
function block3() {
  section('Anti-sovrapposizione e Struttura (App.jsx)');

  if (!fs.existsSync(APP_JSX)) {
    error(APP_JSX, 0, 'file App.jsx non trovato');
    throw new Error('Blocco 3 fallito');
  }

  const code = fs.readFileSync(APP_JSX, 'utf8');
  const lines = code.split('\n');
  let hasErrors = false;

  let foundProtection = false;
  let protectionLine = 0;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes('pointer-events-none') && lines[i].includes('currentPageIndex')) {
      foundProtection = true;
      protectionLine = i + 1;
      break;
    }
  }
  if (!foundProtection) {
    error(APP_JSX, 0, 'pagine orizzontali non attive senza pointer-events-none (overlay che copre il Globo)');
    hasErrors = true;
  } else {
    ok(`pagine inattive protette con pointer-events-none (riga ${protectionLine})`);
  }

  const missingPages = [];
  for (let i = 0; i <= 10; i++) {
    if (!code.includes(`case ${i}:`)) {
      missingPages.push(i);
    }
  }
  if (missingPages.length > 0) {
    for (const p of missingPages) {
      error(APP_JSX, 0, `manca case ${p} (pagina ${p} di 11)`);
    }
    hasErrors = true;
  } else {
    ok('11 pagine orizzontali presenti (case 0..10)');
  }

  const hasL1 = code.includes('verticalLevel >= 1');
  const hasL2 = code.includes('verticalLevel >= 2');
  const hasL3 = code.includes('verticalLevel >= 3');
  const hasL0 = code.includes('const [verticalLevel') || code.includes('verticalLevel = 0') || code.includes('verticalLevel: 0');
  if (!hasL0 || !hasL1 || !hasL2 || !hasL3) {
    const missing = [];
    if (!hasL0) missing.push('livello 0');
    if (!hasL1) missing.push('livello 1 (GEO)');
    if (!hasL2) missing.push('livello 2 (MAPPA)');
    if (!hasL3) missing.push('livello 3 (METEO)');
    error(APP_JSX, 0, `mancanti livelli verticali: ${missing.join(', ')}`);
    hasErrors = true;
  } else {
    ok('4 livelli verticali presenti (0=Home, 1=GEO, 2=MAPPA, 3=METEO)');
  }

  if (hasErrors) throw new Error('Blocco 3 fallito');
}

// ═════════════════════════════════════════════════════════════════════════════
// BLOCCO 4 — Crash Runtime Reale (Playwright su dist/)
// ═════════════════════════════════════════════════════════════════════════════
async function block4() {
  section('Crash Runtime Reale (Playwright rendering)');

  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    console.log('dist/ non trovato, eseguo build preventiva...');
    try {
      execSync('npm run build', { stdio: 'inherit', timeout: 300000, cwd: ROOT });
    } catch (err) {
      error('npm run build', 0, `build fallito prima del test runtime: ${err.message}`);
      throw new Error('Blocco 4 fallito');
    }
  }

  const PORT = 5199;
  const server = spawn('npx', ['serve', DIST, '-l', String(PORT)], {
    stdio: ['ignore', 'pipe', 'pipe'],
    cwd: ROOT
  });

  let serverReady = false;
  await new Promise((resolve) => {
    server.stdout.on('data', () => { serverReady = true; resolve(); });
    setTimeout(() => resolve(), 8000);
  });

  if (!serverReady) {
    server.kill();
    error('serve dist', 0, 'server statico non partito su porta ' + PORT);
    throw new Error('Blocco 4 fallito');
  }

  try {
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();

    const errors = [];
    const consoleErrs = [];

    page.on('pageerror', (err) => {
      errors.push(`PAGE ERROR: ${err.message}\n${err.stack}`);
    });

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const txt = msg.text();
        if (txt.includes('ERR_CERT_AUTHORITY_INVALID')) return;
        if (txt.includes('Could not reach Cloud Firestore backend')) return;
        if (txt.includes('FirebaseError: [code=unavailable]')) return;
        if (txt.includes('404 (Not Found)')) return;
        consoleErrs.push(`CONSOLE ERROR: ${txt}`);
      }
    });

    await page.goto(`http://localhost:${PORT}`, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(3000);

    if (errors.length > 0) {
      errors.forEach(e => {
        const lines = e.split('\n');
        console.log(`❌ runtime: ${lines[0]}`);
        lines.slice(1).forEach(l => console.log(`   ${l.trim()}`));
      });
      throw new Error('Blocco 4 fallito: pageerror rilevato');
    }

    if (consoleErrs.length > 0) {
      consoleErrs.forEach(e => console.log(`❌ runtime: ${e}`));
      throw new Error('Blocco 4 fallito: console.error rilevato');
    }

    ok('Nessun errore runtime al caricamento iniziale');

    for (let i = 6; i <= 10; i++) {
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(800);
      if (errors.length > 0 || consoleErrs.length > 0) break;
    }

    for (let i = 4; i >= 0; i--) {
      await page.keyboard.press('ArrowLeft');
      await page.waitForTimeout(800);
      if (errors.length > 0 || consoleErrs.length > 0) break;
    }

    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(500);
    }
    await page.waitForTimeout(1000);

    for (let lvl = 1; lvl <= 3; lvl++) {
      await page.mouse.move(500, 500);
      await page.mouse.down();
      await page.mouse.move(500, 100);
      await page.mouse.up();
      await page.waitForTimeout(2000);
      if (errors.length > 0 || consoleErrs.length > 0) break;
    }

    await page.mouse.move(500, 500);
    await page.mouse.down();
    await page.mouse.move(500, 900);
    await page.mouse.up();
    await page.waitForTimeout(1000);

    if (errors.length > 0) {
      errors.forEach(e => {
        const lines = e.split('\n');
        console.log(`❌ runtime: ${lines[0]}`);
        lines.slice(1).forEach(l => console.log(`   ${l.trim()}`));
      });
      throw new Error('Blocco 4 fallito: errori durante navigazione');
    }

    if (consoleErrs.length > 0) {
      consoleErrs.forEach(e => console.log(`❌ runtime: ${e}`));
      throw new Error('Blocco 4 fallito: console.error durante navigazione');
    }

    ok('Nessun errore runtime in 11 pagine + 4 livelli verticali');

    await browser.close();
  } finally {
    server.kill();
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// BLOCCO 5 — Integrità Componenti Esistenti
// ═════════════════════════════════════════════════════════════════════════════
function block5() {
  section('Integrità Componenti Esistenti');

  const code = fs.readFileSync(APP_JSX, 'utf8');
  const requiredFiles = [
    'src/components/have2want/Globo3D.jsx',
    'src/components/have2want/MapView3DContainer.jsx',
    'src/components/have2want/WorldEmergencyModal.tsx',
    'src/components/have2want/OrbitalSatellitesHub.tsx',
    'src/components/have2want/TerritorialAdBanner.tsx',
    'src/components/have2want/CreativeStudio.tsx',
    'src/components/have2want/BusinessSponsorModal.jsx',
    'src/components/have2want/DefiancePulseHub.tsx',
    'src/components/have2want/PiChatUnifiedHub.tsx',
    'src/components/have2want/GlobalMarketplaceView.tsx',
    'src/components/have2want/AffiliateMarket.tsx',
    'src/components/have2want/VetrinaKmZero.tsx',
    'src/components/have2want/ActionFlowAirdrops.tsx',
    'src/components/have2want/ProfileWalletModal.tsx',
    'src/components/have2want/PioneerRewardsHubModal.tsx',
  ];

  let hasErrors = false;
  let missing = [];

  for (const f of requiredFiles) {
    const abs = path.join(ROOT, f);
    if (!fs.existsSync(abs)) {
      missing.push(f);
      hasErrors = true;
    }
  }

  if (missing.length > 0) {
    for (const f of missing) {
      error(f, 0, 'file componente richiesto mancante');
    }
  } else {
    ok(`Tutti i ${requiredFiles.length} componenti richiesti esistono`);
  }

  const componentNames = [
    'Globo3D', 'MapView3DContainer', 'WorldEmergencyModal', 'OrbitalSatellitesHub',
    'TerritorialAdBanner', 'CreativeStudio', 'BusinessSponsorModal', 'DefiancePulseHub',
    'PiChatUnifiedHub', 'GlobalMarketplaceView', 'AffiliateMarket', 'VetrinaKmZero',
    'ActionFlowAirdrops', 'ProfileWalletModal', 'PioneerRewardsHubModal',
  ];

  const unreferenced = [];
  for (const name of componentNames) {
    if (!code.includes(name)) {
      unreferenced.push(name);
      hasErrors = true;
    }
  }

  if (unreferenced.length > 0) {
    for (const n of unreferenced) {
      error(APP_JSX, 0, `componente '${n}' non referenziato in App.jsx`);
    }
  } else {
    ok(`Tutti i ${componentNames.length} componenti sono referenziati in App.jsx`);
  }

  if (hasErrors) throw new Error('Blocco 5 fallito');
}

// ═════════════════════════════════════════════════════════════════════════════
// BLOCCO 6 — Integrità Cloudflare & Pulizia
// ═════════════════════════════════════════════════════════════════════════════
function block6() {
  section('Integrità Cloudflare & Pulizia');

  const WRANGLER = path.join(ROOT, 'wrangler.toml');
  let hasErrors = false;

  if (!fs.existsSync(WRANGLER)) {
    error(WRANGLER, 0, 'wrangler.toml mancante');
    hasErrors = true;
  } else {
    const content = fs.readFileSync(WRANGLER, 'utf8').trim();
    if (!content) {
      error(WRANGLER, 0, 'wrangler.toml vuoto');
      hasErrors = true;
    } else {
      ok('wrangler.toml presente e non vuoto');
    }
  }

  let tempFiles;
  try {
    tempFiles = execSync('git ls-files | grep -E "\\.temp$|\\.temp\\." || true', {
      encoding: 'utf8',
      cwd: ROOT
    }).trim().split('\n').filter(Boolean);
  } catch { tempFiles = []; }

  if (tempFiles.length > 0) {
    for (const f of tempFiles) {
      error(f, 0, 'file .temp tracciato da git (deve essere eliminato)');
    }
    hasErrors = true;
  } else {
    ok('Nessun file .temp tracciato da git');
  }

  const distIndex = path.join(DIST, 'index.html');
  const distJs = fs.existsSync(DIST) ? fs.readdirSync(path.join(DIST, 'assets')).filter(f => f.startsWith('index-') && f.endsWith('.js')) : [];
  if (!fs.existsSync(distIndex)) {
    error(distIndex, 0, 'dist/index.html mancante (esegui prima il build)');
    hasErrors = true;
  } else if (distJs.length === 0) {
    error(distIndex, 0, 'nessun chunk index-*.js in dist/assets/ (build incompleto)');
    hasErrors = true;
  } else {
    ok(`dist/ generato correttamente (index.html + ${distJs.length} chunk JS)`);
  }

  if (hasErrors) throw new Error('Blocco 6 fallito');
}

// ═════════════════════════════════════════════════════════════════════════════
// MAIN
// ═════════════════════════════════════════════════════════════════════════════
async function main() {
  console.log('\n🔍 guard-check.mjs — H2W 1.1 Pre-Build / Pre-Push Guard\n');

  try { await block1(); } catch (err) { console.log(`   (${err.message})`); }
  try { block2(); } catch (err) { console.log(`   (${err.message})`); }
  try { block3(); } catch (err) { console.log(`   (${err.message})`); }
  try { await block4(); } catch (err) { console.log(`   (${err.message})`); }
  try { block5(); } catch (err) { console.log(`   (${err.message})`); }
  try { block6(); } catch (err) { console.log(`   (${err.message})`); }

  console.log(`\n═══ RISULTATO: ${failures === 0 ? 'TUTTI I BLOCCHI OK ✅' : failures + ' BLOCCHI CON ERRORI ❌'} ═══\n`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
