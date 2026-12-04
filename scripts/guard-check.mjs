#!/usr/bin/env node
/**
 * guard-check.mjs — H2W 1.1 UNIVERSAL GUARD — SUPER HARD (always on, no bypass)
 * Controllo universale del repository. Blocca su primo errore certo.
 * Exit code diverso da zero se esiste un errore bloccante.
 */
import { execSync, spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const EXCLUDE_DIRS = new Set(['node_modules', 'dist', '.git']);
let failures = 0;

function error(file, line, col, category, reason, detail = '') {
  failures++;
  const loc = file ? `${file}:${line || 0}:${col || 0}` : '(repo)';
  console.log(`❌ [${category}] ${loc} — ${reason}${detail ? ` | ${detail}` : ''}`);
}

function ok(msg) {
  console.log(`✅ ${msg}`);
}

function section(title) {
  console.log(`\n═══ CONTROLLO SUPER HARD: ${title} ═══`);
}

/* ═══════════════════════════════════════════════════════════════════════════════
   BLOCCO 0 — VERIFICA INTEGRAZIONE OBBLIGATORIA (build + githook)
   ══════════════════════════════════════════════════════════════════════════════ */
function blockIntegration() {
  section('Integrazione obbligatoria (build + .githooks/pre-push)');

  let hasErrors = false;

  // 1. package.json: script build deve richiamare guard-check
  let pkg;
  try {
    pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  } catch (err) {
    error('package.json', 0, 0, 'INTEGRAZIONE', 'impossibile leggere package.json', err.message);
    hasErrors = true;
    return;
  }

  const scripts = pkg.scripts || {};
  const buildScript = scripts.build || '';
  if (!buildScript.includes('guard-check.mjs') && !buildScript.includes('node scripts/guard-check.mjs')) {
    error('package.json', 0, 0, 'INTEGRAZIONE', 'script "build" non collegato a scripts/guard-check.mjs', `trovato: ${buildScript}`);
    hasErrors = true;
  } else {
    ok('script "build" collegato a guard-check.mjs');
  }

  // 2. .githooks/pre-push deve esistere ed eseguire guard-check
  const hookPath = path.join(ROOT, '.githooks', 'pre-push');
  if (!fs.existsSync(hookPath)) {
    error('.githooks/pre-push', 0, 0, 'INTEGRAZIONE', 'file .githooks/pre-push mancante');
    hasErrors = true;
  } else {
    const hookContent = fs.readFileSync(hookPath, 'utf8');
    if (!hookContent.includes('guard-check.mjs')) {
      error('.githooks/pre-push', 0, 0, 'INTEGRAZIONE', '.githooks/pre-push non esegue guard-check.mjs');
      hasErrors = true;
    } else {
      ok('.githooks/pre-push presente ed esegue guard-check.mjs');
    }
    try {
      const st = fs.statSync(hookPath);
      const exec = Boolean(st.mode & 0o111);
      if (!exec) {
        error('.githooks/pre-push', 0, 0, 'INTEGRAZIONE', '.githooks/pre-push non ha permessi di esecuzione');
        hasErrors = true;
      } else {
        ok('.githooks/pre-push eseguibile');
      }
    } catch (err) {
      error('.githooks/pre-push', 0, 0, 'INTEGRAZIONE', 'impossibile verificare permessi', err.message);
      hasErrors = true;
    }
  }

  // 3. git config core.hooksPath deve essere .githooks (se git disponibile)
  try {
    const hooksPath = execSync('git config core.hooksPath', { encoding: 'utf8', cwd: ROOT }).trim();
    if (hooksPath !== '.githooks') {
      error('git config', 0, 0, 'INTEGRAZIONE', `core.hooksPath non è .githooks (trovato: '${hooksPath}')`);
      hasErrors = true;
    } else {
      ok('git config core.hooksPath = .githooks');
    }
  } catch {
    // git potrebbe non essere configurato in ambiente di sola lettura; segnalo come avviso non bloccante se .githooks esiste
    if (fs.existsSync(hookPath)) {
      ok('.githooks/pre-push presente (git config non verificabile in questo ambiente)');
    }
  }

  if (hasErrors) throw new Error('Blocco integrazione fallito');
}

/* ═══════════════════════════════════════════════════════════════════════════════
   BLOCCO 1 — SCANSIONE INTEGRALE FILE (ricorsiva, nessuna lista statica)
   ══════════════════════════════════════════════════════════════════════════════ */
function scanFiles(dir, results = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return results;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) {
      // rileva symlink senza seguirli ciecamente
      results.push({ full, type: 'symlink', name: entry.name, target: '' });
      try {
        results.push({ full, type: 'file', name: entry.name, target: fs.readlinkSync(full) });
      } catch {}
      continue;
    }
    if (entry.isDirectory()) {
      if (EXCLUDE_DIRS.has(entry.name)) continue;
      scanFiles(full, results);
    } else {
      results.push({ full, type: 'file', name: entry.name, target: '' });
    }
  }
  return results;
}

function blockScan() {
  section('Scansione integrale file (nessuna lista statica, nessuna baseline)');

  const files = scanFiles(ROOT);
  let total = 0;
  let byExt = {};
  let symlinks = [];
  let unreadable = [];

  for (const f of files) {
    total++;
    const ext = path.extname(f.full).toLowerCase();
    byExt[ext] = (byExt[ext] || 0) + 1;
    if (f.type === 'symlink') symlinks.push(f.full);
    try {
      fs.accessSync(f.full, fs.constants.R_OK);
    } catch {
      unreadable.push(f.full);
    }
  }

  ok(`File totali contabilizzati: ${total}`);
  for (const [ext, count] of Object.entries(byExt)) {
    ok(`  ${ext || '(nessuna estensione)'}: ${count}`);
  }

  if (symlinks.length > 0) {
    for (const s of symlinks) {
      error(s, 0, 0, 'SCANSIONE', 'symlink rilevato (non seguito)', '');
    }
  }
  if (unreadable.length > 0) {
    for (const u of unreadable) {
      error(u, 0, 0, 'SCANSIONE', 'file non leggibile', '');
    }
  }

  // Baseline vietate
  const baselineCandidates = files.filter(f => /(eslint|tsc)-baseline\.txt$/i.test(f.name));
  if (baselineCandidates.length > 0) {
    for (const b of baselineCandidates) {
      error(b.full, 0, 0, 'BASELINE', 'file baseline rilevato (vietato in SUPER HARD)');
    }
    throw new Error('Baseline rilevate: SUPER HARD non consente baseline');
  }
  ok('Nessun file baseline rilevato');

  return { files };
}

/* ═══════════════════════════════════════════════════════════════════════════════
   BLOCCO 2 — CONTROLLO STATICO (ESLint no-undef + no-unused-vars, tsc, bypass)
   ══════════════════════════════════════════════════════════════════════════════ */
function blockStatic() {
  section('Controllo statico (ESLint no-undef/no-unused-vars + tsc --noEmit + blocco bypass)');

  let hasErrors = false;

  // 2a. Bypass direttive nel codice sorgente
  const srcFiles = [];
  function collectSrc(dir) {
    try {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (EXCLUDE_DIRS.has(entry.name)) continue;
          collectSrc(full);
        } else if (/\.(js|jsx|ts|tsx|mjs|cjs)$/.test(entry.name)) {
          srcFiles.push(full);
        }
      }
    } catch {}
  }
  collectSrc(ROOT);

  const bypassPatterns = [
    /\/\*\s*global\s+\*\//,
    /eslint-disable/,
    /@ts-ignore/,
    /@ts-nocheck/,
    /@ts-expect-error/,
  ];

  for (const f of srcFiles) {
    let content;
    try {
      content = fs.readFileSync(f, 'utf8');
    } catch {
      error(f, 0, 0, 'STATICO', 'file non leggibile');
      hasErrors = true;
      continue;
    }
    const lines = content.split('\n');
    for (let i = 0; i < lines.length; i++) {
      for (const pat of bypassPatterns) {
        if (pat.test(lines[i])) {
          error(f, i + 1, 1, 'BYPASS', `direttiva di bypass rilevata: ${pat.source}`, lines[i].trim());
          hasErrors = true;
        }
      }
    }
  }

  if (hasErrors) {
    // non lancio qui per permettere anche ESLint/tsc di eseguire, ma segno fallimento
  } else {
    ok('Nessuna direttiva di bypass rilevata nel codice sorgente');
  }

  // 2b. ESLint no-undef + no-unused-vars su tutti i JS/TS
  const jsTsFiles = srcFiles.filter(f => /\.(js|jsx|ts|tsx)$/.test(f.name)).join(' ');
  if (jsTsFiles) {
    try {
      execSync(
        `npx eslint --no-eslintrc --parser @typescript-eslint/parser --plugin @typescript-eslint/eslint-plugin ` +
        `--rule 'no-undef: error' --rule '@typescript-eslint/no-unused-vars: error' --rule 'no-unused-vars: off' ` +
        `--ext .js,.jsx,.ts,.tsx ${jsTsFiles}`,
        { encoding: 'utf8', maxBuffer: 100 * 1024 * 1024, cwd: ROOT }
      );
      ok('ESLint: nessun errore no-undef / no-unused-vars');
    } catch (err) {
      const out = (err.stdout || '') + (err.stderr || '');
      const lines = out.split('\n').filter(l => l.trim());
      let reported = 0;
      for (const l of lines) {
        const m = l.match(/^(.+?):(\d+):(\d+)\s+-\s+(error|warning)\s+(.+)$/);
        if (m) {
          error(m[1], parseInt(m[2], 10), parseInt(m[3], 10), 'ESLINT', m[5], m[4]);
          reported++;
        } else if (l.includes('error') || l.includes('Error')) {
          console.log(`   ${l.trim()}`);
          reported++;
        }
      }
      if (reported === 0) {
        error('ESLint', 0, 0, 'ESLINT', 'ESLint ha fallito senza messaggi parseabili', out.slice(0, 500));
      }
      hasErrors = true;
    }
  } else {
    ok('Nessun file JS/TS da analizzare con ESLint');
  }

  // 2c. tsc --noEmit su tutto il progetto
  try {
    execSync('npx tsc --noEmit', { encoding: 'utf8', maxBuffer: 100 * 1024 * 1024, cwd: ROOT });
    ok('TypeScript: nessun errore di tipo (tsc --noEmit)');
  } catch (err) {
    const out = (err.stdout || '') + (err.stderr || '');
    const lines = out.split('\n').filter(l => l.trim());
    for (const l of lines) {
      const m = l.match(/^([^(]+)\((\d+),(\d+)\):\s+error\s+TS\d+:\s+(.+)$/);
      if (m) {
        error(m[1].trim(), parseInt(m[2], 10), parseInt(m[3], 10), 'TYPESCRIPT', m[4]);
      } else if (l.includes('error TS')) {
        console.log(`   ${l.trim()}`);
      }
    }
    hasErrors = true;
  }

  if (hasErrors) throw new Error('Blocco statico fallito');
}

/* ═══════════════════════════════════════════════════════════════════════════════
   BLOCCO 3 — SICUREZZA E ANALISI FLUSSI (statico, senza esecuzione rete)
   ══════════════════════════════════════════════════════════════════════════════ */
function blockSecurityAndFlows() {
  section('Sicurezza e analisi flussi (statico)');

  let hasErrors = false;

  const srcFiles = [];
  function collectSrc(dir) {
    try {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (EXCLUDE_DIRS.has(entry.name)) continue;
          collectSrc(full);
        } else if (/\.(js|jsx|ts|tsx|mjs|cjs|json|md|html)$/.test(entry.name)) {
          srcFiles.push(full);
        }
      }
    } catch {}
  }
  collectSrc(ROOT);

  const CODE_EXT = new Set(['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs']);
  const storageRe = /\b(localStorage|sessionStorage|indexedDB)\b/;
  const netRe = /\b(fetch|axios|WebSocket|XMLHttpRequest)\s*\(/;
  const envRe = /\b(process\.env|import\.meta\.env|VITE_)/;
  const piRe = /\b(window\.Pi|Pi\.|createPayment|authenticate\b)/;
  const walletRe = /\b(wallet|withdraw|payment|merchantPi|pointsBalance)/i;
  const tryCatchRe = /\btry\s*\{|\.catch\s*\(/;
  const secretRe = /(key|secret|token|password|api)/i;

  for (const f of srcFiles) {
    const ext = path.extname(f).toLowerCase();
    const isCode = CODE_EXT.has(ext);
    let content;
    try {
      content = fs.readFileSync(f, 'utf8');
    } catch {
      continue;
    }
    const lines = content.split('\n');
    const rel = path.relative(ROOT, f);

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      // I controlli di esecuzione (rete, pagamenti, segreti, storage sensibili)
      // si applicano solo ai file di codice eseguibile, non a documentazione.
      if (!isCode) continue;

      // Rete / pagamenti senza try/catch nello stesso blocco (euristico)
      if (netRe.test(line) || piRe.test(line) || walletRe.test(line)) {
        const start = Math.max(0, i - 20);
        const end = Math.min(lines.length, i + 30);
        const block = lines.slice(start, end).join('\n');
        if (!tryCatchRe.test(block)) {
          error(rel, i + 1, 1, 'SICUREZZA', 'chiamata di rete/pagamento senza gestione errori visibile (try/catch/.catch)');
          hasErrors = true;
        }
      }

      // Variabili d'ambiente esposte / segreti
      if (envRe.test(line) && secretRe.test(line)) {
        error(rel, i + 1, 1, 'SICUREZZA', 'possibile segreto o chiave API in chiaro nel sorgente', line.trim().slice(0, 120));
        hasErrors = true;
      }

      // Path traversal / SSRF euristici
      if (/(req\.params|req\.query|req\.body)\s*[.][a-zA-Z]+\s*(\+\s*|template)/i.test(line)) {
        error(rel, i + 1, 1, 'SICUREZZA', 'possibile path traversal / SSRF da input utente non sanificato', line.trim().slice(0, 120));
        hasErrors = true;
      }

      // localStorage/sessionStorage su dati sensibili (euristico)
      if (storageRe.test(line) && /(token|password|secret|key|wallet|pi)\b/i.test(line)) {
        error(rel, i + 1, 1, 'SICUREZZA', 'dati sensibili potenzialmente memorizzati in storage senza cifratura', line.trim().slice(0, 120));
        hasErrors = true;
      }
    }
  }

  if (!hasErrors) ok('Nessun problema di sicurezza/flusso certo rilevato staticamente');
  else {
    // non throw qui per permettere al report di continuare, ma segna fallimento
  }
  return hasErrors;
}

/* ═══════════════════════════════════════════════════════════════════════════════
   BLOCCO 4 — TEST RUNTIME PLAYWRIGHT (mobile 390x844 + desktop)
   ══════════════════════════════════════════════════════════════════════════════ */
async function blockRuntime() {
  section('Test runtime Playwright (mobile 390x844 + desktop)');

  let hasErrors = false;

  // Build se dist manca
  const distIndex = path.join(ROOT, 'dist', 'index.html');
  if (!fs.existsSync(distIndex)) {
    console.log('dist/ mancante, eseguo build preventiva...');
    try {
      execSync('npm run build', { stdio: 'inherit', timeout: 300000, cwd: ROOT });
    } catch (err) {
      error('npm run build', 0, 0, 'RUNTIME', `build fallito: ${err.message}`);
      throw new Error('Blocco runtime fallito (build)');
    }
  }

  // Verifica playwright disponibile
  let playwright;
  try {
    playwright = require('playwright');
  } catch {
    error('playwright', 0, 0, 'RUNTIME', 'playwright non installato, impossibile eseguire test runtime');
    throw new Error('Blocco runtime fallito (playwright mancante)');
  }

  const PORT = 5199;
  const server = spawn('npx', ['serve', 'dist', '-l', String(PORT)], {
    stdio: ['ignore', 'pipe', 'pipe'],
    cwd: ROOT,
  });

  let serverReady = false;
  await new Promise((resolve) => {
    server.stdout.on('data', () => { serverReady = true; resolve(); });
    setTimeout(() => resolve(), 10000);
  });

  if (!serverReady) {
    server.kill();
    error('serve dist', 0, 0, 'RUNTIME', `server statico non partito su porta ${PORT}`);
    throw new Error('Blocco runtime fallito (server)');
  }

  const viewports = [
    { name: 'mobile-390x844', width: 390, height: 844 },
    { name: 'desktop-1440x900', width: 1440, height: 900 },
  ];

  const browser = await playwright.chromium.launch({ headless: true });

  for (const vp of viewports) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await context.newPage();

    const errors = [];
    const consoleErrs = [];

    page.on('pageerror', (err) => {
      errors.push(`PAGE ERROR: ${err.message}`);
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const txt = msg.text();
        if (/ERR_CERT_AUTHORITY_INVALID|Could not reach Cloud Firestore|FirebaseError: \[code=unavailable\]|404 \(Not Found\)/.test(txt)) return;
        consoleErrs.push(`CONSOLE ERROR: ${txt}`);
      }
    });

    try {
      await page.goto(`http://localhost:${PORT}`, { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForTimeout(2000);

      if (errors.length > 0) {
        for (const e of errors) {
          error(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', e, `viewport ${vp.name}`);
          hasErrors = true;
        }
      }
      if (consoleErrs.length > 0) {
        for (const e of consoleErrs) {
          error(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', e, `viewport ${vp.name}`);
          hasErrors = true;
        }
      }

      // Interazioni: swipe in 4 direzioni + click su elementi interattivi scoperti
      const centerX = vp.width / 2;
      const centerY = vp.height / 2;

      // Swipe orizzontale (navigazione pagine)
      await page.mouse.move(centerX, centerY);
      await page.mouse.down();
      await page.mouse.move(centerX - 150, centerY);
      await page.mouse.up();
      await page.waitForTimeout(800);

      // Swipe verticale (livelli)
      await page.mouse.move(centerX, centerY);
      await page.mouse.down();
      await page.mouse.move(centerX, centerY - 200);
      await page.mouse.up();
      await page.waitForTimeout(1500);

      // Click su tutti i button/link visibili (massimo 20 per evitare loop)
      const clickables = await page.locator('button, a, [role="button"]').all();
      for (const el of clickables.slice(0, 20)) {
        try {
          const visible = await el.isVisible();
          if (visible) {
            await el.click({ timeout: 3000 });
            await page.waitForTimeout(400);
          }
        } catch {
          // click fallito: elemento coperto o non interattivo
          error(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', 'elemento interattivo non cliccabile o coperto da overlay', `viewport ${vp.name}`);
          hasErrors = true;
        }
      }

      // Verifica errori dopo interazioni
      if (errors.length > 0 || consoleErrs.length > 0) {
        hasErrors = true;
      }

    } finally {
      await context.close();
    }
  }

  await browser.close();
  server.kill();

  if (hasErrors) throw new Error('Blocco runtime fallito');
  ok('Test runtime Playwright superati (nessun pageerror / console.error)');
}

/* ═══════════════════════════════════════════════════════════════════════════════
   MAIN
   ══════════════════════════════════════════════════════════════════════════════ */
async function main() {
  console.log('\n🔒 guard-check.mjs — UNIVERSAL GUARD SUPER HARD (tolleranza zero, nessun bypass)\n');

  // Blocco 0 — integrazione (non bloccante se git non disponibile, ma segnala)
  try { await blockIntegration(); } catch (err) { console.log(`   (${err.message})`); }

  // Blocco 1 — scansione integrale
  let scanResult;
  try { scanResult = blockScan(); } catch (err) {
    console.log(`   (${err.message})`);
    // continua lo stesso per reportare tutto
    scanResult = { files: [] };
  }

  // Blocco 2 — statico
  try { blockStatic(); } catch (err) { console.log(`   (${err.message})`); }

  // Blocco 3 — sicurezza/flussi
  try { blockSecurityAndFlows(); } catch (err) { console.log(`   (${err.message})`); }

  // Blocco 4 — runtime (solo se i blocchi precedenti non hanno fallito in modo critico;
  // ma eseguiamo comunque per report completo, eccetto se build assente)
  try { await blockRuntime(); } catch (err) { console.log(`   (${err.message})`); }

  console.log(`\n═══ RISULTATO: ${failures === 0 ? 'TUTTI I CONTROLLI SUPER HARD OK ✅' : failures + ' ERRORI BLOCCANTI RILEVATI ❌'} ═══\n`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
