import { execSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { createHmac } from 'node:crypto';

const key = process.env.H2W_DEPLOY_KEY;
if (!key) {
  console.error('serve la chiave H2W_DEPLOY_KEY del proprietario. Senza, nessuna approvazione è possibile.');
  process.exit(1);
}
const commit = execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim();
const creato = new Date().toISOString();
const hmac = createHmac('sha256', key).update(`${commit}|${creato}`).digest('hex');
mkdirSync('.security', { recursive: true });
writeFileSync('.security/approvazione.json', JSON.stringify({ commit, creato, hmac }, null, 2) + '\n');
console.log(`approvazione valida 30 minuti per il commit ${commit.slice(0, 8)}`);
