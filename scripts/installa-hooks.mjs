import { execSync } from 'node:child_process';
import { chmodSync } from 'node:fs';

try {
  execSync('git rev-parse --git-dir', { stdio: 'ignore' });
} catch {
  process.exit(0);
}
execSync('git config core.hooksPath scripts/githooks');
for (const f of ['scripts/githooks/pre-commit', 'scripts/githooks/pre-push']) {
  chmodSync(f, 0o755);
}
console.log('hook condivisi attivi: core.hooksPath = scripts/githooks');
