import { execSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { createHmac } from 'node:crypto';

const mode = process.argv.includes('--push') ? 'push' : 'deploy';
const sh = (cmd) => execSync(cmd, { encoding: 'utf8' }).trim();
const bloccanti = [];
const avvisi = [];

const key = process.env.H2W_DEPLOY_KEY || '';
if (!key) bloccanti.push('chiave H2W_DEPLOY_KEY assente: senza la chiave del proprietario non si pubblica');

let head = '';
try { head = sh('git rev-parse HEAD'); } catch { bloccanti.push('commit corrente non leggibile'); }

if (mode === 'deploy') {
  let originMain = '';
  try { originMain = sh('git rev-parse origin/main'); } catch { bloccanti.push('origin/main non disponibile: esegui git fetch'); }
  if (head && originMain && head !== originMain) {
    bloccanti.push(`HEAD ${head.slice(0, 8)} diverso da origin/main ${originMain.slice(0, 8)}: si pubblica solo da main allineato`);
  }
  if (sh('git status --porcelain')) bloccanti.push('albero di lavoro sporco: commit o scarta le modifiche prima di pubblicare');
}

const approvazione = '.security/approvazione.json';
if (!existsSync(approvazione)) {
  bloccanti.push('approvazione assente: il proprietario deve eseguire npm run approva-deploy');
} else {
  const a = JSON.parse(readFileSync(approvazione, 'utf8'));
  const firmaAttesa = createHmac('sha256', key || 'chiave-assente').update(`${a.commit}|${a.creato}`).digest('hex');
  if (a.commit !== head) bloccanti.push('approvazione riferita a un altro commit');
  if (a.hmac !== firmaAttesa) bloccanti.push('firma di approvazione non valida');
  const eta = Date.now() - Date.parse(a.creato);
  if (!Number.isFinite(eta) || eta > 30 * 60 * 1000) bloccanti.push('approvazione scaduta: vale 30 minuti');
}

const registro = '.security/SEGRETI_ESPOSTI.md';
if (existsSync(registro)) {
  const aperte = readFileSync(registro, 'utf8').split('\n').filter((l) => l.trim().startsWith('- [APERTA]'));
  if (aperte.length) bloccanti.push(`${aperte.length} segreti esposti ancora aperti: revoca o ruota prima di pubblicare`);
}

if (mode === 'deploy') {
  if (!existsSync('dist/index.html')) bloccanti.push('build assente: esegui npm run build');
  if (!existsSync('dist/version.json')) {
    avvisi.push('dist/version.json assente: la build non dichiara commit e ramo');
  } else if (head) {
    const v = JSON.parse(readFileSync('dist/version.json', 'utf8'));
    const breve = head.slice(0, 7);
    if (v.commit && !v.commit.startsWith(breve) && !breve.startsWith(String(v.commit).slice(0, 7))) {
      bloccanti.push(`build costruita da ${v.commit} ma HEAD è ${breve}: ricostruisci`);
    }
  }
}

for (const a of avvisi) console.warn(`avviso: ${a}`);
if (bloccanti.length === 0) {
  console.log(`pubblicazione autorizzata per ${head.slice(0, 8)}`);
  process.exit(0);
}
console.error('pubblicazione bloccata:');
for (const b of bloccanti) console.error(`- ${b}`);
process.exit(1);
