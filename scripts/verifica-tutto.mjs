import { spawnSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const passaggi = [
  ['segreti', 'node', ['scripts/verifica-segreti.mjs']],
  ['regole', 'node', ['scripts/verifica-regole.mjs']],
  ['integrita', 'node', ['scripts/verifica-integrita.mjs']],
  ['typescript', 'npx', ['tsc', '--noEmit']],
  ['test', 'npx', ['vitest', 'run']],
  ['build', 'npm', ['run', 'build']],
];

const esiti = [];
for (const [nome, cmd, args] of passaggi) {
  process.stdout.write(`\n=== ${nome}\n`);
  const res = spawnSync(cmd, args, { stdio: 'inherit' });
  esiti.push({ nome, ok: res.status === 0 });
}

const falliti = esiti.filter((e) => !e.ok);
mkdirSync('.security', { recursive: true });
writeFileSync('.security/ultima-verifica.json', JSON.stringify({
  data: new Date().toISOString(),
  esito: falliti.length === 0 ? 'tutto verde' : `falliti: ${falliti.map((f) => f.nome).join(', ')}`,
  passaggi: esiti.length,
}, null, 2) + '\n');

if (falliti.length) {
  console.error(`\ncontrolli falliti: ${falliti.map((f) => f.nome).join(', ')}`);
  process.exit(1);
}
console.log('\ntutti i controlli superati');
