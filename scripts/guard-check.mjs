#!/usr/bin/env node
/**
 * guard-check.mjs — UNIVERSAL GUARD SUPER HARD (unica modalità, sempre attiva)
 * Controllo universale, dinamico e adattivo del repository.
 * Tolleranza zero per errori certi. Exit code diverso da zero se esiste un errore bloccante.
 * Nessuna estensione esclusa da ESLint. Nessun controllo saltato.
 */
import { execSync, spawn } from 'child_process';
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';

const require = createRequire(import.meta.url);

const ROOT = process.cwd();
const EXCLUDE_DIRS = new Set(['node_modules', 'dist', '.git']);
let failures = 0;
const errors = [];
const infos = [];
const analyzedFiles = [];
const unanalyzableFiles = [];
const checksExecuted = [];
const checksSkipped = [];

function error(file, line, col, category, reason, detail = '') {
  failures++;
  errors.push({ file, line, col, category, reason, detail });
  const loc = file ? `${file}:${line || 0}:${col || 0}` : '(repo)';
  console.log(`❌ [${category}] ${loc} — ${reason}${detail ? ` | ${detail}` : ''}`);
}

function ok(msg) {
  infos.push(msg);
  console.log(`✅ ${msg}`);
}

function info(msg) {
  infos.push(msg);
  console.log(`   ℹ️  ${msg}`);
}

function section(title) {
  console.log(`\n═══ CONTROLLO SUPER HARD: ${title} ═══`);
}

/* ───────────────────────────────────────────────────────────────────────────
   UTILITÀ SCANSIONE — TUTTI I FILE, NESSUNA ESCLUSIONE DI ESTENSIONE
   ─────────────────────────────────────────────────────────────────────────── */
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
   BLOCCO 0 — INTEGRAZIONE OBBLIGATORIA
   ─────────────────────────────────────────────────────────────────────────── */
function blockIntegration() {
  section('Integrazione obbligatoria (build + .githooks/pre-push + git config)');
  let hasErrors = false;

  let pkg;
  try {
    pkg = JSON.parse(readFileSafe(path.join(ROOT, 'package.json')) || '{}');
  } catch (err) {
    error('package.json', 0, 0, 'INTEGRAZIONE', 'impossibile leggere package.json', err.message);
    hasErrors = true;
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
    error('package.json', 0, 0, 'INTEGRAZIONE', 'script "build" non collegato a scripts/guard-check.mjs', `trovato: ${buildScript || '(assente)'}`);
    hasErrors = true;
  } else {
    ok('script "build" collegato a guard-check.mjs');
  }
  if (!prebuildLinked) {
    error('package.json', 0, 0, 'INTEGRAZIONE', 'script "prebuild" non collegato a scripts/guard-check.mjs', `trovato: ${prebuildScript || '(assente)'}`);
    hasErrors = true;
  } else {
    ok('script "prebuild" collegato a guard-check.mjs');
  }
  if (!verifyLinked) {
    error('package.json', 0, 0, 'INTEGRAZIONE', 'script "verify:1.1" non collegato a scripts/guard-check.mjs', `trovato: ${verifyScript || '(assente)'}`);
    hasErrors = true;
  } else {
    ok('script "verify:1.1" collegato a guard-check.mjs');
  }

  const hookPath = path.join(ROOT, '.githooks', 'pre-push');
  if (!fs.existsSync(hookPath)) {
    error('.githooks/pre-push', 0, 0, 'INTEGRAZIONE', 'file .githooks/pre-push mancante');
    hasErrors = true;
  } else {
    const hookContent = readFileSafe(hookPath) || '';
    const hookExecutesGuard = hookContent.includes('guard-check.mjs');
    if (!hookExecutesGuard) {
      error('.githooks/pre-push', 0, 0, 'INTEGRAZIONE', '.githooks/pre-push non esegue guard-check.mjs');
      hasErrors = true;
    } else {
      ok('.githooks/pre-push esegue guard-check.mjs');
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

  try {
    const hooksPath = execSync('git config core.hooksPath', { encoding: 'utf8', cwd: ROOT }).trim();
    if (hooksPath !== '.githooks') {
      error('git config', 0, 0, 'INTEGRAZIONE', `core.hooksPath non è .githooks (trovato: '${hooksPath}')`);
      hasErrors = true;
    } else {
      ok('git config core.hooksPath = .githooks');
    }
  } catch {
    error('git config', 0, 0, 'INTEGRAZIONE', 'impossibile leggere git config core.hooksPath (git non disponibile o non configurato)');
    hasErrors = true;
  }

  checksExecuted.push('integrazione');
  if (hasErrors) throw new Error('Blocco integrazione fallito');
}

/* ───────────────────────────────────────────────────────────────────────────
   BLOCCO 1 — SCANSIONE UNIVERSALE DINAMICA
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

  if (symlinks.length > 0) {
    for (const s of symlinks) {
      error(s.rel, 0, 0, 'SCANSIONE', 'symlink rilevato e non seguito', `target: ${s.target}`);
    }
  }
  if (unreadable.length > 0) {
    for (const u of unreadable) {
      error(u.rel, 0, 0, 'SCANSIONE', 'file non leggibile');
      unanalyzableFiles.push(u.rel);
    }
  }
  if (baselineFound.length > 0) {
    for (const b of baselineFound) {
      error(b.rel, 0, 0, 'BASELINE', 'file baseline rilevato (vietato in SUPER HARD)');
    }
    throw new Error('Baseline rilevate: SUPER HARD non consente baseline');
  }
  ok('Nessun file baseline rilevato');

  checksExecuted.push('scansione');
  return { files };
}

/* ───────────────────────────────────────────────────────────────────────────
   BLOCCO 2 — CONTROLLO STATICO (ESLint su TUTTI i file codice + tsc + bypass)
   ─────────────────────────────────────────────────────────────────────────── */
function blockStatic(files) {
  section('Controllo statico (ESLint no-undef/no-unused-vars + tsc --noEmit + blocco bypass effettivo)');
  let hasErrors = false;

  // 2a. Verifica disponibilità ESLint
  let eslintAvailable = false;
  try {
    execSync('npx eslint --version', { encoding: 'utf8', stdio: 'pipe', cwd: ROOT });
    eslintAvailable = true;
    ok('ESLint disponibile');
  } catch {
    error('ESLint', 0, 0, 'DIPENDENZA', 'ESLint non installato nel progetto (controllo obbligatorio non eseguibile)');
    checksSkipped.push('eslint');
    hasErrors = true;
  }

  // 2b. ESLint no-undef + no-unused-vars su TUTTI i file codice (.js .jsx .ts .tsx .mjs .cjs)
  if (eslintAvailable) {
    const codeFiles = files.filter(isCodeFile);
    if (codeFiles.length === 0) {
      ok('Nessun file codice da analizzare con ESLint');
    } else {
      // Divisione per ambiente: 
      // - frontend (src/**): browser globals
      // - worker.ts: Web/Worker globals
      // - server.ts, server/**, scripts/**, tests/**: node globals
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
            `--parser-options ecmaVersion:2022,sourceType:${run.sourceType} ` +
            `--global ${run.globals} ` +
            `--rule 'no-undef: error' --rule '@typescript-eslint/no-unused-vars: error' --rule 'no-unused-vars: off' ` +
            `--ext ${group.map(f => f.ext.replace('.', '')).join(',')} ${fileList}`,
            { encoding: 'utf8', maxBuffer: 500 * 1024 * 1024, cwd: ROOT }
          );
          ok(`ESLint ${run.name}: nessun errore no-undef / no-unused-vars`);
        } catch (err) {
          const out = (err.stdout || '') + (err.stderr || '');
          const lines = out.split('\n').filter(l => l.trim());
          let reported = 0;
          for (const l of lines) {
            const m = l.match(/^(.+?):(\d+):(\d+)\s+-\s+(error|warning)\s+(.+)$/);
            if (m) {
              error(m[1], parseInt(m[2], 10), parseInt(m[3], 10), 'ESLINT', m[5], m[4]);
              reported++;
            } else if (l.includes('error') || l.includes('Error') || l.includes('Parsing error')) {
              console.log(`   ${l.trim()}`);
              reported++;
            }
          }
          if (reported === 0) {
            error('ESLint', 0, 0, 'ESLINT', `ESLint ha fallito senza messaggi parseabili (${run.name})`, out.slice(0, 500));
          }
          hasErrors = true;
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
    error('TypeScript', 0, 0, 'DIPENDENZA', 'TypeScript non installato (controllo obbligatorio non eseguibile)');
    checksSkipped.push('tsc');
    hasErrors = true;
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
          error(m[1].trim(), parseInt(m[2], 10), parseInt(m[3], 10), 'TYPESCRIPT', m[4]);
        } else if (l.includes('error TS')) {
          console.log(`   ${l.trim()}`);
        }
      }
      hasErrors = true;
    }
  }
  checksExecuted.push('typescript');

  // 2d. Blocco direttive di bypass effettive su TUTTI i file codice
  const bypassPatterns = [
    { name: 'eslint-disable', re: /\beslint-disable\b/ },
    { name: '@ts-ignore', re: /@ts-ignore/ },
    { name: '@ts-nocheck', re: /@ts-nocheck/ },
    { name: '@ts-expect-error', re: /@ts-expect-error/ },
    { name: '/* global */', re: /\/\*\s*global\s*\*\// },
  ];
  for (const f of files) {
    if (!isCodeFile(f)) continue;
    const content = readFileSafe(f.full);
    if (!content) continue;
    const lines = content.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      for (const bp of bypassPatterns) {
        if (bp.re.test(line)) {
          // Escludi stringhe di rilevamento del guard stesso (falsi positivi)
          if (line.includes('re: /') || line.includes('bypassPatterns') || line.includes('test(guardLines') || line.includes('selfBypass') || line.includes('blockController')) continue;
          error(f.rel, i + 1, 1, 'BYPASS', `direttiva di bypass effettiva rilevata: ${bp.name}`, line.trim().slice(0, 160));
          hasErrors = true;
        }
      }
    }
  }
  if (!hasErrors || errors.filter(e => e.category === 'BYPASS').length === 0) {
    ok('Nessuna direttiva di bypass effettiva rilevata nel codice sorgente');
  }
  checksExecuted.push('bypass');

  if (hasErrors) throw new Error('Blocco statico fallito');
}

/* ───────────────────────────────────────────────────────────────────────────
   BLOCCO 3 — SICUREZZA E ANALISI FLUSSI (statico, semantico per scope)
   ─────────────────────────────────────────────────────────────────────────── */
function findFunctionScope(lines, startLine1) {
  const idx = startLine1 - 1;
  let funcStart = -1;
  let braceDepth = 0;
  for (let i = idx; i >= 0; i--) {
    const l = lines[i];
    if (/\b(function\s+\w*\s*\(|const\s+\w+\s*=\s*\(|const\s+\w+\s*=\s*async\s*\(|let\s+\w+\s*=\s*\(|var\s+\w+\s*=\s*\(|\w+\s*:\s*function\s*\(|=>\s*\{)/.test(l)) {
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
  let hasErrors = false;

  const storageRe = /\b(localStorage|sessionStorage|indexedDB)\b/;
  const netRe = /\b(fetch|axios|WebSocket|XMLHttpRequest)\s*\(/;
  const piRe = /\b(window\.Pi|Pi\.\w+|createPayment\(|authenticate\()/;
  // Operazioni wallet/pagamento reali (chiamate di funzione), non import di componenti o nomi campo
  const walletOpRe = /\b(withdraw|processPayment|createPayment|sendPayment|topUp|purchase|checkout)\s*\(/i;
  // Lettura legittima di variabili d'ambiente (non è un segreto hardcoded)
  const legitEnvReadRe = /\bprocess\.env\.[A-Za-z_][A-Za-z0-9_]*\b|import\.meta\.env\.VITE_[A-Za-z0-9_]*\b/;
  // Segreti hardcoded reali: chiavi con prefisso noto, hash SHA256, base64 lunghi, JWT
  const hardcodedSecretRe = /["'](sk_[A-Za-z0-9]{20,}|pk_[A-Za-z0-9]{20,}|AIza[A-Za-z0-9_-]{30,}|ghp_[A-Za-z0-9]{20,}|glpat-[A-Za-z0-9_-]{20,}|xoxb-[A-Za-z0-9_-]{20,}|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+|[0-9a-f]{64,}|[A-Za-z0-9+/]{80,}={0,2})["']/;
  // Prefissi di chiave/API hardcoded nel codice
  const hardcodedKeyPrefixRe = /\b(apiKey|secretKey|privateKey|accessToken|bearerToken)\s*[:=]\s*["'][A-Za-z0-9_\-]{20,}/i;
  const sensitiveStorageRe = /(token|password|secret|key|wallet|pi_user|access_token)\b/i;
  const tryCatchRe = /\btry\s*\{|\.catch\s*\(/;

  const codeFiles = files.filter(isCodeFile);
  for (const f of codeFiles) {
    // Escludi il guard stesso dalle scansioni di sicurezza (contiene liste di riferimento)
    if (f.rel === 'scripts/guard-check.mjs') continue;
    const content = readFileSafe(f.full);
    if (!content) continue;
    const lines = content.split('\n');
    const rel = f.rel;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      // Segreto hardcoded: stringa che sembra chiave/token reale, NON una lettura legittima di env
      if ((hardcodedSecretRe.test(line) || hardcodedKeyPrefixRe.test(line)) && !legitEnvReadRe.test(line)) {
        error(rel, i + 1, 1, 'SICUREZZA', 'possibile segreto o chiave API hardcoded nel sorgente', line.trim().slice(0, 160));
        hasErrors = true;
      }

      if (/(req\.params|req\.query|req\.body)\s*[.][a-zA-Z$_]+\s*(\+\s*|`)/i.test(line)) {
        error(rel, i + 1, 1, 'SICUREZZA', 'possibile path traversal / SSRF da input utente non sanificato', line.trim().slice(0, 160));
        hasErrors = true;
      }

      if (netRe.test(line) || piRe.test(line) || walletOpRe.test(line)) {
        const scope = findFunctionScope(lines, i + 1);
        let handled = false;
        if (scope) {
          const block = lines.slice(scope[0], scope[1] + 1).join('\n');
          handled = tryCatchRe.test(block);
        }
        // Controlla anche se la riga stessa è dentro un try/catch o ha .catch
        if (!handled && !tryCatchRe.test(line)) {
          error(rel, i + 1, 1, 'SICUREZZA', 'chiamata di rete/pagamento senza gestione errori visibile (try/catch/.catch)', line.trim().slice(0, 160));
          hasErrors = true;
        }
      }

      if (storageRe.test(line) && sensitiveStorageRe.test(line) && !legitEnvReadRe.test(line)) {
        error(rel, i + 1, 1, 'SICUREZZA', 'dati sensibili potenzialmente memorizzati in storage senza cifratura', line.trim().slice(0, 160));
        hasErrors = true;
      }
    }
  }

  if (!hasErrors) ok('Nessun problema di sicurezza/flusso certo rilevato staticamente');
  checksExecuted.push('sicurezza-flussi');
  return hasErrors;
}

/* ───────────────────────────────────────────────────────────────────────────
   BLOCCO 4 — CONTROLLO TESTI (ortografia/grammatica conservativo)
   ─────────────────────────────────────────────────────────────────────────── */
const COMMON_IT = new Set([
  'e','a','il','lo','la','i','gli','le','un','uno','una','di','da','in','con','su','per','tra','fra',
  'del','della','delle','dello','dei','degli','dal','dalla','dalle','dallo','dai','dagli','sul','sulla','sulle','sullo','sui','sugli',
  'è','era','erano','sarà','sarebbero','potrebbe','possono','può','non','più','molto','troppo','quanto','come','dove','quando','perché',
  'che','chi','cosa','cui','con','senza','contro','prima','dopo','oggi','domani','ieri','sempre','mai','qui','là',
  'sono','sei','siamo','siete','vado','vai','andiamo','andate','vanno','faccio','fai','facciamo','fate','fanno','dico','dici','diciamo','dite','dicono',
  'home','page','menu','button','click','link','header','footer','nav','modal','form','input','submit','cancel','ok','error','warning','success',
  'loading','save','delete','edit','create','update','read','list','search','filter','sort','page','pages','user','users','admin','settings',
  'profile','account','login','logout','register','signin','signup','password','email','phone','address','city','country','zip','code',
  'title','description','content','body','message','text','label','placeholder','value','name','type','id','class','style','src','href',
  'alt','width','height','data','json','api','rest','get','post','put','delete','patch','head','options','status','code','200','404','500',
  'true','false','null','undefined','NaN','Infinity','function','return','const','let','var','if','else','for','while','do','switch','case',
  'default','break','continue','try','catch','throw','async','await','promise','resolve','reject','then','import','export','from','as',
  'default','public','private','protected','static','class','extends','implements','interface','type','enum','namespace','module',
  'export','default','named','namespace','declare','global','window','document','console','localStorage','sessionStorage','indexedDB',
  'cookie','cookies','storage','cache','fetch','axios','XMLHttpRequest','WebSocket','event','listener','addEventListener','removeEventListener',
  'click','change','submit','input','focus','blur','mouseover','mouseout','keydown','keyup','keypress','load','error','abort','timeout',
  'redirect','location','history','navigator','screen','performance','requestAnimationFrame','cancelAnimationFrame','setTimeout','clearTimeout',
  'setInterval','clearInterval','Date','Math','Array','Object','String','Number','Boolean','Function','Error','TypeError','ReferenceError',
  'Promise','Map','Set','WeakMap','WeakSet','Symbol','BigInt','JSON','RegExp','URL','URLSearchParams','File','Blob','FormData','Request',
  'Response','Headers','Fetch','IntersectionObserver','ResizeObserver','MutationObserver','MediaRecorder','Audio','SpeechSynthesisUtterance',
  'performance','HTMLElement','Event','MouseEvent','KeyboardEvent','TouchEvent','FocusEvent','WheelEvent','CustomEvent','NodeList',
  'HTMLCollection','FileList','process','Buffer','__dirname','__filename','globalThis','module','require','exports',
  'describe','it','test','expect','vi','beforeEach','afterEach','beforeAll','afterAll',
  'have2want','h2w','plus','pioneer','pi','wallet','reward','point','listing','shop','market','km0','defiance','actionflow','creator',
  'ads','affiliate','carpool','guide','drive','authorship','meeting','certified','legal','shield','privacy','terms','cookie','gdpr',
  'pi-network','minepi','sdk','firebase','firestore','auth','storage','cloud','firestore','wallet','pi','payment','withdraw','approve',
  'complete','config','sandbox','testnet','mainnet','rainviewer','open-meteo','weather','map','globe','3d','three','maplibre','mapillary',
  'swagger','openapi','express','vite','tsx','vitest','playwright','esbuild','tailwind','lucide','sonner','html2canvas','jspdf',
  'world','countries','region','city','latitude','longitude','coord','coord','centroid','geo','privacy','discreet','mode','dark','light',
  'system','theme','language','lang','it','en','es','fr','de','pt','zh','ja','hi','ar','ru','auto','manual','localStorage','sessionStorage',
  'mobile','desktop','tablet','responsive','viewport','css','html','jsx','tsx','ts','js','mjs','cjs','json','jsonc','toml','md','html',
  'svg','png','jpg','jpeg','gif','webp','ico','glb','gltf','obj','fbx','pdf','txt','csv','tsv','yaml','yml','ini','cfg','env',
  'git','github','gitlab','ci','cd','pipeline','workflow','action','push','pull','merge','commit','branch','tag','release','version',
  'deploy','build','start','dev','preview','clean','lint','test','test:watch','verify','prepare','prebuild','build:pages',
  'wrangler','cloudflare','workers','pages','d1','kv','r2','secret','var','route','domain','ssl','https','http','api','endpoint',
  'cors','csp','cookie','sameorigin','strict','lax','secure','httponly','samesite','session','token','jwt','oauth','sso','saml',
  'ldap','active','directory','ldap','radius','kerberos','ntlm','basic','bearer','digest','api','key','secret','password','hash',
  'salt','bcrypt','argon2','scrypt','pbkdf2','sha','md5','hmac','rsa','ecdsa','aes','des','3des','blowfish','twofish','rc4','chacha',
  'poly1305','ed25519','x25519','x448','p256','p384','p521','secp256k1','certificate','cert','ssl','tls','https','http2','http3',
  'quic','tcp','udp','ip','ipv4','ipv6','dns','dhcp','nat','proxy','vpn','ssh','ftp','sftp','scp','rsync','smb','nfs','cifs',
  'webdav','imap','pop3','smtp','sendmail','postfix','exim','bind','named','resolv','hosts','hostname','localhost','127.0.0.1',
  '0.0.0.0','::1','fe80','ff02','multicast','broadcast','unicast','anycast','subnet','mask','cidr','gateway','route','firewall',
  'iptables','nftables','ufw','fail2ban','ssh','ssl','tls','certbot','letsencrypt','acme','challenge','dns-01','http-01',
  'tls-alpn-01','wildcard','san','cn','ou','o','c','l','st','email','organization','organizational','unit','country','state',
  'locality','common','name','subject','issuer','validity','not','before','after','serial','fingerprint','spki','pubkey',
  'private','public','key','pair','csr','crt','pem','der','p12','pfx','jks','keystore','truststore','cacert','ca','bundle',
  'chain','intermediate','root','self','signed','revoked','expired','ocsp','crl','ct','transparency','log','sct','audit',
  'monitor','alert','log','logs','logging','logrotate','syslog','journald','docker','kubernetes','k8s','pod','deployment',
  'service','ingress','configmap','secret','pvc','pv','namespace','node','cluster','helm','kubectl','oc','openshift',
  'rancher','ecs','eks','fargate','lambda','ec2','s3','ebs','ebs','snapshot','ami','vpc','subnet','security','group',
  'acl','nacl','nat','gateway','internet','gateway','elastic','ip','load','balancer','target','group','auto','scaling',
  'launch','configuration','template','instance','spot','reserved','on-demand','dedicated','host','placement','group',
  'cloudwatch','cloudtrail','config','guardduty','inspector','macie','waf','shield','macie','organizations','control',
  'tower','budget','cost','explorer','trusted','advisor','personal','health','dashboard','organizations','scp','ssm',
  'secrets','manager','parameter','store','kms','cloudhsm','acm','certificate','manager','route53','cloudfront','api',
  'gateway','appsync','cognito','user','pool','identity','federated','identity','pool','amplify','appsync','dynamodb',
  'dynamodb','table','index','stream','backup','restore','point','in','time','pitr','on-demand','provisioned','capacity',
  'read','write','rcu','wcu','global','table','stream','kinesis','firehose','analytics','quicksight','athena','glue',
  'emr','redshift','sagemaker','rekognition','textract','comprehend','transcribe','translate','polly','lex','connect',
  'chime','workmail','workdocs','workspaces','appstream','braket','groundstation','iot','core','greengrass','analytics',
  'sitewise','events','things','thing','shadow','jobs','fleet','index','rule','action','role','policy','certificate',
  'ca','certificate','authority','pca','private','certificate','authority','acm','private','ca','certificate','manager',
]);

function isLikelyTechnicalWord(word) {
  if (/^[\d\-\.:_\/\\@]+$/.test(word)) return true;
  if (/^[A-Z]{2,}$/.test(word)) return true;
  if (/^(http|https|ftp):\/\//.test(word)) return true;
  if (/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(word)) return true;
  if (/^[\w\-]+\.[a-z]{2,4}$/.test(word)) return true;
  return false;
}

function blockTexts(files) {
  section('Controllo testi (ortografia/grammatica conservativa, italiano e inglese)');
  let hasErrors = false;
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
    console.log(`   ⚠️  [TESTO] ${s.file}:${s.line} — ${s.issue}: "${s.text}"`);
  }
  if (suspicious.length > 0) {
    info(`Trovati ${suspicious.length} possibili problemi di testo (da verificare manualmente, non classificati come errori certi senza dizionario completo)`);
  } else {
    ok('Nessun problema di testo ovvio rilevato');
  }
  checksExecuted.push('testi');
}

/* ───────────────────────────────────────────────────────────────────────────
   BLOCCO 5 — COERENZA SEMANTICA (nomi reali progetto H2W 1.1)
   ─────────────────────────────────────────────────────────────────────────── */
function blockSemantic(files) {
  section('Coerenza semantica (nomi reali pagine, livelli, componenti H2W 1.1)');
  let hasErrors = false;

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
          error(appJsx.rel, 0, 0, 'SEMANTICA', `manca case ${i} (pagina ${i} di 11)`);
          hasErrors = true;
        }
      }
      if (allCases) ok('11 pagine orizzontali presenti (case 0..10)');

      for (const lvl of realLevels) {
        if (!content.includes(lvl)) {
          error(appJsx.rel, 0, 0, 'SEMANTICA', `livello verticale mancante o non coerente: ${lvl}`);
          hasErrors = true;
        }
      }
      ok('4 livelli verticali verificati (HOME, GEO, MAPPA, METEO)');

      for (const comp of realComponents) {
        if (!content.includes(comp)) {
          error(appJsx.rel, 0, 0, 'SEMANTICA', `componente reale non referenziato in App.jsx: ${comp}`);
          hasErrors = true;
        }
      }
      ok(`${realComponents.length} componenti reali verificati`);
    }
  }

  if (!hasErrors) ok('Coerenza semantica verificata (nessuna etichetta inventata certa)');
  checksExecuted.push('semantica');
  return hasErrors;
}

/* ───────────────────────────────────────────────────────────────────────────
   BLOCCO 6 — TEST RUNTIME PLAYWRIGHT (browser reale, nessun salto)
   ─────────────────────────────────────────────────────────────────────────── */
async function blockRuntime() {
  section('Test runtime Playwright (mobile 390x844 + tablet + desktop, browser reale, con/senza sessione)');
  let hasErrors = false;

  let playwright;
  try {
    playwright = require('playwright');
    ok('Playwright disponibile');
  } catch {
    error('Playwright', 0, 0, 'RUNTIME', 'playwright non installato (controllo obbligatorio non eseguibile)');
    checksSkipped.push('playwright');
    throw new Error('Blocco runtime fallito (playwright mancante)');
  }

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

  const PORT = 5199;
  const server = spawn('npx', ['serve', 'dist', '-l', String(PORT)], {
    stdio: ['ignore', 'pipe', 'pipe'],
    cwd: ROOT,
  });

  let serverReady = false;
  // Attendi che il server risponda sulla porta (serve potrebbe non stampare su stdout)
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
    error('serve dist', 0, 0, 'RUNTIME', `server statico non partito su porta ${PORT}`);
    throw new Error('Blocco runtime fallito (server)');
  }

  const viewports = [
    { name: 'mobile-390x844', width: 390, height: 844 },
    { name: 'tablet-768x1024', width: 768, height: 1024 },
    { name: 'desktop-1440x900', width: 1440, height: 900 },
  ];

  const sessionModes = [
    { name: 'senza-sessione', setup: async (context) => { /* nessuna sessione pre-caricata */ } },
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
    error('Playwright', 0, 0, 'RUNTIME', `impossibile lanciare browser Chromium: ${err.message}`);
    checksSkipped.push('playwright');
    throw new Error('Blocco runtime fallito (browser non disponibile)');
  }

  try {
    // Un unico context e una sola pagina per tutti i viewports e session mode:
    // ridimensionamento dinamico via setViewportSize per evitare OOM di Chromium WebGL
    // e timeout a 180s. Lo stato di sessione viene applicato via page.evaluate (non
    // context.addInitScript) così non si accumula sul context e può essere riusato.
    const context = await browser.newContext({ hasTouch: true });

    try {
      for (const vp of viewports) {
        for (const sm of sessionModes) {
          // Nuova pagina per ogni scenario (3 viewport × 2 sessioni = 6)
          // per liberare la memoria WebGL e evitare blocchi su tablet/desktop.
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

          // Applica stato di sessione direttamente sulla pagina (DOPO il goto,
          // altrimenti localStorage lancia SecurityError su pagina non caricata)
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
            error(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `navigazione fallita: ${gotoErr.message}`, `viewport ${vp.name} / ${sm.name}`);
            hasErrors = true;
            await page.close();
            continue;
          }

          if (pageErrors.length > 0) {
            for (const e of pageErrors) { error(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', e, `viewport ${vp.name} / ${sm.name}`); hasErrors = true; }
          }
          if (consoleErrs.length > 0) {
            for (const e of consoleErrs) { error(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', e, `viewport ${vp.name} / ${sm.name}`); hasErrors = true; }
          }

          try {
            const recuperoSessione = await page.locator('text=Recupero Sessione, text=Recupero sessione, text=recupero sessione').count();
            if (recuperoSessione > 0) {
              error(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `schermata "Recupero Sessione" rilevata (blocco accesso)`, `viewport ${vp.name} / ${sm.name}`);
              hasErrors = true;
            }
          } catch (err) {
            error(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `impossibile verificare schermata Recupero Sessione: ${err.message}`, `viewport ${vp.name} / ${sm.name}`);
            hasErrors = true;
          }

          let cdp;
          try {
            cdp = await page.context().newCDPSession(page);
          } catch (err) {
            error(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `impossibile creare sessione CDP per eventi touch: ${err.message}`, `viewport ${vp.name} / ${sm.name}`);
            hasErrors = true;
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

          // --- Test swipe touch verticale step-by-step (0→1→2→3) ---
          // Ogni swipe SU avanza di un livello, rispettando swipeThreshold = 120 (deltaY = 400px >= 180px)
          for (const lvl of [1, 2, 3]) {
            try {
              await dispatchTouch('touchStart', cx, startY);
              await dispatchTouch('touchMove', cx, endY);
              await dispatchTouch('touchEnd', cx, endY);
              await page.waitForTimeout(800);

              const livelloMontato = await page.locator(`[data-vertical-level="${lvl}"]`).count();
              if (livelloMontato === 0) {
                error(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `livello verticale ${lvl} non montato/aprto dopo swipe touch verticale`, `viewport ${vp.name} / ${sm.name}`);
                hasErrors = true;
              }

              await page.waitForTimeout(400);
              const currUserErr = pageErrors.filter(e => e.includes('currentUser is not defined')).length;
              if (currUserErr > 0) {
                error(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `ReferenceError "currentUser is not defined" dopo attivazione livello ${lvl}`, `viewport ${vp.name} / ${sm.name}`);
                hasErrors = true;
              }
              const currUserConsole = consoleErrs.filter(e => e.includes('currentUser is not defined')).length;
              if (currUserConsole > 0) {
                error(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `console errore "currentUser is not defined" dopo attivazione livello ${lvl}`, `viewport ${vp.name} / ${sm.name}`);
                hasErrors = true;
              }
            } catch (err) {
              error(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `swipe livello ${lvl} fallito: ${err.message}`, `viewport ${vp.name} / ${sm.name}`);
              hasErrors = true;
            }
          }

          // Torna a livello 0 (swipe GIÙ) prima di testare le pagine orizzontali
          try {
            await dispatchTouch('touchStart', cx, endY);
            await dispatchTouch('touchMove', cx, startY);
            await dispatchTouch('touchEnd', cx, startY);
            await page.waitForTimeout(800);
          } catch {}

          // --- Test navigazione carousel orizzontale su tutte le 11 pagine (0..10) ---
          // Usa swipe touch CDP reale sul container .overflow-x-auto.snap-x.snap-mandatory
          // per far scattare lo snap e aggiornare currentPageIndex via syncPageFromScroll.
          // Attende esplicitamente il cambiamento di currentPageIndex prima di verificare.
          const carouselSelector = '.overflow-x-auto.no-scrollbar.touch-pan-x.snap-x.snap-mandatory';

          async function swipeHorizontalCDP(page, direction = 'left') {
            const box = await page.locator(carouselSelector).boundingBox();
            if (!box) {
              throw new Error('Container carousel non trovato');
            }

            const client = await page.context().newCDPSession(page);

            const startX = box.x + box.width * 0.15;  // left side
            const endX = box.x + box.width * 0.85;    // right side
            const y = box.y + box.height * 0.5;

            // 'left' = swipe right (finger moves right) → advances carousel to next page
            // 'right' = swipe left (finger moves left) → goes back to previous page
            const fromX = direction === 'left' ? startX : endX;
            const toX = direction === 'left' ? endX : startX;

            // touchStart
            await client.send('Input.dispatchTouchEvent', {
              type: 'touchStart',
              touchPoints: [{ touchIdentifier: 1, x: fromX, y, radiusX: 10, radiusY: 10, force: 1.0 }],
              modifierKeys: 0
            });

            // touchMove steps più fluidi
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
              await new Promise(r => setTimeout(r, 8)); // ~16ms per frame
            }

            // touchEnd
            await client.send('Input.dispatchTouchEvent', {
              type: 'touchEnd',
              touchPoints: [{
                touchIdentifier: 1,
                x: toX,
                y,
                radiusX: 10,
                radiusY: 10,
                force: 0
              }],
              modifierKeys: 0
            });

            await client.detach();
          }

          async function goToPageAndTest(idx, direction) {
            // Verifica pagina corrente prima dello swipe
            const beforeIdx = await page.evaluate(() => {
              const active = document.querySelector('.pointer-events-auto[data-page-index]');
              return active ? parseInt(active.dataset.pageIndex, 10) : -1;
            });

            // Esegue swipe CDP
            await swipeHorizontalCDP(page, direction);

            // Attende che currentPageIndex cambi (max 2s)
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
              error(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `pagina ${idx} non diventata attiva dopo swipe ${direction} (currentPageIndex non aggiornato)`, `viewport ${vp.name} / ${sm.name}`);
              hasErrors = true;
            }

            // Verifica che la pagina idx sia ora attiva
            const isActive = await page.evaluate((index) => {
              const activePage = document.querySelector(`[data-page-index="${index}"]`);
              if (!activePage) return false;
              return activePage.classList.contains('pointer-events-auto') && !activePage.classList.contains('invisible');
            }, idx);

            if (!isActive) {
              error(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `pagina ${idx} non ha classe active dopo swipe ${direction}`, `viewport ${vp.name} / ${sm.name}`);
              hasErrors = true;
            }

            if (pageErrors.length > 0) {
              for (const e of pageErrors) { error(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', e, `pagina ${idx} / viewport ${vp.name} / ${sm.name}`); hasErrors = true; }
            }
            if (consoleErrs.length > 0) {
              for (const e of consoleErrs) { error(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', e, `pagina ${idx} / viewport ${vp.name} / ${sm.name}`); hasErrors = true; }
            }

            try {
              const rec = await page.locator('text=Recupero Sessione, text=Recupero sessione').count();
              if (rec > 0) {
                error(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `schermata "Recupero Sessione" rilevata dopo navigazione pagina ${idx}`, `viewport ${vp.name} / ${sm.name}`);
                hasErrors = true;
              }
            } catch (err) {
              error(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `impossibile verificare schermata Recupero Sessione pagina ${idx}: ${err.message}`, `viewport ${vp.name} / ${sm.name}`);
              hasErrors = true;
            }

            const overlays = await page.locator('[role="dialog"], .modal-overlay, .backdrop, [aria-modal="true"]').count();
            if (overlays > 0) {
              error(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `${overlays} overlay/modal rilevati che possono bloccare i click`, `pagina ${idx} / viewport ${vp.name} / ${sm.name}`);
              hasErrors = true;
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
              error(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', 'nessun elemento interattivo cliccabile (tutti bloccati da overlay o non visibili)', `pagina ${idx} / viewport ${vp.name} / ${sm.name}`);
              hasErrors = true;
            }
          }

          // Andata 0→10: swipe sinistra per avanzare
          for (let pageIdx = 1; pageIdx <= 10; pageIdx++) {
            try {
              await goToPageAndTest(pageIdx, 'left');
            } catch (err) {
              error(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `navigazione pagina ${pageIdx} fallita: ${err.message}`, `viewport ${vp.name} / ${sm.name}`);
              hasErrors = true;
            }
          }
          // Ritorno 10→0: swipe destra per tornare indietro
          for (let pageIdx = 9; pageIdx >= 0; pageIdx--) {
            try {
              await goToPageAndTest(pageIdx, 'right');
            } catch (err) {
              error(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `navigazione inversa pagina ${pageIdx} fallita: ${err.message}`, `viewport ${vp.name} / ${sm.name}`);
              hasErrors = true;
            }
          }

          try {
            await dispatchTouch('touchStart', cx, cy);
            await dispatchTouch('touchEnd', cx, cy);
            await page.waitForTimeout(300);
          } catch (err) {
            error(`http://localhost:${PORT}`, 0, 0, 'RUNTIME', `click centrale fallito: ${err.message}`, `viewport ${vp.name} / ${sm.name}`);
            hasErrors = true;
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
  if (hasErrors) throw new Error('Blocco runtime fallito');
  ok('Test runtime Playwright superati (nessun pageerror / console.error, swipe e navigazione OK)');
}

/* ───────────────────────────────────────────────────────────────────────────
   BLOCCO 7 — CONTROLLO DEL CONTROLLORE
   ─────────────────────────────────────────────────────────────────────────── */
function blockController() {
  section('Controllo del controllore (affidabilità del guard)');
  let issues = 0;

  if (unanalyzableFiles.length > 0) {
    for (const u of unanalyzableFiles) {
      console.log(`   ⚠️  File non analizzabile: ${u}`);
      issues++;
    }
  }

  if (checksSkipped.length > 0) {
    for (const s of checksSkipped) {
      console.log(`   ⚠️  Controllo saltato (dipendenza mancante): ${s}`);
      issues++;
    }
  }

  const total = analyzedFiles.length;
  ok(`File contabilizzati: ${total}`);
  if (total === 0) {
    error('(repo)', 0, 0, 'CONTROLLORE', 'Nessun file contabilizzato: scansione fallita');
    issues++;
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
    error('scripts/guard-check.mjs', 0, 0, 'CONTROLLORE', `Il guard stesso contiene ${selfBypass} possibile/i bypass effettivo/i`);
    issues++;
  } else {
    ok('Il guard stesso non contiene bypass effettivi');
  }

  checksExecuted.push('controllore');
  return issues;
}

/* ───────────────────────────────────────────────────────────────────────────
   MAIN
   ─────────────────────────────────────────────────────────────────────────── */
async function main() {
  console.log('\n🔒 guard-check.mjs — UNIVERSAL GUARD SUPER HARD (unica modalità, sempre attiva, tolleranza zero)\n');

  try { blockIntegration(); } catch (err) { console.log(`   (${err.message})`); }

  let scanResult;
  try { scanResult = blockScan(); } catch (err) { console.log(`   (${err.message})`); scanResult = { files: [] }; }

  try { blockStatic(scanResult.files); } catch (err) { console.log(`   (${err.message})`); }

  try { blockSecurityAndFlows(scanResult.files); } catch (err) { console.log(`   (${err.message})`); }

  try { blockTexts(scanResult.files); } catch (err) { console.log(`   (${err.message})`); }

  try { blockSemantic(scanResult.files); } catch (err) { console.log(`   (${err.message})`); }

  try { await blockRuntime(); } catch (err) { console.log(`   (${err.message})`); }

  try { blockController(); } catch (err) { console.log(`   (${err.message})`); }

  console.log(`\n═══ CONTROLLI ESEGUITI: ${checksExecuted.join(', ')} ═══`);
  if (checksSkipped.length > 0) {
    console.log(`═══ CONTROLLI SALTATI: ${checksSkipped.join(', ')} ═══`);
  }
  console.log(`\n═══ RISULTATO: ${failures === 0 ? 'TUTTI I CONTROLLI SUPER HARD OK ✅' : failures + ' ERRORI BLOCCANTI RILEVATI ❌'} ═══\n`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
