#!/usr/bin/env node
/**
 * migrate-turso.mjs — Milestone 4 Turso migration engine.
 *
 * Applies the Drizzle-generated DDL in `backend/drizzle/*.sql` to the Turso
 * (libSQL) database configured by TURSO_DATABASE_URL / TURSO_AUTH_TOKEN
 * (process env wins, otherwise the repo-root `.env`), then seeds the catalog
 * when it is empty.
 *
 * Idempotency / safety:
 *  - DDL is rewritten to `CREATE TABLE/INDEX IF NOT EXISTS` before execution,
 *    so re-running against an already-migrated database is a no-op.
 *  - `--seed` (and the default flow) only seeds when the catalog is EMPTY
 *    (0 categories and 0 products). It never wipes existing orders.
 *  - `--reseed` forces the destructive backend seed (`backend/src/db/seed.ts`
 *    deletes orders/orderItems first) — explicit opt-in only.
 *  - `--dry-run` performs NO writes: it prints the plan and, when credentials
 *    are available, read-only row counts.
 *
 * Usage:
 *   node deploy/scripts/migrate-turso.mjs [--env=production] [--seed|--reseed] [--dry-run]
 *
 * Prerequisites: backend dependencies installed (`npm ci` in backend/) —
 * seeding is delegated to the backend's own tsx seed script so there is a
 * single source of truth for catalog data. `@libsql/client` is resolved from
 * `deploy/node_modules` first, falling back to `backend/node_modules`.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url)); // deploy/scripts
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..', '..');
const BACKEND_DIR = path.join(REPO_ROOT, 'backend');

// ---------------------------------------------------------------------------
// Args
// ---------------------------------------------------------------------------
const argv = process.argv.slice(2);
const hasFlag = (name) => argv.includes(name);
const envLabel = (argv.find((a) => a.startsWith('--env=')) ?? '--env=production').split('=')[1] || 'production';
const dryRun = hasFlag('--dry-run');
const forceReseed = hasFlag('--reseed');
const seedRequested = hasFlag('--seed') || !forceReseed; // default: seed-if-empty

// ---------------------------------------------------------------------------
// Env loading (process.env wins; else walk up looking for a root `.env`)
// ---------------------------------------------------------------------------
function findEnvFile(startDir) {
  let dir = startDir;
  for (;;) {
    const candidate = path.join(dir, '.env');
    if (fs.existsSync(candidate)) return candidate;
    const parent = path.dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}

function loadDotEnv() {
  const envPath = findEnvFile(process.cwd()) ?? findEnvFile(SCRIPT_DIR);
  if (!envPath) return {};
  const parsed = {};
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) continue;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    parsed[match[1]] = value;
  }
  return parsed;
}

const fileEnv = loadDotEnv();
const tursoUrl = process.env.TURSO_DATABASE_URL ?? fileEnv.TURSO_DATABASE_URL;
const tursoToken = process.env.TURSO_AUTH_TOKEN ?? fileEnv.TURSO_AUTH_TOKEN;

function describeUrl(url) {
  if (!url) return '(not configured)';
  try {
    const parsed = new URL(url);
    return parsed.protocol.startsWith('file') ? url : `${parsed.protocol}//${parsed.host}`;
  } catch {
    return '(configured, unparsable)';
  }
}

// ---------------------------------------------------------------------------
// libSQL client (deploy dep first, backend install as fallback)
// ---------------------------------------------------------------------------
async function loadLibsqlClientFactory() {
  try {
    const mod = await import('@libsql/client');
    return mod.createClient;
  } catch {
    const fallback = path.join(BACKEND_DIR, 'node_modules', '@libsql', 'client', 'lib-esm', 'node.js');
    if (fs.existsSync(fallback)) {
      const mod = await import(pathToFileURL(fallback).href);
      return mod.createClient;
    }
    throw new Error(
      '@libsql/client not found. Run `npm ci` in deploy/ (or in backend/) first.',
    );
  }
}

async function countRows(client, table) {
  try {
    const rs = await client.execute(`SELECT COUNT(*) AS n FROM \`${table}\``);
    return Number(rs.rows[0]?.n ?? rs.rows[0]?.[0] ?? 0);
  } catch {
    return null; // table does not exist yet
  }
}

async function printCounts(client, label) {
  const tables = ['categories', 'products', 'productVariants', 'coupons', 'orders', 'orderItems'];
  const counts = {};
  for (const table of tables) counts[table] = await countRows(client, table);
  console.log(`[migrate] ${label}:`, counts);
  return counts;
}

// ---------------------------------------------------------------------------
// DDL
// ---------------------------------------------------------------------------
function migrationFiles() {
  const dir = path.join(BACKEND_DIR, 'drizzle');
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((f) => path.join(dir, f));
}

function toIdempotentDdl(sql) {
  return sql
    .replace(/-->\s*statement-breakpoint/g, '')
    .replace(/CREATE TABLE\s+(?!IF NOT EXISTS)/gi, 'CREATE TABLE IF NOT EXISTS ')
    .replace(/CREATE UNIQUE INDEX\s+(?!IF NOT EXISTS)/gi, 'CREATE UNIQUE INDEX IF NOT EXISTS ')
    .replace(/CREATE INDEX\s+(?!IF NOT EXISTS)/gi, 'CREATE INDEX IF NOT EXISTS ');
}

// ---------------------------------------------------------------------------
// Seeding (delegated to the backend seed — single source of truth)
// ---------------------------------------------------------------------------
function runBackendSeed() {
  const tsxCli = path.join(BACKEND_DIR, 'node_modules', 'tsx', 'dist', 'cli.mjs');
  const seedScript = path.join(BACKEND_DIR, 'src', 'db', 'seed.ts');
  if (!fs.existsSync(tsxCli)) {
    console.error('[migrate] tsx not found in backend/node_modules. Run `npm ci` in backend/ first.');
    return false;
  }
  const env = { ...process.env };
  if (tursoUrl) env.TURSO_DATABASE_URL = tursoUrl;
  if (tursoToken) env.TURSO_AUTH_TOKEN = tursoToken;
  const result = spawnSync(process.execPath, [tsxCli, seedScript], {
    cwd: BACKEND_DIR,
    env,
    stdio: 'inherit',
    timeout: 180_000,
  });
  return result.status === 0;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  console.log(`[migrate] env=${envLabel} dryRun=${dryRun} reseed=${forceReseed}`);
  console.log(`[migrate] target: ${describeUrl(tursoUrl)} (auth token ${tursoToken ? 'present' : 'absent'})`);

  if (!tursoUrl) {
    console.error(
      '[migrate] TURSO_DATABASE_URL is not set (process env or repo-root .env). ' +
        'Cannot migrate. In CI, pass it from secrets; locally it lives in the root .env.',
    );
    process.exit(1);
  }

  const createClient = await loadLibsqlClientFactory();
  const client = createClient({ url: tursoUrl, authToken: tursoToken });

  if (dryRun) {
    console.log('[migrate] --dry-run: no DDL or seed writes will be performed.');
    const files = migrationFiles();
    console.log(`[migrate] would apply ${files.length} migration file(s):`);
    for (const file of files) console.log(`  - ${path.relative(REPO_ROOT, file)}`);
    console.log(
      forceReseed
        ? '[migrate] would run the DESTRUCTIVE backend seed (--reseed).'
        : '[migrate] would seed the catalog only if it is currently empty.',
    );
    const counts = await printCounts(client, 'current counts (read-only)');
    console.log(
      counts.categories === null
        ? '[migrate] tables not present yet — expected on a fresh database; real run would create them.'
        : '[migrate] dry-run complete.',
    );
    return;
  }

  // 1) Schema — idempotent DDL from backend/drizzle/*.sql
  const files = migrationFiles();
  if (files.length === 0) {
    console.error('[migrate] no migration SQL found in backend/drizzle/. Run `npm run db:generate` in backend/ first.');
    process.exit(1);
  }
  for (const file of files) {
    const sql = toIdempotentDdl(fs.readFileSync(file, 'utf8'));
    console.log(`[migrate] applying ${path.relative(REPO_ROOT, file)} (IF NOT EXISTS)…`);
    await client.executeMultiple(sql);
  }

  // 2) Seed — only into an empty catalog, unless --reseed forces it.
  const before = await printCounts(client, 'counts after schema');
  const catalogEmpty = (before.categories ?? 0) === 0 && (before.products ?? 0) === 0;
  if (forceReseed) {
    console.warn('[migrate] --reseed: running the backend seed, which DELETES existing orders/orderItems first.');
    if (!runBackendSeed()) process.exit(1);
  } else if (seedRequested && catalogEmpty) {
    console.log('[migrate] catalog is empty — seeding initial data via backend seed…');
    if (!runBackendSeed()) process.exit(1);
  } else if (seedRequested) {
    console.log('[migrate] catalog already populated — skipping seed (use --reseed to force a destructive reseed).');
  }

  const after = await printCounts(client, 'final counts');
  const missing = ['categories', 'products', 'productVariants', 'coupons'].filter(
    (t) => after[t] === null || after[t] === undefined,
  );
  if (missing.length > 0) {
    console.error(`[migrate] tables still missing after migration: ${missing.join(', ')}`);
    process.exit(1);
  }
  console.log('[migrate] migration complete.');
}

main().catch((err) => {
  console.error('[migrate] failed:', err?.message ?? err);
  process.exit(1);
});
