/**
 * Spazio cataloghi: Turso (LibSQL) via HTTP pipeline.
 *
 * Custodisce record leggeri (~1 KB): cataloghi, negozi PIN, confronto SKU/EAN.
 * Senza `TURSO_DATABASE_URL` e `TURSO_AUTH_TOKEN` l'adattatore resta spento e
 * il chiamante ripiega su Firestore, che è già attivo.
 */

export interface TursoEnv {
  TURSO_DATABASE_URL?: string;
  TURSO_AUTH_TOKEN?: string;
}

const TABLE = 'h2w_catalog_kv';
let tableReady = false;

export interface TursoConfig {
  endpoint: string;
  token: string;
}

/** `libsql://db-org.turso.io` e `https://db-org.turso.io` portano allo stesso endpoint HTTP. */
export function resolveTursoEndpoint(rawUrl?: string): string | null {
  const raw = String(rawUrl || '').trim();
  if (!raw) return null;
  const normalizzato = raw.replace(/^libsql:\/\//i, 'https://').replace(/\/+$/, '');
  if (!/^https:\/\//i.test(normalizzato)) return null;
  return normalizzato;
}

export function resolveTursoConfig(env?: TursoEnv): TursoConfig | null {
  const endpoint = resolveTursoEndpoint(env?.TURSO_DATABASE_URL);
  const token = String(env?.TURSO_AUTH_TOKEN || '').trim();
  if (!endpoint || !token) return null;
  return { endpoint, token };
}

export function isTursoConfigured(env?: TursoEnv): boolean {
  return resolveTursoConfig(env) !== null;
}

function encodeArg(value: unknown): Record<string, string> {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return { type: Number.isInteger(value) ? 'integer' : 'float', value: String(value) };
  }
  if (value === null || value === undefined) return { type: 'null', value: '' };
  return { type: 'text', value: String(value) };
}

interface PipelineRow {
  cols?: Array<{ name?: string }>;
  rows?: Array<Array<{ type?: string; value?: unknown }>>;
}

/**
 * Esegue un singolo statement e restituisce le righe come oggetti.
 * Ritorna `null` quando Turso non è configurato o la chiamata fallisce.
 */
export async function tursoExecute(
  env: TursoEnv | undefined,
  sql: string,
  args: unknown[] = []
): Promise<Array<Record<string, unknown>> | null> {
  const cfg = resolveTursoConfig(env);
  if (!cfg) return null;
  try {
    const res = await fetch(`${cfg.endpoint}/v2/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: [
          { type: 'execute', stmt: { sql, args: args.map(encodeArg) } },
          { type: 'close' },
        ],
      }),
    });
    if (!res.ok) return null;
    const data: any = await res.json().catch(() => null);
    const result: PipelineRow | undefined = data?.results?.[0]?.response?.result;
    const cols = (result?.cols || []).map((col) => String(col?.name || ''));
    const rows = result?.rows || [];
    return rows.map((row) => {
      const record: Record<string, unknown> = {};
      row.forEach((cell, index) => {
        record[cols[index] || `c${index}`] = cell?.value ?? null;
      });
      return record;
    });
  } catch {
    return null;
  }
}

async function ensureTable(env: TursoEnv | undefined): Promise<boolean> {
  if (!isTursoConfigured(env)) return false;
  if (tableReady) return true;
  const created = await tursoExecute(
    env,
    `CREATE TABLE IF NOT EXISTS ${TABLE} (
       kind TEXT NOT NULL,
       id TEXT NOT NULL,
       payload TEXT NOT NULL,
       updated_at INTEGER NOT NULL,
       PRIMARY KEY (kind, id)
     )`
  );
  if (created === null) return false;
  tableReady = true;
  return true;
}

export async function upsertTursoRecord(
  env: TursoEnv | undefined,
  kind: string,
  id: string,
  payload: unknown
): Promise<boolean> {
  if (!(await ensureTable(env))) return false;
  const rows = await tursoExecute(
    env,
    `INSERT INTO ${TABLE} (kind, id, payload, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(kind, id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`,
    [kind, id, JSON.stringify(payload ?? null), Date.now()]
  );
  return rows !== null;
}

export async function listTursoRecords(
  env: TursoEnv | undefined,
  kind: string,
  limit = 200
): Promise<Array<Record<string, unknown>> | null> {
  if (!(await ensureTable(env))) return null;
  const safeLimit = Math.max(1, Math.min(1000, Math.floor(limit)));
  const rows = await tursoExecute(env, `SELECT id, payload FROM ${TABLE} WHERE kind = ? LIMIT ${safeLimit}`, [kind]);
  if (rows === null) return null;
  return rows.map((row) => {
    try {
      return { id: row.id, ...(JSON.parse(String(row.payload || '{}')) as Record<string, unknown>) };
    } catch {
      return { id: row.id };
    }
  });
}

export async function deleteTursoRecord(
  env: TursoEnv | undefined,
  kind: string,
  id: string
): Promise<boolean> {
  if (!(await ensureTable(env))) return false;
  const rows = await tursoExecute(env, `DELETE FROM ${TABLE} WHERE kind = ? AND id = ?`, [kind, id]);
  return rows !== null;
}

export function resetTursoStoreForTests(): void {
  tableReady = false;
}
