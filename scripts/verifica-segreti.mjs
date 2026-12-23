import { execSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';

const PATTERNS = [
  ['token GitHub', /\b(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/],
  ['chiave Google API', /AIza[0-9A-Za-z_-]{35}/],
  ['chiave stile sk-', /\bsk-[A-Za-z0-9_-]{20,}/],
  ['token Cloudflare', /(CF_API_TOKEN|CLOUDFLARE_API_TOKEN)\s*[:=]\s*["']?[A-Za-z0-9_-]{20,}/i],
  ['credenziali in URL', /\bhttps?:\/\/[^/\s:@]{3,}:[^/\s@]{10,}@/],
  ['seed Pi', /PI_WALLET_SEED\s*[:=]\s*["']?(?:[a-z]{3,8}\s+){11,}[a-z]{3,8}/i],
  ['Bearer lungo', /Bearer\s+[A-Za-z0-9._-]{40,}/],
];
const PEM = /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]{0,80}[A-Za-z0-9+/]{64,}/;
const SAFE = /(test|fake|dummy|example|your|placeholder|xxxx|redacted|sample|process\.env|import\.meta\.env|os\.environ)/i;

const allow = existsSync('.security/esclusioni.json')
  ? JSON.parse(readFileSync('.security/esclusioni.json', 'utf8')).percorsi || []
  : [];
const escluso = (p) => allow.some((a) => p.startsWith(a)) || p.startsWith('.wrangler/') || p.startsWith('dist/');

const findings = [];
const check = (line, where) => {
  if (SAFE.test(line)) return;
  for (const [name, re] of PATTERNS) if (re.test(line)) findings.push({ name, where });
};

for (const path of execSync('git ls-files', { encoding: 'utf8' }).split('\n').filter(Boolean)) {
  if (escluso(path) || /\.(png|jpe?g|webp|gif|ico|woff2?|ttf|mp4|pdf|zip|map|lock)$/i.test(path)) continue;
  let text = '';
  try { text = readFileSync(path, 'utf8'); } catch { continue; }
  if (PEM.test(text)) findings.push({ name: 'chiave privata PEM', where: path });
  text.split('\n').forEach((line) => check(line, path));
}

const history = execSync('git log -p --all --no-color --unified=0', { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 });
let commit = 'sconosciuto';
let file = 'sconosciuto';
let buffer = '';
for (const line of history.split('\n')) {
  if (line.startsWith('commit ')) {
    commit = line.split(' ')[1].slice(0, 8);
    buffer = '';
  } else if (line.startsWith('+++ b/')) {
    file = line.slice(6);
    buffer = '';
  } else if (line.startsWith('+') && !line.startsWith('+++')) {
    if (escluso(file)) continue;
    const corpo = line.slice(1);
    if (PEM.test(corpo)) findings.push({ name: 'chiave privata PEM', where: `${file} (cronologia ${commit})` });
    buffer += corpo + '\n';
    if (buffer.length > 4000) buffer = buffer.slice(-2000);
    if (PEM.test(buffer)) findings.push({ name: 'chiave privata PEM', where: `${file} (cronologia ${commit})` });
    check(corpo, `${file} (cronologia ${commit})`);
  }
}

if (findings.length === 0) {
  console.log('nessun segreto rilevato in file versionati o cronologia');
  process.exit(0);
}
const visti = new Set();
for (const f of findings) {
  const key = `${f.name}|${f.where}`;
  if (visti.has(key)) continue;
  visti.add(key);
  console.error(`- ${f.name} | ${f.where}`);
}
console.error(`\n${visti.size} segnalazioni. Nessun valore mostrato. Registra in .security/SEGRETI_ESPOSTI.md e revoca o ruota la credenziale.`);
process.exit(1);
