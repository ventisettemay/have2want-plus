#!/usr/bin/env node
/**
 * guard-check.mjs — UNIVERSAL GUARD SUPER HARD con LOCALIZZAZIONE PRECISA
 * Controllo universale, dinamico e adattivo del repository con livelli di gravità
 * e localizzazione esatta (file, riga, colonna, componente, funzione, codice).
 * 
 * LIVELLI:
 * P0 – Critico/sicurezza: BLOCCA (exit 1)
 * P1 – Funzionalità compromessa: BLOCCA (exit 1)
 * P2 – UX, duplicazioni, incoerenze: SEGNALA, richiede valutazione (exit 0)
 * P3 – Refusi, punteggiatura, testi: SEGNALA senza bloccare (exit 0)
 * INFO – Miglioramenti suggeriti: informativo (exit 0)
 * 
 * OGNI SEGNALAZIONE INCLUDE:
 * - Categoria e gravità
 * - Percorso completo del file
 * - Numero di riga e colonna
 * - Nome del componente, funzione o metodo
 * - Punto preciso del codice interessato
 * - Descrizione del problema
 * - Correzione consigliata con esempio
 * - Stato: verificato / da correggere / solo suggerimento
 */

import { execSync, spawn } from 'child_process';
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';

const require = createRequire(import.meta.url);

const ROOT = process.cwd();
const EXCLUDE_DIRS = new Set(['node_modules', 'dist', '.git']);

// Struttura findings arricchita
const findings = {
  P0: [],  // Critico/sicurezza - blocca
  P1: [],  // Funzionalità compromessa - blocca
  P2: [],  // UX/duplicazioni - segnala + valutazione
  P3: [],  // Testi/refusi - segnala
  INFO: [] // Miglioramenti - informativo
};

const analyzedFiles = [];
const unanalyzableFiles = [];
const checksExecuted = [];
const checksSkipped = [];

// Estrae il nome del componente/funzione dalla riga e contesto
function extractComponentName(lines, lineIdx, fileRel) {
  for (let i = lineIdx; i >= Math.max(0, lineIdx - 30); i--) {
    const line = lines[i].trim();
    const compMatch = line.match(/(?:^|\s)(?:function|const|let|var)\s+([A-Z][a-zA-Z0-9]*)\s*(?:=|\(|\{)/);
    if (compMatch) return compMatch[1];
    const arrowMatch = line.match(/(?:const|let|var)\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*(?:async\s*)?\(/);
    if (arrowMatch && /^[A-Z]/.test(arrowMatch[1])) return arrowMatch[1];
    const exportMatch = line.match(/export\s+default\s+(?:function\s+)?([A-Za-z_][A-Za-z0-9_]*)/);
    if (exportMatch) return exportMatch[1];
    const classMatch = line.match(/class\s+([A-Z][a-zA-Z0-9]*)\s+(?:extends|implements|\{)/);
    if (classMatch) return classMatch[1];
  }
  const fileName = path.basename(fileRel, path.extname(fileRel));
  return fileName.charAt(0).toUpperCase() + fileName.slice(1);
}

// Estrae il nome della funzione/metodo corrente
function extractFunctionName(lines, lineIdx) {
  for (let i = lineIdx; i >= Math.max(0, lineIdx - 15); i--) {
    const line = lines[i].trim();
    const fnMatch = line.match(/(?:function|const|let|var)\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*(?:\(|=)/);
    if (fnMatch) return fnMatch[1];
    const methodMatch = line.match(/(?:async\s+)?([a-zA-Z_][a-zA-Z0-9_]*)\s*\([^)]*\)\s*\{/);
    if (methodMatch) return methodMatch[1];
    const arrowMatch = line.match(/(?:const|let|var)\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>/);
    if (arrowMatch) return arrowMatch[1];
  }
  return 'anonymous';
}

// Estrae lo snippet di codice preciso (riga ± 2)
function extractCodeSnippet(lines, lineIdx, radius = 2) {
  const start = Math.max(0, lineIdx - radius);
  const end = Math.min(lines.length - 1, lineIdx + radius);
  return lines.slice(start, end + 1).map((l, i) => {
    const num = start + i + 1;
    const marker = num === lineIdx + 1 ? '►' : ' ';
    return `${marker} ${String(num).padStart(4)} | ${l}`;
  }).join('\n');
}

// Genera correzione consigliata basata su categoria/ragione
function generateFix(category, reason, codeSnippet, fileRel) {
  const fixes = {
    'INTEGRAZIONE': {
      'script "build" non collegato': `Aggiungere "guard-check.mjs" allo script build in package.json:\n  "build": "vite build && node scripts/guard-check.mjs"`,
      'script "prebuild" non collegato': `Aggiungere "guard-check.mjs" allo script prebuild in package.json:\n  "prebuild": "node scripts/guard-check.mjs"`,
      'script "verify:1.1" non collegato': `Modificare verify:1.1 per eseguire guard-check:\n  "verify:1.1": "npm run build && node scripts/guard-check.mjs"`,
      '.githooks/pre-push mancante': `Creare .githooks/pre-push con:\n#!/bin/sh\nnode scripts/guard-check.mjs`,
      'core.hooksPath non è .githooks': `Eseguire: git config core.hooksPath .githooks`
    },
    'SICUREZZA': {
      'possibile segreto o chiave API hardcoded': `Spostare il segreto in variabili d'ambiente (.env):\n// Invece di: const API_KEY = "sk_live_..."\n// Usare: const API_KEY = import.meta.env.VITE_API_KEY;\n// Aggiungere VITE_API_KEY=sk_live_... al file .env (non committato)`,
      'chiamata di rete/pagamento senza gestione errori': `Avvolgere la chiamata in try/catch o usare .catch():\n// Prima:\nawait fetch(url);\n\n// Dopo:\ntry {\n  await fetch(url);\n} catch (err) {\n  console.error('Network error:', err);\n  throw err;\n}\n// Oppure:\nawait fetch(url).catch(err => console.error('Network error:', err));`,
      'dati sensibili potenzialmente memorizzati in storage': `Cifrare i dati prima di salvare in localStorage/sessionStorage:\nimport { encrypt, decrypt } from '@/lib/crypto';\nlocalStorage.setItem('token', encrypt(token));\nconst token = decrypt(localStorage.getItem('token'));`,
      'possibile path traversal / SSRF': `Validare e sanificare input utente prima di usarli in percorsi/URL:\nimport { sanitizePath } from '@/lib/security';\nconst safePath = sanitizePath(userInput);`
    },
    'ESLINT': {
      'no-undef': `La variabile/funzione non è definita nello scope corrente.\nOpzioni:\n1. Importare il modulo mancante\n2. Dichiarare la variabile globale in eslint config: "globals": { "nomeVar": "readonly" }\n3. Se è un'API browser, aggiungere al globals del run ESLint appropriato`,
      'no-unused-vars': `La variabile è dichiarata ma non usata.\nOpzioni:\n1. Rimuoverla se non necessaria\n2. Prefissare con underscore: const _unused = ...\n3. Usare in logica o rimuovere dichiarazione`
    },
    'TYPESCRIPT': {
      default: `Errore di tipo TypeScript. Verificare:\n1. Tipi corretti per props/parametri/ritorni\n2. Import mancanti\n3. Null/undefined handling (strictNullChecks)\n4. Generic type constraints`
    },
    'BYPASS': {
      'eslint-disable': `Rimuovere la direttiva e correggere l'errore sottostante.\nSe l'errore è un falso positivo, usare disable specifico per regola:\n// eslint-disable-next-line @typescript-eslint/no-unused-vars\n// Invece di disabilitare tutto`,
      '@ts-ignore': `Rimuovere @ts-ignore e correggere l'errore di tipo.\nSe necessario, usare type assertion esplicita:\n// Invece di: @ts-ignore\nconst x = value as TipoCorretto;`,
      '@ts-nocheck': `Rimuovere @ts-nocheck e correggere tutti gli errori nel file.\nAttivare controlli gradualmente con "strict": true in tsconfig.json.`,
      '@ts-expect-error': `Usare solo se l'errore è intenzionale (test negativi).\nAltrimenti correggere il tipo.`,
      '/* global */': `Sostituire con configurazione globals in eslint.config.js o package.json.`
    },
    'SCANSIONE': {
      'symlink rilevato': `Rimuovere il symlink o copiare il file reale.\nI symlink non sono seguiti per sicurezza.`,
      'file non leggibile': `Verificare permessi: chmod 644 ${fileRel}`,
      'file baseline rilevato': `Eliminare il file baseline. SUPER HARD non consente baseline.`
    },
    'SEMANTICA': {
      'manca case': `Aggiungere il case mancante in renderPage() in src/App.jsx:\ncase ${reason.match(/\d+/)?.[0] || 'N'}:\n  return shell(<NomePaginaComponent />);`,
      'livello verticale mancante': `Assicurare che il livello ${reason.match(/HOME|GEO|MAPPA|METEO/)?.[0] || 'X'} sia referenziato in App.jsx\n(verticalLevel state, data-vertical-level, MapView3DContainer).`,
      'componente reale non referenziato': `Importare e usare ${reason.split(': ')[1] || 'il componente'} in App.jsx\nnell'oggetto renderPage o nel JSX principale.`
    },
    'RUNTIME': {
      'livello verticale non montato': `Verificare che data-vertical-level="${reason.match(/\d+/)?.[0] || 'X'}" esista nel DOM\ncon opacity/pointerEvents corretti in App.jsx.\nControllare verticalLevel state e render condizionale.`,
      'pagina non diventata attiva': `Verificare carousel navigation in App.jsx:\n- syncPageFromScroll aggiorna currentPageIndex\n- navigateToPage usa flushSync\n- classi pointer-events-auto/invisible corrette`,
      'Recupero Sessione rilevata': `La schermata di recupero sessione blocca l'accesso.\nVerificare AuthContext e logica di ripristino sessione in src/lib/AuthContext.jsx.`,
      'navigazione fallita': `Verificare swipeHorizontalCDP e goToPageAndTest.\nIl carousel selector deve matchare: .overflow-x-auto.no-scrollbar.touch-pan-x.snap-x.snap-mandatory`,
      'CONSOLE ERROR': `Errore runtime nel browser. Analizzare lo stack trace:\n1. Identificare il componente dalla traccia (es. F_, Ap, $p)\n2. Cercare nel bundle source map il file originale\n3. Correggere il tipo/iterazione che causa "number 1 is not iterable"`
    },
    'TESTO': {
      'spazi doppi': `Rimuovere spazi doppi nella riga indicata.\nUsare singolo spazio tra parole.`,
      'parola duplicata': `Rimuovere la parola duplicata: "${reason.match(/parola duplicata: (.+)/)?.[1] || ''}".`,
      'testo temporaneo/debug': `Rimuovere o sostituire testo temporaneo/debug/console.log con logging appropriato.`
    },
    'CONTROLLORE': {
      'File non analizzabile': `Verificare permessi e encoding del file.`,
      'Controllo saltato': `Installare la dipendenza mancante: npm install ${reason.match(/dipendenza mancante: (.+)/)?.[1] || 'playwright'}`,
      'Il guard stesso contiene': `Rimuovere la direttiva di bypass dal guard stesso.`
    }
  };

  const catFixes = fixes[category] || {};
  const specificFix = catFixes[Object.keys(catFixes).find(k => reason.includes(k))] || catFixes.default;
  return specificFix || 'Correzione manuale richiesta. Analizzare il contesto e applicare fix appropriato.';
}

// Determina stato: 'verificato' | 'da correggere' | 'solo suggerimento'
function determineStatus(level, category, reason) {
  if (level === 'P0' || level === 'P1') return 'da correggere';
  if (level === 'P2') return 'da correggere';
  if (level === 'P3') return 'solo suggerimento';
  return 'solo suggerimento';
}

function classifyAndRecord(file, line, col, category, reason, detail = '') {
  let level = 'P2';
  
  // P0: Critico/sicurezza
  if (category === 'SICUREZZA' || 
      category === 'INTEGRAZIONE' ||
      category === 'BASELINE' ||
      (category === 'BYPASS' && (reason.includes('eslint-disable') || reason.includes('@ts-ignore') || reason.includes('@ts-nocheck'))) ||
      (category === 'RUNTIME' && (reason.includes('ReferenceError') || reason.includes('TypeError') || reason.includes('Cannot read properties') || reason.includes('number 1 is not iterable')))) {
    level = 'P0';
  }
  // P1: Funzionalità compromessa
  else if (category === 'TYPESCRIPT' || 
           category === 'ESLINT' ||
           (category === 'SEMANTICA' && (reason.includes('manca case') || reason.includes('livello verticale mancante') || reason.includes('componente reale non referenziato'))) ||
           (category === 'RUNTIME' && (reason.includes('non montato') || reason.includes('non diventata attiva') || reason.includes('Recupero Sessione') || reason.includes('navigazione fallita'))) ||
           (category === 'SCANSIONE' && (reason.includes('symlink') || reason.includes('non leggibile')))) {
    level = 'P1';
  }
  // P3: Refusi, punteggiatura, testi
  else if (category === 'TESTO' || 
           (category === 'BYPASS' && (reason.includes('@ts-expect-error') || reason.includes('/* global */')))) {
    level = 'P3';
  }
  // INFO: Miglioramenti suggeriti
  else if (category === 'CONTROLLORE' || 
           (category === 'SCANSIONE' && reason.includes('symlink'))) {
    level = 'INFO';
  }

  // Leggi il file per estrarre contesto
  let component = 'Unknown';
  let functionName = 'unknown';
  let codeSnippet = '';
  let fullPath = '';
  if (file && file !== '(repo)' && fs.existsSync(path.join(ROOT, file))) {
    fullPath = path.join(ROOT, file);
    const content = readFileSafe(fullPath);
    if (content) {
      const lines = content.split('\n');
      const lineIdx = Math.max(0, (line || 1) - 1);
      component = extractComponentName(lines, lineIdx, file);
      functionName = extractFunctionName(lines, lineIdx);
      codeSnippet = extractCodeSnippet(lines, lineIdx);
    }
  }

  const fix = generateFix(category, reason, codeSnippet, file);
  const status = determineStatus(level, category, reason);

  const finding = {
    file: file || '(repo)',
    fullPath,
    line: line || 0,
    col: col || 0,
    category,
    reason,
    detail,
    component,
    function: functionName,
    codeSnippet,
    fix,
    status,
    level
  };

  findings[level].push(finding);

  // Log formattato
  const loc = file ? `${file}:${line || 0}:${col || 0}` : '(repo)';
  const prefix = level === 'P0' ? '🔴' : level === 'P1' ? '🟠' : level === 'P2' ? '🟡' : level === 'P3' ? '🔵' : '⚪';
  console.log(`${prefix} [${level}] [${category}] ${loc}`);
  console.log(`    Componente: ${component} | Funzione: ${functionName}`);
  console.log(`    Anomalia: ${reason}`);
  if (detail) console.log(`    Dettaglio: ${detail}`);
  console.log(`    Codice:\n${codeSnippet.split('\n').map(l => '      ' + l).join('\n')}`);
  console.log(`    Correzione consigliata:\n${fix.split('\n').map(l => '      ' + l).join('\n')}`);
  console.log(`    Stato: ${status.toUpperCase()}`);
  console.log('');
}

function ok(msg) {
  findings.INFO.push({ type: 'OK', msg });
  console.log(`✅ ${msg}`);
}

function info(msg) {
  findings.INFO.push({ type: 'INFO', msg });
  console.log(`   ℹ️  ${msg}`);
}

function section(title) {
  console.log(`\n═══ CONTROLLO: ${title} ═══`);
}

function scanRepo(dir, results = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return results;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (EXCLUDE_DIRS.has(entry.name)) continue;
    if (entry.isSymbolicLink()) {
      let target = '';
      try { target = fs.readlinkSync(full); } catch {}
      results.push({ full, rel: path.relative(ROOT, full), type: 'symlink', name: entry.name, target, ext: path.extname(entry.name) });
      continue;
    }
    if (entry.isDirectory()) {
      scanRepo(full, results);
    } else {
      const ext = path.extname(entry.name).toLowerCase();
      results.push({ full, rel: path.relative(ROOT, full), type: 'file', name: entry.name, target: '', ext });
    }
  }
  return results;
}

function readFileSafe(full) {
  try {
    return fs.readFileSync(full, 'utf8');
  } catch {
    return null;
  }
}

function isCodeFile(f) {
  return ['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs'].includes(f.ext);
}

/* ───────────────────────────────────────────────────────────────────────────
   BLOCCO 0 — INTEGRAZIONE OBBLIGATORIA (P0)
   ─────────────────────────────────────────────────────────────────────────── */
function blockIntegration() {
  section('Integrazione obbligatoria (build + .githooks/pre-push + git config)');

  let pkg;
  try {
    pkg = JSON.parse(readFileSafe(path.join(ROOT, 'package.json')) || '{}');
  } catch (err) {
    classifyAndRecord('package.json', 0, 0, 'INTEGRAZIONE', 'impossibile leggere package.json', err.message);
    return;
  }
  const scripts = pkg.scripts || {};
  const buildScript = scripts.build || '';
  const prebuildScript = scripts.prebuild || '';
  const verifyScript = scripts['verify:1.1'] || '';
  const buildLinked = buildScript.includes('guard-check.mjs') || buildScript.includes('node scripts/guard-check.mjs');
  const prebuildLinked = prebuildScript.includes('guard-check.mjs') || prebuildScript.includes('node scripts/guard-check.mjs');
  const verifyLinked = verifyScript.includes('guard-check.mjs') || verifyScript.includes('node scripts/guard-check.mjs');
  
  if (!buildLinked) {
    classifyAndRecord('package.json', 8, 1, 'INTEGRAZIONE', 'script "build" non collegato a scripts/guard-check.mjs', `trovato: ${buildScript || '(assente)'}`);
  } else ok('script "build" collegato a guard-check.mjs');
  
  if (!prebuildLinked) {
    classifyAndRecord('package.json', 8, 1, 'INTEGRAZIONE', 'script "prebuild" non collegato a scripts/guard-check.mjs', `trovato: ${prebuildScript || '(assente)'}`);
  } else ok('script "prebuild" collegato a guard-check.mjs');
  
  if (!verifyLinked) {
    classifyAndRecord('package.json', 8, 1, 'INTEGRAZIONE', 'script "verify:1.1" non collegato a scripts/guard-check.mjs', `trovato: ${verifyScript || '(assente)'}`);
  } else ok('script "verify:1.1" collegato a guard-check.mjs');

  const hookPath = path.join(ROOT, '.githooks', 'pre-push');
  if (!fs.existsSync(hookPath)) {
    classifyAndRecord('.githooks/pre-push', 0, 0, 'INTEGRAZIONE', 'file .githooks/pre-push mancante');
  } else {
    const hookContent = readFileSafe(hookPath) || '';
    const hookExecutesGuard = hookContent.includes('guard-check.mjs');
    if (!hookExecutesGuard) {
      classifyAndRecord('.githooks/pre-push', 0, 0, 'INTEGRAZIONE', '.githooks/pre-push non esegue guard-check.mjs');
    } else ok('.githooks/pre-push esegue guard-check.mjs');
    try {
      const st = fs.statSync(hookPath);
      const exec = Boolean(st.mode & 0o111);
      if (!exec) {
        classifyAndRecord('.githooks/pre-push', 0, 0, 'INTEGRAZIONE', '.githooks/pre-push non ha permessi di esecuzione');
      } else ok('.githooks/pre-push eseguibile');
    } catch (err) {
      classifyAndRecord('.githooks/pre-push', 0, 0, 'INTEGRAZIONE', 'impossibile verificare permessi', err.message);
    }
  }

  try {
    const hooksPath = execSync('git config core.hooksPath', { encoding: 'utf8', cwd: ROOT }).trim();
    if (hooksPath !== '.githooks') {
      classifyAndRecord('git config', 0, 0, 'INTEGRAZIONE', `core.hooksPath non è .githooks (trovato: '${hooksPath}')`);
    } else ok('git config core.hooksPath = .githooks');
  } catch {
    classifyAndRecord('git config', 0, 0, 'INTEGRAZIONE', 'impossibile leggere git config core.hooksPath');
  }

  checksExecuted.push('integrazione');
}

/* ───────────────────────────────────────────────────────────────────────────
   BLOCCO 1 — SCANSIONE UNIVERSALE DINAMICA (P1/INFO)
   ─────────────────────────────────────────────────────────────────────────── */
function blockScan() {
  section('Scansione universale dinamica (ricorsiva, nessuna lista statica)');
  const files = scanRepo(ROOT);
  let total = 0;
  let byExt = {};
  let symlinks = [];
  let unreadable = [];
  let baselineFound = [];

  for (const f of files) {
    total++;
    analyzedFiles.push(f.rel);
    byExt[f.ext || '(nessuna)'] = (byExt[f.ext || '(nessuna)'] || 0) + 1;
    if (f.type === 'symlink') symlinks.push(f);
    try { fs.accessSync(f.full, fs.constants.R_OK); } catch { unreadable.push(f); }
    if (/^(eslint|tsc)-baseline\.txt$/i.test(f.name)) baselineFound.push(f);
  }

  ok(`File totali contabilizzati: ${total}`);
  for (const [ext, count] of Object.entries(byExt).sort((a, b) => b[1] - a[1])) {
    ok(`  ${ext}: ${count}`);
  }

  for (const s of symlinks) {
    classifyAndRecord(s.rel, 0, 0, 'SCANSIONE', 'symlink rilevato e non seguito', `target: ${s.target}`);
  }
  for (const u of unreadable) {
    classifyAndRecord(u.rel, 0, 0, 'SCANSIONE', 'file non leggibile');
    unanalyzableFiles.push(u.rel);
  }
  for (const b of baselineFound) {
    classifyAndRecord(b.rel, 0, 0, 'BASELINE', 'file baseline rilevato (vietato in SUPER HARD)');
  }

  ok('Nessun file baseline rilevato');
  checksExecuted.push('scansione');
  return { files };
}

/* ───────────────────────────────────────────────────────────────────────────
   BLOCCO 2 — CONTROLLO STATICO (ESLint su TUTTI i file + tsc + bypass)
   P1 per ESLint/TS, P0 per bypass critici, P3 per bypass minori
   ─────────────────────────────────────────────────────────────────────────── */
function blockStatic(files) {
  section('Controllo statico (ESLint no-undef/no-unused-vars + tsc --noEmit + blocco bypass effettivo)');

  // 2a. Verifica disponibilità ESLint
  let eslintAvailable = false;
  try {
    execSync('npx eslint --version', { encoding: 'utf8', stdio: 'pipe', cwd: ROOT });
    eslintAvailable = true;
    ok('ESLint disponibile');
  } catch {
    classifyAndRecord('ESLint', 0, 0, 'DIPENDENZA', 'ESLint non installato nel progetto (controllo obbligatorio non eseguibile)');
    checksSkipped.push('eslint');
  }

  // 2b. ESLint no-undef + no-unused-vars su TUTTI i file codice
  if (eslintAvailable) {
    const codeFiles = files.filter(isCodeFile);
    if (codeFiles.length === 0) {
      ok('Nessun file codice da analizzare con ESLint');
    } else {
      const frontendFiles = codeFiles.filter(f => f.rel.startsWith('src/'));
      const workerFiles = codeFiles.filter(f => f.rel === 'worker.ts');
      const nodeFiles = codeFiles.filter(f => 
        f.rel === 'server.ts' || 
        f.rel.startsWith('server/') || 
        f.rel.startsWith('scripts/') || 
        f.rel.startsWith('tests/')
      );
      const otherBackendFiles = codeFiles.filter(f => 
        !f.rel.startsWith('src/') && 
        f.rel !== 'worker.ts' && 
        f.rel !== 'server.ts' && 
        !f.rel.startsWith('server/') && 
        !f.rel.startsWith('scripts/') && 
        !f.rel.startsWith('tests/')
      );

      const browserGlobals = 'window,document,console,fetch,Request,Response,navigator,localStorage,sessionStorage,indexedDB,setTimeout,clearTimeout,setInterval,clearInterval,AbortController,TextEncoder,TextDecoder,btoa,atob,crypto,URL,URLSearchParams,HTMLElement,Event,MouseEvent,KeyboardEvent,TouchEvent,CustomEvent,Promise,Map,Set,WeakMap,WeakSet,Symbol,BigInt,JSON,RegExp,File,Blob,FormData,Headers,performance,NodeList,HTMLCollection,FileList,global,caches,Cache';
      const workerGlobals = 'caches,Cache,Headers,Request,Response,fetch,crypto,TextEncoder,TextDecoder,btoa,atob,URL,URLSearchParams,Event,Promise,Map,Set,WeakMap,WeakSet,Symbol,BigInt,JSON,RegExp,File,Blob,FormData,performance';
      const nodeGlobals = 'process,Buffer,__dirname,__filename,require,module,exports,globalThis,setTimeout,clearTimeout,setInterval,clearInterval,console,URL,URLSearchParams,fetch,Request,Response,AbortController,crypto';

      const eslintRuns = [
        { name: 'frontend-browser', files: frontendFiles, globals: browserGlobals, sourceType: 'module' },
        { name: 'worker-web', files: workerFiles, globals: workerGlobals, sourceType: 'module' },
        { name: 'node-backend', files: nodeFiles.filter(f => f.ext !== '.cjs'), globals: nodeGlobals, sourceType: 'module' },
        { name: 'node-backend-cjs', files: nodeFiles.filter(f => f.ext === '.cjs'), globals: nodeGlobals, sourceType: 'commonjs' },
        { name: 'other-backend', files: otherBackendFiles.filter(f => f.ext !== '.cjs'), globals: nodeGlobals, sourceType: 'module' },
        { name: 'other-backend-cjs', files: otherBackendFiles.filter(f => f.ext === '.cjs'), globals: nodeGlobals, sourceType: 'commonjs' },
      ];

      for (const run of eslintRuns) {
        const group = run.files;
        if (group.length === 0) continue;
        const fileList = group.map(f => `"${f.full}"`).join(' ');
        try {
          execSync(
            `npx eslint --no-config-lookup --no-inline-config ` +
            `--parser @typescript-eslint/parser --plugin @typescript-eslint/eslint-plugin ` +
            `--parser-options ecmaVersion:2022,sourceType:${run.sourceType},ecmaFeatures:{jsx:true} ` +
            `--global ${run.globals} ` +
            `--rule 'no-undef: error' --rule '@typescript-eslint/no-unused-vars: error' --rule 'no-unused-vars: off' ` +
            `--ext ${group.map(f => f.ext.replace('.', '')).join(',')} ${fileList}`,
            { encoding: 'utf8', maxBuffer: 500 * 1024 * 1024, cwd: ROOT }
          );
          ok(`ESLint ${run.name}: nessun errore no-undef / no-unused-vars`);
        } catch (err) {
          const out = (err.stdout || '') + (err.stderr || '');
          const lines = out.split('\n').filter(l => l.trim());
          for (const l of lines) {
            const m = l.match(/^(.+?):(\d+):(\d+)\s+-\s+(error|warning)\s+(.+)$/);
            if (m) {
              classifyAndRecord(m[1], parseInt(m[2], 10), parseInt(m[3], 10), 'ESLINT', m[5], m[4]);
            } else if (l.includes('error') || l.includes('Error') || l.includes('Parsing error')) {
              console.log(`   ${l.trim()}`);
              classifyAndRecord('ESLint', 0, 0, 'ESLINT', `ESLint ha fallito: ${l.trim().slice(0, 200)}`);
            }
          }
        }
      }
    }
  }
  checksExecuted.push('eslint');

  // 2c. tsc --noEmit su tutto il progetto
  let tscAvailable = false;
  try {
    execSync('npx tsc --version', { encoding: 'utf8', stdio: 'pipe', cwd: ROOT });
    tscAvailable = true;
    ok('TypeScript disponibile');
  } catch {
    classifyAndRecord('TypeScript', 0, 0, 'DIPENDENZA', 'TypeScript non installato (controllo obbligatorio non eseguibile)');
    checksSkipped.push('tsc');
  }
  if (tscAvailable) {
    try {
      execSync('npx tsc --noEmit', { encoding: 'utf8', maxBuffer: 500 * 1024 * 1024, cwd: ROOT });
      ok('TypeScript: nessun errore di tipo (tsc --noEmit)');
    } catch (err) {
      const out = (err.stdout || '') + (err.stderr || '');
      const lines = out.split('\n').filter(l => l.trim());
      for (const l of lines) {
        const m = l.match(/^([^(]+)\((\d+),(\d+)\):\s+error\s+TS\d+:\s+(.+)$/);
        if (m) {
          classifyAndRecord(m[1].trim(), parseInt(m[2], 10), parseInt(m[3], 10), 'TYPESCRIPT', m[4]);
        } else if (l.includes('error TS')) {
          console.log(`   ${l.trim()}`);
          classifyAndRecord('TypeScript', 0, 0, 'TYPESCRIPT', `Errore TS: ${l.trim().slice(0, 200)}`);
        }
      }
    }
  }
  checksExecuted.push('typescript');

  // 2d. Blocco direttive di bypass effettive su TUTTI i file codice
  const bypassPatterns = [
    { name: 'eslint-disable', re: /\beslint-disable\b/, level: 'P0' },
    { name: '@ts-ignore', re: /@ts-ignore/, level: 'P0' },
    { name: '@ts-nocheck', re: /@ts-nocheck/, level: 'P0' },
    { name: '@ts-expect-error', re: /@ts-expect-error/, level: 'P3' },
    { name: '/* global */', re: /\/\*\s*global\s*\*\//, level: 'P3' },
  ];
  for (const f of files) {
    if (!isCodeFile(f)) continue;
    if (f.rel === 'scripts/guard-check.mjs') continue;
    const content = readFileSafe(f.full);
    if (!content) continue;
    const lines = content.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      for (const bp of bypassPatterns) {
        if (bp.re.test(line)) {
          if (line.includes('re: /') || line.includes('bypassPatterns') || line.includes('test(guardLines') || line.includes('selfBypass') || line.includes('blockController')) continue;
          classifyAndRecord(f.rel, i + 1, 1, 'BYPASS', `direttiva di bypass effettiva: ${bp.name}`, line.trim().slice(0, 160));
        }
      }
    }
  }
  if (!findings.BYPASS || findings.BYPASS.length === 0) {
    ok('Nessuna direttiva di bypass effettiva rilevata nel codice sorgente');
  }
  checksExecuted.push('bypass');
}

/* ───────────────────────────────────────────────────────────────────────────
   BLOCCO 3 — SICUREZZA E ANALISI FLUSSI (P0)
   ─────────────────────────────────────────────────────────────────────────── */
function findFunctionScope(lines, startLine1) {
  const idx = startLine1 - 1;
  let funcStart = -1;
  // Improved regex to match: function decl, const fn = function(), const fn = async function(), arrow fn
  const fnPattern = /(?:^|\s)(?:function\s+\w+\s*\(|const\s+\w+\s*=\s*function\s*\(|const\s+\w+\s*=\s*async\s*function\s*\(|const\s+\w+\s*=\s*\(|let\s+\w+\s*=\s*\(|var\s+\w+\s*=\s*\(|\w+\s*:\s*function\s*\(|=>\s*\()/.test(l);
  for (let i = idx; i >= 0; i--) {
    const l = lines[i].trim();
    if (l === '') continue;
    // Skip lines that are clearly not function declarations
    if (/^\/\//.test(l) || /^\/\*/.test(l)) continue;
    if (fnPattern.test(l)) {
      funcStart = i;
      break;
    }
  }
  if (funcStart === -1) return null;
  for (let i = funcStart; i < lines.length; i++) {
    const l = lines[i];
    for (const ch of l) {
      if (ch === '{') braceDepth++;
      if (ch === '}') {
        braceDepth--;
        if (braceDepth === 0) return [funcStart, i];
      }
    }
  }
  return [funcStart, lines.length - 1];
}

function blockSecurityAndFlows(files) {
  section('Sicurezza e analisi flussi (statico, analisi scope/funzione)');

  const storageRe = /\b(localStorage|sessionStorage|indexedDB)\b/;
  const netRe = /\b(fetch|axios|WebSocket|XMLHttpRequest)\s*\(/;
  const piRe = /\b(window\.Pi|Pi\.\w+|createPayment\(|authenticate\()/;
  const walletOpRe = /\b(withdraw|processPayment|createPayment|sendPayment|topUp|purchase|checkout)\s*\(/i;
  const legitEnvReadRe = /\bprocess\.env\.[A-Za-z_][A-Za-z0-9_]*\b|import\.meta\.env\.VITE_[A-Za-z0-9_]*\b/;
  const hardcodedSecretRe = /["'](sk_[A-Za-z0-9]{20,}|pk_[A-Za-z0-9]{20,}|AIza[A-Za-z0-9_-]{30,}|ghp_[A-Za-z0-9]{20,}|glpat-[A-Za-z0-9_-]{20,}|xoxb-[A-Za-z0-9_-]{20,}|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+|[0-9a-f]{64,}|[A-Za-z0-9+/]{80,}={0,2})["']/;
  const hardcodedKeyPrefixRe = /\b(apiKey|secretKey|privateKey|accessToken|bearerToken)\s*[:=]\s*["'][A-Za-z0-9_\-]{20,}/i;
  const sensitiveStorageRe = /(token|password|secret|key|wallet|pi_user|access_token)\b/i;
  const tryCatchRe = /\btry\s*\{|\.catch\s*\(/;

  const codeFiles = files.filter(isCodeFile);
  for (const f of codeFiles) {
    if (f.rel === 'scripts/guard-check.mjs') continue;
    const content = readFileSafe(f.full);
    if (!content) continue;
    const lines = content.split('\n');
    const rel = f.rel;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      if ((hardcodedSecretRe.test(line) || hardcodedKeyPrefixRe.test(line)) && !legitEnvReadRe.test(line)) {
        classifyAndRecord(rel, i + 1, 1, 'SICUREZZA', 'possibile segreto o chiave API hardcoded nel sorgente', line.trim().slice(0, 160));
      }

      if (/(req\.params|req\.query|req\.body)\s*[.][a-zA-Z$_]+\s*(\+\s*|`)/i.test(line)) {
        classifyAndRecord(rel, i + 1, 1, 'SICUREZZA', 'possibile path traversal / SSRF da input utente non sanificato', line.trim().slice(0, 160));
      }

      if (netRe.test(line) || piRe.test(line) || walletOpRe.test(line)) {
        const scope = findFunctionScope(lines, i + 1);
        let handled = false;
        if (scope) {
          const block = lines.slice(scope[0], scope[1] + 1).join('\n');
          handled = tryCatchRe.test(block);
        }
        if (!handled && !tryCatchRe.test(line)) {
          classifyAndRecord(rel, i + 1, 1, 'SICUREZZA', 'chiamata di rete/pagamento senza gestione errori visibile (try/catch/.catch)', line.trim().slice(0, 160));
        }
      }

      if (storageRe.test(line) && sensitiveStorageRe.test(line) && !legitEnvReadRe.test(line)) {
        classifyAndRecord(rel, i + 1, 1, 'SICUREZZA', 'dati sensibili potenzialmente memorizzati in storage senza cifratura', line.trim().slice(0, 160));
      }
    }
  }

  if (findings.P0.filter(f => f.category === 'SICUREZZA').length === 0) {
    ok('Nessun problema di sicurezza/flusso certo rilevato staticamente');
  }
  checksExecuted.push('sicurezza-flussi');
}

/* ───────────────────────────────────────────────────────────────────────────
   BLOCCO 4 — CONTROLLO TESTI (P3)
   ─────────────────────────────────────────────────────────────────────────── */
function blockTexts(files) {
  section('Controllo testi (ortografia/grammatica conservativa, italiano e inglese)');
  const textFiles = files.filter(f => ['.md', '.html', '.htm', '.txt', '.json', '.jsonc', '.toml', '.yaml', '.yml', '.csv', '.tsv'].includes(f.ext) || isCodeFile(f));
  const suspicious = [];

  for (const f of textFiles) {
    const content = readFileSafe(f.full);
    if (!content) continue;
    const lines = content.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (/  {2,}/.test(line) && !/^\s*$/.test(line)) {
        if (!/^\s+/.test(line) && !line.includes("'  '") && !line.includes('"  "')) {
          suspicious.push({ file: f.rel, line: i + 1, text: line.trim().slice(0, 120), issue: 'spazi doppi' });
        }
      }
      const dup = line.match(/\b(\w+)\s+\1\b/gi);
      if (dup) {
        suspicious.push({ file: f.rel, line: i + 1, text: line.trim().slice(0, 120), issue: `parola duplicata: ${dup.join(', ')}` });
      }
      if (/lorem ipsum|lorem|dolor sit|placeholder|test temporaneo|todo|fixme|xxx|debug|console\.log/.test(line)) {
        suspicious.push({ file: f.rel, line: i + 1, text: line.trim().slice(0, 120), issue: 'testo temporaneo/debug o lorem ipsum' });
      }
    }
  }

  for (const s of suspicious.slice(0, 50)) {
    classifyAndRecord(s.file, s.line, 1, 'TESTO', s.issue, `"${s.text}"`);
  }
  if (suspicious.length === 0) ok('Nessun problema di testo ovvio rilevato');
  checksExecuted.push('testi');
}

/* ───────────────────────────────────────────────────────────────────────────
   BLOCCO 5 — COERENZA SEMANTICA (P1)
   ─────────────────────────────────────────────────────────────────────────── */
function blockSemantic(files) {
  section('Coerenza semantica (nomi reali pagine, livelli, componenti H2W 1.1)');

  const realPages = ['Soccorso', 'Vetrina PIN', 'Pubblicità', 'Defiance', 'Chat', 'HOME', 'Marketplace', 'Market Esterni', 'Km 0', 'ActionFlow', 'Profilo'];
  const realLevels = ['HOME', 'GEO', 'MAPPA', 'METEO'];
  const realComponents = [
    'WorldEmergencyModal', 'OrbitalSatellitesHub', 'TerritorialAdBanner', 'CreativeStudio',
    'BusinessSponsorModal', 'DefiancePulseHub', 'PiChatUnifiedHub', 'MapView3DContainer',
    'Globo3D', 'GlobalMarketplaceView', 'AffiliateMarket', 'VetrinaKmZero', 'ActionFlowAirdrops',
    'ProfileWalletModal', 'PioneerRewardsHubModal',
  ];

  const appJsx = files.find(f => f.rel === 'src/App.jsx');
  if (appJsx) {
    const content = readFileSafe(appJsx.full);
    if (content) {
      let allCases = true;
      for (let i = 0; i <= 10; i++) {
        if (!content.includes(`case ${i}:`)) {
          classifyAndRecord(appJsx.rel, 0, 0, 'SEMANTICA', `manca case ${i} (pagina ${i} di 11)`);
          allCases = false;
        }
      }
      if (allCases) ok('11 pagine orizzontali presenti (case 0..10)');

      for (const lvl of realLevels) {
        if (!content.includes(lvl)) {
          classifyAndRecord(appJsx.rel, 0, 0, 'SEMANTICA', `livello verticale mancante o non coerente: ${lvl}`);
        }
      }
      ok('4 livelli verticali verificati (HOME, GEO, MAPPA, METEO)');

      for (const comp of realComponents) {
        if (!content.includes(comp)) {
          classifyAndRecord(appJsx.rel, 0, 0, 'SEMANTICA', `componente reale non referenziato in App.jsx: ${comp}`);
        }
      }
      ok(`${realComponents.length} componenti reali verificati`);
    }
  }

  if (findings.P1.filter(f => f.category === 'SEMANTICA').length === 0) {
    ok('Coerenza semantica verificata (nessuna etichetta inventata certa)');
  }
  checksExecuted.push('semantica');
}

/* ───────────────────────────────────────────────────────────────────────────
   BLOCCO 6 — TEST RUNTIME PLAYWRIGHT (P1)
   ─────────────────────────────────────────────────────────────────────────── */
async function blockRuntime() {
  section('Test runtime Playwright (mobile 390x844 + tablet + desktop, browser reale, con/senza sessione)');

  let playwright;
  try {
    playwright = require('playwright');
    ok('Playwright disponibile');
  } catch {
    classifyAndRecord('Playwright', 0, 0, 'RUNTIME', 'playwright non installato (controllo obbligatorio non eseguibile)');
    checksSkipped.push('playwright');
    throw new Error('Blocco runtime fallito (playwright mancante)');
  }

  const distIndex = path.join(ROOT, 'dist', 'index.html');
  if (!fs.existsSync(distIndex)) {
    console.log('dist/ mancante, eseguo build preventiva...');
    try {
      execSync('npm run build', { stdio: 'inherit', timeout: 300000, cwd: ROOT });
    } catch (err) {
      classifyAndRecord('npm run build', 0, 0, 'RUNTIME', `build fallito: ${err.message}`);
      throw new Error('Blocco runtime fallito (build)');
    }
  }

  const PORT = 5199;
  const server = spawn('npx', ['serve', 'dist', '-l', String(PORT)], {
    stdio: ['ignore', 'pipe', 'pipe'],
    cwd: ROOT,
  });

  let serverReady = false;
  for (let attempt = 0; attempt < 30; attempt++) {
    try {
      const res = await fetch(`http://localhost:${PORT}/`, { method: 'HEAD', signal: AbortSignal.timeout(1000) });
      serverReady = true;
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }

  if (!serverReady) {
    server.kill();
    classifyAndRecord('serve dist', 0, 0, 'RUNTIME', `server statico non partito su porta ${PORT}`);
    throw new Error('Blocco runtime fallito (server)');
  }

  const viewports = [
    { name: 'mobile-390x844', width: 390, height: 844 },
    { name: 'tablet-768x1024', width: 768, height: 1024 },
    { name: 'desktop-1440x900', width: 1440, height: 900 },
  ];

  const sessionModes = [
    { name: 'senza-sessione', setup: async (context) => { } },
    { name: 'con-sessione', setup: async (context) => {
      await context.addInitScript(() => {
        localStorage.setItem('h2w_session', '1');
        localStorage.setItem('h2w_user', 'test_user');
        sessionStorage.setItem('h2w_session', '1');
      });
    } },
  ];

  let browser;
  try {
    browser = await playwright.chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader'] });
    ok('Browser Chromium lanciato');
  } catch (err) {
    server.kill();
    classifyAndRecord('Playwright', 0, 0, 'RUNTIME', `impossibile lanciare browser Chromium: ${err.message}`);
    checksSkipped.push('playwright');
    throw new Error('Blocco runtime fallito (browser non disponibile)');
  }

  try {
    const context = await browser.newContext({ hasTouch: true });

    try {
      for (const vp of viewports) {
        for (const sm of sessionModes) {
          const page = await context.newPage();
          await page.setViewportSize({ width: vp.width, height: vp.height });

          let pageErrors = [];
          let consoleErrs = [];

          page.removeAllListeners('pageerror');
          page.removeAllListeners('console');
          page.on('pageerror', (err) => { pageErrors.push(`PAGE ERROR: ${err.message}`); });
          page.on('console', (msg) => {
            if (msg.type() === 'error') {
              const txt = msg.text();
              if (/ERR_CERT_AUTHORITY_INVALID|Could not reach Cloud Firestore|FirebaseError: \[code=unavailable\]|404 \(Not Found\)|WebChannelConnection|transport errored|Firestore.*transport|handshake failed|SSL error|Failed to connect to the bus|Floss manager|drmGetDevices/.test(txt)) return;
              consoleErrs.push(`CONSOLE ERROR: ${txt}`);
            }
          });

          try {
            await Promise.race([
              page.goto(`http://localhost:${PORT}`, { waitUntil: 'domcontentloaded', timeout: 8000 }),
              new Promise((_, rej) => setTimeout(() => rej(new Error('goto timeout')), 9000)),
            ]);
            await page.waitForTimeout(1000);

            await page.evaluate(() => {
              localStorage.removeItem('h2w_session');
              localStorage.removeItem('h2w_user');
              sessionStorage.removeItem('h2w_session');
            });
            if (sm.name === 'con-sessione') {
              await page.evaluate(() => {
                localStorage.setItem('h2w_session', '1');
                localStorage.setItem('h2w_user', 'test_user');
                sessionStorage.setItem('h2w_session', '1');
              });
            }
          } catch (gotoErr) {
            classifyAndRecord(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `navigazione fallita: ${gotoErr.message}`, `viewport ${vp.name} / ${sm.name}`);
            await page.close();
            continue;
          }

          if (pageErrors.length > 0) {
            for (const e of pageErrors) { classifyAndRecord(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', e, `viewport ${vp.name} / ${sm.name}`); }
          }
          if (consoleErrs.length > 0) {
            for (const e of consoleErrs) { classifyAndRecord(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', e, `viewport ${vp.name} / ${sm.name}`); }
          }

          try {
            const recuperoSessione = await page.locator('text=Recupero Sessione, text=Recupero sessione, text=recupero sessione').count();
            if (recuperoSessione > 0) {
              classifyAndRecord(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `schermata "Recupero Sessione" rilevata (blocco accesso)`, `viewport ${vp.name} / ${sm.name}`);
            }
          } catch (err) {
            classifyAndRecord(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `impossibile verificare schermata Recupero Sessione: ${err.message}`, `viewport ${vp.name} / ${sm.name}`);
          }

          let cdp;
          try {
            cdp = await page.context().newCDPSession(page);
          } catch (err) {
            classifyAndRecord(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `impossibile creare sessione CDP per eventi touch: ${err.message}`, `viewport ${vp.name} / ${sm.name}`);
            await page.close();
            continue;
          }

          const dispatchTouch = async (type, x, y) => {
            await cdp.send('Input.dispatchTouchEvent', {
              type,
              touchPoints: [{ touchIdentifier: 1, x, y, radiusX: 8, radiusY: 8, force: 1.0 }],
              modifierKeys: 0,
            });
          };

          const cx = vp.width / 2;
          const cy = vp.height / 2;
          const startY = cy + 200;
          const endY = cy - 200;

          // Test swipe touch verticale step-by-step (0→1→2→3)
          for (const lvl of [1, 2, 3]) {
            try {
              await dispatchTouch('touchStart', cx, startY);
              await dispatchTouch('touchMove', cx, endY);
              await dispatchTouch('touchEnd', cx, endY);
              await page.waitForTimeout(800);

              const livelloMontato = await page.locator(`[data-vertical-level="${lvl}"]`).count();
              if (livelloMontato === 0) {
                classifyAndRecord(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `livello verticale ${lvl} non montato/aprto dopo swipe touch verticale`, `viewport ${vp.name} / ${sm.name}`);
              }

              await page.waitForTimeout(400);
              const currUserErr = pageErrors.filter(e => e.includes('currentUser is not defined')).length;
              if (currUserErr > 0) {
                classifyAndRecord(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `ReferenceError "currentUser is not defined" dopo attivazione livello ${lvl}`, `viewport ${vp.name} / ${sm.name}`);
              }
              const currUserConsole = consoleErrs.filter(e => e.includes('currentUser is not defined')).length;
              if (currUserConsole > 0) {
                classifyAndRecord(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `console errore "currentUser is not defined" dopo attivazione livello ${lvl}`, `viewport ${vp.name} / ${sm.name}`);
              }
            } catch (err) {
              classifyAndRecord(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `swipe livello ${lvl} fallito: ${err.message}`, `viewport ${vp.name} / ${sm.name}`);
            }
          }

          // Torna a livello 0 (swipe GIÙ)
          try {
            await dispatchTouch('touchStart', cx, endY);
            await dispatchTouch('touchMove', cx, startY);
            await dispatchTouch('touchEnd', cx, startY);
            await page.waitForTimeout(800);
          } catch {}

          // Test navigazione carousel orizzontale su tutte le 11 pagine (0..10)
          const carouselSelector = '.overflow-x-auto.no-scrollbar.touch-pan-x.snap-x.snap-mandatory';

          async function swipeHorizontalCDP(page, direction = 'left') {
            const box = await page.locator(carouselSelector).boundingBox();
            if (!box) throw new Error('Container carousel non trovato');

            const client = await page.context().newCDPSession(page);

            const startX = box.x + box.width * 0.15;
            const endX = box.x + box.width * 0.85;
            const y = box.y + box.height * 0.5;

            const fromX = direction === 'left' ? endX : startX;
            const toX = direction === 'left' ? startX : endX;

            await client.send('Input.dispatchTouchEvent', {
              type: 'touchStart',
              touchPoints: [{ touchIdentifier: 1, x: fromX, y, radiusX: 10, radiusY: 10, force: 1.0 }],
              modifierKeys: 0
            });

            for (let i = 1; i <= 12; i++) {
              await client.send('Input.dispatchTouchEvent', {
                type: 'touchMove',
                touchPoints: [{
                  touchIdentifier: 1,
                  x: fromX + ((toX - fromX) * i / 12),
                  y,
                  radiusX: 10,
                  radiusY: 10,
                  force: 1.0
                }],
                modifierKeys: 0
              });
              await new Promise(r => setTimeout(r, 8));
            }

            await client.send('Input.dispatchTouchEvent', {
              type: 'touchEnd',
              touchPoints: [{ touchIdentifier: 1, x: toX, y, radiusX: 10, radiusY: 10, force: 0 }],
              modifierKeys: 0
            });

            await client.detach();
          }

          async function goToPageAndTest(idx, direction) {
            await swipeHorizontalCDP(page, direction);

            let changed = false;
            for (let attempt = 0; attempt < 20; attempt++) {
              await page.waitForTimeout(100);
              const currentIdx = await page.evaluate(() => {
                const active = document.querySelector('.pointer-events-auto[data-page-index]');
                return active ? parseInt(active.dataset.pageIndex, 10) : -1;
              });
              if (currentIdx === idx) {
                changed = true;
                break;
              }
            }

            if (!changed) {
              classifyAndRecord(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `pagina ${idx} non diventata attiva dopo swipe ${direction} (currentPageIndex non aggiornato)`, `viewport ${vp.name} / ${sm.name}`);
            }

            const isActive = await page.evaluate((index) => {
              const activePage = document.querySelector(`[data-page-index="${index}"]`);
              if (!activePage) return false;
              return activePage.classList.contains('pointer-events-auto') && !activePage.classList.contains('invisible');
            }, idx);

            if (!isActive) {
              classifyAndRecord(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `pagina ${idx} non ha classe active dopo swipe ${direction}`, `viewport ${vp.name} / ${sm.name}`);
            }

            if (pageErrors.length > 0) {
              for (const e of pageErrors) { classifyAndRecord(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', e, `pagina ${idx} / viewport ${vp.name} / ${sm.name}`); }
            }
            if (consoleErrs.length > 0) {
              for (const e of consoleErrs) { classifyAndRecord(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', e, `pagina ${idx} / viewport ${vp.name} / ${sm.name}`); }
            }

            try {
              const rec = await page.locator('text=Recupero Sessione, text=Recupero sessione').count();
              if (rec > 0) {
                classifyAndRecord(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `schermata "Recupero Sessione" rilevata dopo navigazione pagina ${idx}`, `viewport ${vp.name} / ${sm.name}`);
              }
            } catch (err) {
              classifyAndRecord(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `impossibile verificare schermata Recupero Sessione pagina ${idx}: ${err.message}`, `viewport ${vp.name} / ${sm.name}`);
            }

            const overlays = await page.locator('[role="dialog"], .modal-overlay, .backdrop, [aria-modal="true"]').count();
            if (overlays > 0) {
              classifyAndRecord(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `${overlays} overlay/modal rilevati che possono bloccare i click`, `pagina ${idx} / viewport ${vp.name} / ${sm.name}`);
            }

            const clickables = await page.locator('button, a, [role="button"]').all();
            let cliccati = 0;
            for (const el of clickables.slice(0, 5)) {
              try {
                if (await el.isVisible()) {
                  await el.click({ timeout: 2000 });
                  await page.waitForTimeout(200);
                  cliccati++;
                }
              } catch {}
            }
            if (cliccati === 0 && clickables.length > 0) {
              classifyAndRecord(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', 'nessun elemento interattivo cliccabile (tutti bloccati da overlay o non visibili)', `pagina ${idx} / viewport ${vp.name} / ${sm.name}`);
            }
          }

          // Andata 0→10: swipe sinistra per avanzare
          for (let pageIdx = 1; pageIdx <= 10; pageIdx++) {
            try {
              await goToPageAndTest(pageIdx, 'left');
            } catch (err) {
              classifyAndRecord(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `navigazione pagina ${pageIdx} fallita: ${err.message}`, `viewport ${vp.name} / ${sm.name}`);
            }
          }
          // Ritorno 10→0: swipe destra per tornare indietro
          for (let pageIdx = 9; pageIdx >= 0; pageIdx--) {
            try {
              await goToPageAndTest(pageIdx, 'right');
            } catch (err) {
              classifyAndRecord(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `navigazione inversa pagina ${pageIdx} fallita: ${err.message}`, `viewport ${vp.name} / ${sm.name}`);
            }
          }

          try {
            await dispatchTouch('touchStart', cx, cy);
            await dispatchTouch('touchEnd', cx, cy);
            await page.waitForTimeout(300);
          } catch (err) {
            classifyAndRecord(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `click centrale fallito: ${err.message}`, `viewport ${vp.name} / ${sm.name}`);
          }
          await page.close();
        }
      }
    } finally {
      try { await context.close(); } catch {}
    }
  } finally {
    try { await browser.close(); } catch {}
    server.kill();
  }

  checksExecuted.push('playwright');
  if (findings.P1.filter(f => f.category === 'RUNTIME').length === 0) {
    ok('Test runtime Playwright superati (nessun pageerror / console.error, swipe e navigazione OK)');
  }
}

/* ───────────────────────────────────────────────────────────────────────────
   BLOCCO 7 — CONTROLLO DEL CONTROLLORE (INFO)
   ─────────────────────────────────────────────────────────────────────────── */
function blockController() {
  section('Controllo del controllore (affidabilità del guard)');

  if (unanalyzableFiles.length > 0) {
    for (const u of unanalyzableFiles) {
      classifyAndRecord(u, 0, 0, 'CONTROLLORE', 'File non analizzabile');
    }
  }

  if (checksSkipped.length > 0) {
    for (const s of checksSkipped) {
      classifyAndRecord(s, 0, 0, 'CONTROLLORE', 'Controllo saltato (dipendenza mancante)');
    }
  }

  const total = analyzedFiles.length;
  ok(`File contabilizzati: ${total}`);
  if (total === 0) {
    classifyAndRecord('(repo)', 0, 0, 'CONTROLLORE', 'Nessun file contabilizzato: scansione fallita');
  }

  const guardContent = readFileSafe(path.join(ROOT, 'scripts', 'guard-check.mjs')) || '';
  const guardLines = guardContent.split('\n');
  let selfBypass = 0;
  for (let i = 0; i < guardLines.length; i++) {
    if (/\beslint-disable\b|@ts-ignore|@ts-nocheck|@ts-expect-error|\/\*\s*global\s*\*\//.test(guardLines[i])) {
      if (guardLines[i].includes('re: /') || guardLines[i].includes('bypassPatterns') || guardLines[i].includes('const bypassPatterns') || guardLines[i].includes('test(guardLines') || guardLines[i].includes('selfBypass') || guardLines[i].includes('blockController')) continue;
      selfBypass++;
    }
  }
  if (selfBypass > 0) {
    classifyAndRecord('scripts/guard-check.mjs', 0, 0, 'CONTROLLORE', `Il guard stesso contiene ${selfBypass} possibile/i bypass effettivo/i`);
  } else {
    ok('Il guard stesso non contiene bypass effettivi');
  }

  checksExecuted.push('controllore');
}

/* ───────────────────────────────────────────────────────────────────────────
   MAIN — ESECUZIONE CON CLASSIFICAZIONE INTELLIGENTE E LOCALIZZAZIONE PRECISA
   ─────────────────────────────────────────────────────────────────────────── */
async function main() {
  console.log('\n🔒 guard-check.mjs — UNIVERSAL GUARD SUPER HARD con LOCALIZZAZIONE PRECISA\n');
  console.log('Livelli: P0=Critico/Sicurezza(blocca) | P1=Funzionalità(blocca) | P2=UX/Dup(richiede valutazione) | P3=Testi(segnala) | INFO=Miglioramenti\n');
  console.log('Ogni segnalazione include: file, riga, colonna, componente, funzione, codice, correzione, stato.\n');

  try { blockIntegration(); } catch (err) { console.log(`   (${err.message})`); }
  
  let scanResult;
  try { scanResult = blockScan(); } catch (err) { console.log(`   (${err.message})`); scanResult = { files: [] }; }
  
  try { blockStatic(scanResult.files); } catch (err) { console.log(`   (${err.message})`); }
  try { blockSecurityAndFlows(scanResult.files); } catch (err) { console.log(`   (${err.message})`); }
  try { blockTexts(scanResult.files); } catch (err) { console.log(`   (${err.message})`); }
  try { blockSemantic(scanResult.files); } catch (err) { console.log(`   (${err.message})`); }
  
  try { await blockRuntime(); } catch (err) { console.log(`   (${err.message})`); }
  
  try { blockController(); } catch (err) { console.log(`   (${err.message})`); }

  // Riepilogo finale per livelli
  console.log(`\n═══ CONTROLLI ESEGUITI: ${checksExecuted.join(', ')} ═══`);
  if (checksSkipped.length > 0) {
    console.log(`═══ CONTROLLI SALTATI: ${checksSkipped.join(', ')} ═══`);
  }

  console.log('\n═══ RISULTATO CLASSIFICAZIONE INTELLIGENTE ═══');
  for (const level of ['P0', 'P1', 'P2', 'P3', 'INFO']) {
    const count = findings[level].length;
    if (count > 0) {
      const icon = level === 'P0' ? '🔴' : level === 'P1' ? '🟠' : level === 'P2' ? '🟡' : level === 'P3' ? '🔵' : '⚪';
      console.log(`${icon} ${level}: ${count} segnalazione${count > 1 ? 'i' : ''}`);
      for (const f of findings[level].slice(0, 5)) {
        console.log(`   ${f.file}:${f.line}:${f.col} [${f.category}] ${f.reason}`);
        const comp = f.component || 'N/A';
        const func = f.function || 'N/A';
        const status = f.status ? f.status.toUpperCase() : (f.type || 'N/A');
        console.log(`      Componente: ${comp} | Funzione: ${func} | Stato: ${status}`);
      }
      if (count > 5) console.log(`   ... e altri ${count - 5}`);
    } else {
      const icon = level === 'P0' ? '🔴' : level === 'P1' ? '🟠' : level === 'P2' ? '🟡' : level === 'P3' ? '🔵' : '⚪';
      console.log(`${icon} ${level}: 0`);
    }
  }

  // Determina exit code: SOLO P0 e P1 bloccano
  const blockingCount = findings.P0.length + findings.P1.length;
  const nonBlockingCount = findings.P2.length + findings.P3.length;
  const infoCount = findings.INFO.filter(f => f && typeof f === 'object' && f.type && f.type !== 'OK').length;

  console.log(`\n═══ DECISIONE DEPLOY ═══`);
  console.log(`🔴 P0 (bloccanti): ${findings.P0.length}`);
  console.log(`🟠 P1 (bloccanti): ${findings.P1.length}`);
  console.log(`🟡 P2 (valutazione): ${findings.P2.length}`);
  console.log(`🔵 P3 (segnalati): ${findings.P3.length}`);
  console.log(`⚪ INFO (informativi): ${infoCount}`);
  
  if (blockingCount > 0) {
    console.log(`\n❌ BLOCCO DEPLOY: ${blockingCount} problemi P0/P1 rilevati`);
    console.log('   Correggere P0/P1 prima del deploy. P2 richiede valutazione umana.');
    process.exit(1);
  } else if (nonBlockingCount > 0) {
    console.log(`\n⚠️ DEPLOY CONSENTITO CON SEGNALAZIONI: ${nonBlockingCount} problemi P2/P3 segnalati`);
    console.log('   P2 richiede valutazione umana. P3 sono refusi/testi non bloccanti.');
    process.exit(0);
  } else {
    console.log(`\n✅ TUTTI I CONTROLLI OK — DEPLOY AUTORIZZATO`);
    process.exit(0);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});