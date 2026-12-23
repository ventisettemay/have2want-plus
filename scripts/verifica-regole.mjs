import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

const baselines = ['.security/regole.sha256', '.security/pipeline.sha256'];
let failures = 0;

for (const file of baselines) {
  if (!existsSync(file)) {
    console.error(`baseline assente: ${file}`);
    failures++;
    continue;
  }
  for (const row of readFileSync(file, 'utf8').split('\n').filter(Boolean)) {
    const [expected, path] = row.split(/\s{2,}/);
    if (!existsSync(path)) {
      console.error(`file protetto mancante: ${path}`);
      failures++;
      continue;
    }
    const actual = createHash('sha256').update(readFileSync(path)).digest('hex');
    if (actual !== expected) {
      console.error(`file protetto modificato senza autorizzazione: ${path}`);
      failures++;
    }
  }
}

if (failures > 0) {
  console.error(`\n${failures} violazioni. Regole e pipeline si modificano solo con autorizzazione del proprietario.`);
  process.exit(1);
}
console.log('regole e pipeline integre');
