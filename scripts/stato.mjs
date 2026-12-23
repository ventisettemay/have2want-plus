import { execSync } from 'node:child_process';
import { readFileSync, existsSync, writeFileSync } from 'node:fs';

const sh = (cmd) => { try { return execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };
const LIVE = 'https://have2want-plus.ventisettemay.workers.dev';

const commit = sh('git rev-parse HEAD');
const breve = commit.slice(0, 8);
const ramo = sh('git rev-parse --abbrev-ref HEAD');
const originMain = sh('git rev-parse origin/main').slice(0, 8);
const sporco = sh('git status --porcelain').split('\n').filter(Boolean);
const ultimo = sh('git log -1 --pretty=%s');
const ultimoAutore = sh('git log -1 --pretty=%an %ad --date=iso');
const verifica = existsSync('.security/ultima-verifica.json') ? JSON.parse(readFileSync('.security/ultima-verifica.json', 'utf8')) : null;

let online = 'non raggiungibile da qui';
try {
  const res = await fetch(LIVE, { method: 'GET', signal: AbortSignal.timeout(8000) });
  online = `HTTP ${res.status}`;
} catch { online = 'non raggiungibile da qui'; }

let identita = 'non raggiungibile';
try {
  const res = await fetch(`${LIVE}/api/version`, { signal: AbortSignal.timeout(8000) });
  identita = res.ok ? `HTTP ${res.status}` : `HTTP ${res.status}: la build online non dichiara commit e ramo`;
} catch { identita = 'non raggiungibile'; }

const generato = [
  `- Data: ${new Date().toISOString()}`,
  `- Repository attivo: ${sh('git config --get remote.origin.url').replace(/\/\/[^@]*@/, '//') || 'non configurato'}`,
  `- Ramo: \`${ramo}\` | commit: \`${breve}\` | origin/main: \`${originMain || 'non disponibile'}\``,
  `- Ultimo commit: ${ultimo} (${ultimoAutore})`,
  `- Modifiche non committate: ${sporco.length === 0 ? 'nessuna' : sporco.length + ' file'}`,
  ...(sporco.length ? sporco.slice(0, 20).map((s) => `  - ${s}`) : []),
  `- Ultima verifica completa: ${verifica ? `${verifica.esito} il ${verifica.data} (${verifica.passaggi} controlli)` : 'mai eseguita in questa copia'}`,
  `- URL live dichiarato: ${LIVE}`,
  `- Raggiungibilita live: ${online}`,
  `- Identita della build online: ${identita}`,
].join('\n');

const attive = [
  '1. Gli hook vivono in `scripts/githooks` e si attivano con `git config core.hooksPath scripts/githooks`, eseguito da `npm install` tramite `prepare`. Sono versionati, quindi valgono per ogni clone.',
  '2. `pre-commit`: scansione segreti su file versionati e cronologia, piu controllo che regole e pipeline non siano state modificate (`.security/regole.sha256`, `.security/pipeline.sha256`).',
  '3. `pre-push`: ripete i controlli e blocca il push diretto su `main` senza approvazione firmata.',
  '4. `scripts/deploy-guard.mjs`: blocca `npm run deploy` se manca la chiave del proprietario, se HEAD non e `origin/main`, se l albero e sporco, se manca o e scaduta l approvazione, se la build viene da un altro commit o se esistono segreti aperti.',
  '5. `scripts/approva-deploy.mjs`: unica via per creare un approvazione, richiede la chiave del proprietario. La firma HMAC non e replicabile senza la chiave.',
  '6. `.github/workflows/verifica.yml`: su pull request e su rami non principali esegue segreti, regole, integrita, `tsc`, test e build. Non pubblica nulla.',
  '7. `.github/CODEOWNERS`: ogni file richiede revisione del proprietario quando la protezione del ramo e attiva.',
  '8. `npm run segreti|regole|integrita|chiavi|stato|verifica`: controlli richiamabili a mano e in CI.',
].join('\n');

const daAttivare = [
  '### GitHub, su entrambi i repository (il token disponibile qui non ha permessi di amministrazione)',
  '1. Settings, Branches, Add branch protection rule per `main`: Require a pull request before merging con 1 approvazione, Dismiss stale approvals, Require review from Code Owners, Require status checks con workflow `Verifica`, Require conversation resolution, Do not allow force pushes, Do not allow deletions, Restrict who can push solo al proprietario.',
  '2. Settings, Code security: attivare Secret scanning e Push protection.',
  '3. Settings, Environments: creare `produzione` con required reviewer il proprietario.',
  '4. Settings, Actions, General: Workflow permissions su `Read repository contents`.',
  '### Cloudflare (serve il pannello o un token)',
  '5. Workers and Pages, `urbano3d-api`, Settings, Build, Branch control: ramo di produzione `main`; build e deploy dei rami non di produzione disattivati o limitati a preview.',
  '6. Verificare se il collegamento Git e attivo e se il deploy su push e abilitato: se si, disattivarlo. Cloudflare non ha un cancello di approvazione nativo, quindi il blocco reale e ramo di produzione `main` piu protezione del ramo con PR approvata.',
  '7. Creare un token API con permesso solo `Workers Scripts:Edit`, conservarlo fuori dal repository e usarlo solo al momento del deploy.',
].join('\n');

const md = `# STATUS.md - Stato dei lavori

Aggiornato da \`npm run stato\`. La sezione generata non va modificata a mano.

<!-- INIZIO GENERATO -->
${generato}
<!-- FINE GENERATO -->

## Protezioni attive nel repository

${attive}

## Protezioni da attivare a mano

${daAttivare}
`;
writeFileSync('STATUS.md', md);
console.log('STATUS.md aggiornato');
