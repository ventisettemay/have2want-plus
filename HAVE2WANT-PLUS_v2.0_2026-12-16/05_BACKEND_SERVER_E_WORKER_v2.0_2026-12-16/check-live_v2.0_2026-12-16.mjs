// Confronta la build online con quella attesa (HEAD/origin/main).
// Esce con codice 1 se non coincidono: è il cancello per "cosa è online".

import { execSync } from 'node:child_process';

const DEFAULT_URL = 'https://have2want-plus.ventisettemay.workers.dev';

function git(command) {
  try {
    return execSync(`git ${command}`, { cwd: process.cwd(), stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return '';
  }
}

export function evaluateVersion(live, expected) {
  const reasons = [];
  if (!live || typeof live !== 'object') {
    return { ok: false, reasons: ['la build online non dichiara la propria identità'] };
  }
  if (!live.commit || live.commit === 'unknown') {
    reasons.push('version.json senza commit');
  } else if (expected?.commit && live.commit !== expected.commit) {
    reasons.push(`commit online ${String(live.commit).slice(0, 7)} diverso da atteso ${String(expected.commit).slice(0, 7)}`);
  }
  if (live.dirty === true) {
    reasons.push('la build online viene da un albero sporco');
  }
  if (expected?.branch && live.branch && live.branch !== expected.branch) {
    reasons.push(`ramo online ${live.branch} diverso da ${expected.branch}`);
  }
  return { ok: reasons.length === 0, reasons };
}

async function fetchLive(base) {
  for (const path of ['/api/version', '/version.json']) {
    try {
      const res = await fetch(`${base}${path}`, { headers: { accept: 'application/json' } });
      if (!res.ok) continue;
      const text = await res.text();
      try {
        const parsed = JSON.parse(text);
        if (parsed && (parsed.commit || parsed.success === false)) {
          return parsed.success === false ? null : parsed;
        }
      } catch {
        continue;
      }
    } catch {
      continue;
    }
  }
  return null;
}

async function main() {
  const base = (process.argv[2] || process.env.H2W_LIVE_URL || DEFAULT_URL).replace(/\/+$/, '');
  const expected = {
    commit: git('rev-parse origin/main') || git('rev-parse HEAD'),
    branch: 'main',
  };
  const live = await fetchLive(base);
  const result = evaluateVersion(live, expected);

  console.log(`host:      ${base}`);
  console.log(`atteso:    ${expected.commit.slice(0, 7)} (${expected.branch})`);
  console.log(`online:    ${live ? `${String(live.commit).slice(0, 7)} (${live.branch}) ${live.builtAt || ''}` : 'non dichiarata'}`);
  console.log(`albero:    ${live ? (live.dirty ? 'sporco' : 'pulito') : 'sconosciuto'}`);
  if (result.ok) {
    console.log('esito:     ✓ la build online è quella attesa');
    process.exit(0);
  }
  console.log('esito:     ✗ ' + result.reasons.join('; '));
  process.exit(1);
}

if (process.argv[1] && process.argv[1].endsWith('check-live.mjs')) {
  main();
}
