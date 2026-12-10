#!/usr/bin/env node
/**
 * verify.mjs — Milestone 4 end-to-end verification gate.
 *
 * Confirms all four milestones:
 *   M1  Database layer  — Drizzle schema + migration SQL present; Turso rows
 *                          (categories/products/variants/coupons) match the
 *                          seeded catalog (read-only checks).
 *   M2  Backend API     — `tsc --noEmit` clean, Vitest suite green (33 tests),
 *                          ₹1,499 free-delivery rule intact, and the server
 *                          entry point (`backend/src/server.ts`) actually
 *                          binds a port and answers `GET /health`.
 *   M3  Frontend UI     — Angular production build passes and emits
 *                          `frontend/dist/grocery-ai-app/browser/index.html`.
 *   M4  Deploy engine   — deploy package + scripts exist and pass syntax
 *                          checks, `--dry-run` modes succeed, and
 *                          `.github/workflows/cicd.yml` wires PR verification
 *                          and production deploy correctly.
 *
 * `--dry-run` semantics: NO Turso writes and NO deployment side effects.
 * Typecheck, tests, the frontend build, the local server smoke test (against
 * the test DB on an ephemeral port) and read-only Turso counts still run —
 * that is what makes the dry run meaningful. The only checks allowed to SKIP
 * in dry-run mode are Turso row checks when no Turso credentials are
 * configured (e.g. fork PRs in CI); without `--dry-run` they FAIL instead.
 *
 * Usage:
 *   node deploy/scripts/verify.mjs [--dry-run]
 *
 * Exit code is non-zero when any check FAILs. Dependencies must already be
 * installed (`npm ci` in backend/, frontend/, and deploy/); CI does this.
 * Binaries are invoked via `node <bin>` directly so the script behaves the
 * same on Windows (where plain `npm` may be blocked by execution policy)
 * and on Linux runners.
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..', '..');
const BACKEND_DIR = path.join(REPO_ROOT, 'backend');
const FRONTEND_DIR = path.join(REPO_ROOT, 'frontend');
const DEPLOY_DIR = path.join(REPO_ROOT, 'deploy');

const dryRun = process.argv.includes('--dry-run');
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
const results = [];
function record(milestone, name, status, detail = '') {
  results.push({ milestone, name, status, detail });
  const suffix = detail ? ` — ${detail}` : '';
  console.log(`  [${status}] ${name}${suffix}`);
}

function run(command, args, { cwd, env, timeoutMs = 180_000 } = {}) {
  const res = spawnSync(command, args, {
    cwd,
    env: { ...process.env, ...env },
    encoding: 'utf8',
    timeout: timeoutMs,
    maxBuffer: 32 * 1024 * 1024,
  });
  return {
    status: res.status ?? -1,
    stdout: res.stdout ?? '',
    stderr: res.stderr ?? '',
    error: res.error,
  };
}

function tail(text, lines = 12) {
  return text
    .split(/\r?\n/)
    .filter((l) => l.trim() !== '')
    .slice(-lines)
    .join(' | ');
}

function loadDotEnvFile(startDir) {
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
  const envPath = loadDotEnvFile(process.cwd()) ?? loadDotEnvFile(SCRIPT_DIR);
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
    return null;
  }
}

// ---------------------------------------------------------------------------
// M1 — database layer
// ---------------------------------------------------------------------------
async function verifyM1() {
  console.log('\n== Milestone 1: database layer (schema, Turso, seed) ==');

  const schemaPath = path.join(BACKEND_DIR, 'src', 'db', 'schema.ts');
  const schema = fs.existsSync(schemaPath) ? fs.readFileSync(schemaPath, 'utf8') : '';
  const tables = ['categories', 'products', 'productVariants', 'coupons', 'orders', 'orderItems'];
  const missingTables = tables.filter((t) => !schema.includes(`sqliteTable('${t}'`));
  record(
    'M1',
    'Drizzle schema defines all 6 tables',
    schema && missingTables.length === 0 ? 'PASS' : 'FAIL',
    schema ? (missingTables.length ? `missing: ${missingTables.join(', ')}` : tables.join(', ')) : 'schema.ts not found',
  );

  const drizzleDir = path.join(BACKEND_DIR, 'drizzle');
  const migrations = fs.existsSync(drizzleDir)
    ? fs.readdirSync(drizzleDir).filter((f) => f.endsWith('.sql')).sort()
    : [];
  record(
    'M1',
    'Drizzle migration SQL present',
    migrations.length > 0 ? 'PASS' : 'FAIL',
    migrations.length ? migrations.join(', ') : 'no .sql files in backend/drizzle/',
  );

  const seedPath = path.join(BACKEND_DIR, 'src', 'db', 'seed.ts');
  const seed = fs.existsSync(seedPath) ? fs.readFileSync(seedPath, 'utf8') : '';
  record(
    'M1',
    'Seed script present with coupons BBFIRST100 & FRESH15',
    seed.includes('BBFIRST100') && seed.includes('FRESH15') ? 'PASS' : 'FAIL',
  );

  // Read-only Turso checks (never writes).
  if (!tursoUrl) {
    record(
      'M1',
      'Turso catalog row counts',
      dryRun ? 'SKIP' : 'FAIL',
      'TURSO_DATABASE_URL not configured (allowed only with --dry-run)',
    );
    return;
  }
  const createClient = await loadLibsqlClientFactory();
  if (!createClient) {
    record('M1', 'Turso catalog row counts', 'FAIL', '@libsql/client not installed (run `npm ci` in deploy/)');
    return;
  }
  try {
    const client = createClient({ url: tursoUrl, authToken: tursoToken });
    const count = async (table) => {
      const rs = await client.execute(`SELECT COUNT(*) AS n FROM \`${table}\``);
      return Number(rs.rows[0]?.n ?? rs.rows[0]?.[0] ?? 0);
    };
    const [categories, products, variants, coupons] = await Promise.all([
      count('categories'),
      count('products'),
      count('productVariants'),
      count('coupons'),
    ]);
    const couponRs = await client.execute('SELECT code FROM `coupons`');
    const codes = couponRs.rows.map((r) => String(r.code ?? r[0]));
    const oosRs = await client.execute('SELECT COUNT(*) AS n FROM `productVariants` WHERE `stockQuantity` = 0');
    const outOfStock = Number(oosRs.rows[0]?.n ?? oosRs.rows[0]?.[0] ?? 0);
    const ok =
      categories >= 6 && products >= 25 && variants >= 45 && codes.includes('BBFIRST100') && codes.includes('FRESH15');
    record(
      'M1',
      'Turso catalog row counts (read-only)',
      ok ? 'PASS' : 'FAIL',
      `categories=${categories} products=${products} variants=${variants} coupons=[${codes.join(', ')}] outOfStock=${outOfStock}`,
    );
  } catch (err) {
    record('M1', 'Turso catalog row counts (read-only)', 'FAIL', `query failed: ${err?.message ?? err}`);
  }
}

// ---------------------------------------------------------------------------
// M2 — backend API
// ---------------------------------------------------------------------------
async function smokeServer() {
  const tsxCli = path.join(BACKEND_DIR, 'node_modules', 'tsx', 'dist', 'cli.mjs');
  const serverEntry = path.join(BACKEND_DIR, 'src', 'server.ts');
  if (!fs.existsSync(tsxCli) || !fs.existsSync(serverEntry)) {
    return { ok: false, detail: 'tsx cli or backend/src/server.ts missing' };
  }
  for (const port of [18231, 18232, 18233]) {
    const child = spawn(process.execPath, [tsxCli, serverEntry], {
      cwd: BACKEND_DIR,
      env: { ...process.env, PORT: String(port), NODE_ENV: 'test' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let log = '';
    child.stdout.on('data', (d) => (log += d.toString()));
    child.stderr.on('data', (d) => (log += d.toString()));
    const stop = async () => {
      child.kill('SIGTERM');
      await Promise.race([
        new Promise((r) => child.once('exit', r)),
        new Promise((r) => setTimeout(r, 3000)),
      ]);
      if (child.exitCode === null) child.kill('SIGKILL');
    };
    try {
      const deadline = Date.now() + 20_000;
      while (Date.now() < deadline) {
        if (child.exitCode !== null) break;
        try {
          const res = await fetch(`http://127.0.0.1:${port}/health`);
          if (res.ok) {
            const body = await res.json().catch(() => ({}));
            await stop();
            return { ok: body.status === 'ok', detail: `GET /health on :${port} → ${JSON.stringify(body)}` };
          }
        } catch {
          /* not up yet */
        }
        await new Promise((r) => setTimeout(r, 500));
      }
      await stop();
    } catch (err) {
      await stop().catch(() => {});
      return { ok: false, detail: `${err?.message ?? err}; server log: ${tail(log, 4)}` };
    }
  }
  return { ok: false, detail: 'server never answered /health on tried ports' };
}

async function verifyM2() {
  console.log('\n== Milestone 2: backend API (typecheck, tests, server entry) ==');

  const serverPath = path.join(BACKEND_DIR, 'src', 'server.ts');
  const serverSrc = fs.existsSync(serverPath) ? fs.readFileSync(serverPath, 'utf8') : '';
  const appPath = path.join(BACKEND_DIR, 'src', 'app.ts');
  const appSrc = fs.existsSync(appPath) ? fs.readFileSync(appPath, 'utf8') : '';
  const pkgPath = path.join(BACKEND_DIR, 'package.json');
  const pkg = fs.existsSync(pkgPath) ? JSON.parse(fs.readFileSync(pkgPath, 'utf8')) : {};
  const startScript = pkg.scripts?.start ?? '';
  record(
    'M2',
    'Server entry point (server.ts listens on PORT ?? 8000, start script uses it)',
    serverSrc.includes('.listen(') &&
      serverSrc.includes('process.env.PORT') &&
      serverSrc.includes('8000') &&
      appSrc.includes('export default app') &&
      startScript.includes('server.ts')
      ? 'PASS'
      : 'FAIL',
    `start="${startScript}"`,
  );

  const pricingPath = path.join(BACKEND_DIR, 'src', 'services', 'pricing.service.ts');
  const pricing = fs.existsSync(pricingPath) ? fs.readFileSync(pricingPath, 'utf8') : '';
  record(
    'M2',
    'Free-delivery rule intact (₹1,499 → fee ₹10, else ₹130)',
    pricing.includes('FREE_DELIVERY_THRESHOLD_INR = 1499') &&
      pricing.includes('DELIVERY_FEE_LOW_INR = 130') &&
      pricing.includes('DELIVERY_FEE_HIGH_INR = 10')
      ? 'PASS'
      : 'FAIL',
  );

  const tscBin = path.join(BACKEND_DIR, 'node_modules', 'typescript', 'bin', 'tsc');
  if (!fs.existsSync(tscBin)) {
    record('M2', 'TypeScript typecheck (tsc --noEmit)', 'FAIL', 'typescript not installed — run `npm ci` in backend/');
  } else {
    const res = run(process.execPath, [tscBin, '--noEmit'], { cwd: BACKEND_DIR, timeoutMs: 180_000 });
    record('M2', 'TypeScript typecheck (tsc --noEmit)', res.status === 0 ? 'PASS' : 'FAIL', res.status === 0 ? 'clean' : tail(res.stderr || res.stdout));
  }

  const vitestBin = path.join(BACKEND_DIR, 'node_modules', 'vitest', 'vitest.mjs');
  if (!fs.existsSync(vitestBin)) {
    record('M2', 'Backend tests (vitest run)', 'FAIL', 'vitest not installed — run `npm ci` in backend/');
  } else {
    const res = run(process.execPath, [vitestBin, 'run'], {
      cwd: BACKEND_DIR,
      env: { NODE_ENV: 'test' },
      timeoutMs: 300_000,
    });
    const summaryLine = (res.stdout + res.stderr)
      .split(/\r?\n/)
      .filter((l) => /Test Files|Tests\s+\d+ passed/.test(l))
      .join('; ');
    record('M2', 'Backend tests (vitest run)', res.status === 0 ? 'PASS' : 'FAIL', summaryLine || tail(res.stdout + res.stderr, 6));
  }

  const smoke = await smokeServer();
  record('M2', 'Server smoke test (real listen + /health, test DB)', smoke.ok ? 'PASS' : 'FAIL', smoke.detail);
}

// ---------------------------------------------------------------------------
// M3 — frontend
// ---------------------------------------------------------------------------
function verifyM3() {
  console.log('\n== Milestone 3: frontend (Angular production build) ==');

  const pkgPath = path.join(FRONTEND_DIR, 'package.json');
  const pkg = fs.existsSync(pkgPath) ? JSON.parse(fs.readFileSync(pkgPath, 'utf8')) : {};
  record(
    'M3',
    'Frontend scaffold (build script + angular.json)',
    Boolean(pkg.scripts?.build) && fs.existsSync(path.join(FRONTEND_DIR, 'angular.json')) ? 'PASS' : 'FAIL',
  );

  const ngBin = path.join(FRONTEND_DIR, 'node_modules', '@angular', 'cli', 'bin', 'ng.js');
  let res;
  if (fs.existsSync(ngBin)) {
    res = run(process.execPath, [ngBin, 'build'], { cwd: FRONTEND_DIR, timeoutMs: 600_000 });
  } else {
    res = run(npmCmd, ['run', 'build'], { cwd: FRONTEND_DIR, timeoutMs: 600_000 });
  }
  record(
    'M3',
    'Frontend production build (ng build)',
    res.status === 0 ? 'PASS' : 'FAIL',
    res.status === 0 ? 'build succeeded' : tail(res.stdout + res.stderr, 8),
  );

  const indexHtml = path.join(FRONTEND_DIR, 'dist', 'grocery-ai-app', 'browser', 'index.html');
  const indexAlt = path.join(FRONTEND_DIR, 'dist', 'grocery-ai-app', 'index.html');
  record(
    'M3',
    'Build output present (frontend/dist/grocery-ai-app)',
    fs.existsSync(indexHtml) || fs.existsSync(indexAlt) ? 'PASS' : 'FAIL',
    fs.existsSync(indexHtml) ? path.relative(REPO_ROOT, indexHtml) : '',
  );
}

// ---------------------------------------------------------------------------
// M4 — deploy engine + CI
// ---------------------------------------------------------------------------
function verifyM4() {
  console.log('\n== Milestone 4: deploy engine & CI/CD ==');

  const deployPkgPath = path.join(DEPLOY_DIR, 'package.json');
  let deployPkg = null;
  try {
    deployPkg = JSON.parse(fs.readFileSync(deployPkgPath, 'utf8'));
  } catch {
    deployPkg = null;
  }
  record(
    'M4',
    'deploy/package.json (ESM, migrate/verify/deploy scripts)',
    deployPkg?.type === 'module' &&
      Boolean(deployPkg.scripts?.migrate) &&
      Boolean(deployPkg.scripts?.verify) &&
      Boolean(deployPkg.scripts?.deploy)
      ? 'PASS'
      : 'FAIL',
  );

  const scripts = ['migrate-turso.mjs', 'verify.mjs', 'deploy.mjs'];
  for (const script of scripts) {
    const scriptPath = path.join(DEPLOY_DIR, 'scripts', script);
    if (!fs.existsSync(scriptPath)) {
      record('M4', `deploy/scripts/${script} exists`, 'FAIL', 'file missing');
      continue;
    }
    const res = run(process.execPath, ['--check', scriptPath], { timeoutMs: 60_000 });
    record('M4', `deploy/scripts/${script} (exists, node --check)`, res.status === 0 ? 'PASS' : 'FAIL', res.status === 0 ? '' : tail(res.stderr, 4));
  }

  const cicdPath = path.join(REPO_ROOT, '.github', 'workflows', 'cicd.yml');
  const cicd = fs.existsSync(cicdPath) ? fs.readFileSync(cicdPath, 'utf8') : '';
  record(
    'M4',
    'CI workflow (.github/workflows/cicd.yml: PR dry-run verify, main production deploy)',
    cicd.includes('pull_request') &&
      cicd.includes('push') &&
      cicd.includes('main') &&
      cicd.includes('verify.mjs --dry-run') &&
      cicd.includes('deploy.mjs --env=production')
      ? 'PASS'
      : 'FAIL',
  );

  const deployDry = run(process.execPath, [path.join(DEPLOY_DIR, 'scripts', 'deploy.mjs'), '--dry-run', '--env=staging'], {
    cwd: REPO_ROOT,
    timeoutMs: 60_000,
  });
  record(
    'M4',
    'deploy.mjs --dry-run plan',
    deployDry.status === 0 ? 'PASS' : 'FAIL',
    deployDry.status === 0 ? 'plan printed, no side effects' : tail(deployDry.stdout + deployDry.stderr, 6),
  );

  if (!tursoUrl) {
    record('M4', 'migrate-turso.mjs --dry-run (read-only)', dryRun ? 'SKIP' : 'FAIL', 'no Turso URL configured');
  } else {
    const migrateDry = run(process.execPath, [path.join(DEPLOY_DIR, 'scripts', 'migrate-turso.mjs'), '--dry-run'], {
      cwd: REPO_ROOT,
      timeoutMs: 120_000,
    });
    record(
      'M4',
      'migrate-turso.mjs --dry-run (read-only)',
      migrateDry.status === 0 ? 'PASS' : 'FAIL',
      migrateDry.status === 0 ? 'plan + counts, no writes' : tail(migrateDry.stdout + migrateDry.stderr, 6),
    );
  }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  console.log(`grocery-ai verify — dryRun=${dryRun} (repo: ${REPO_ROOT})`);
  await verifyM1();
  await verifyM2();
  verifyM3();
  verifyM4();

  console.log('\n== Summary ==');
  const milestones = ['M1', 'M2', 'M3', 'M4'];
  let anyFail = false;
  for (const m of milestones) {
    const checks = results.filter((r) => r.milestone === m);
    const pass = checks.filter((c) => c.status === 'PASS').length;
    const fail = checks.filter((c) => c.status === 'FAIL').length;
    const skip = checks.filter((c) => c.status === 'SKIP').length;
    if (fail > 0) anyFail = true;
    console.log(`  ${m}: ${fail === 0 ? 'PASS' : 'FAIL'} (${pass} passed, ${fail} failed, ${skip} skipped)`);
  }
  console.log(anyFail ? '\nverify: FAIL' : `\nverify: PASS${dryRun ? ' (dry-run: no Turso writes, no deployment)' : ''}`);
  process.exit(anyFail ? 1 : 0);
}

main().catch((err) => {
  console.error('verify: unexpected error:', err?.stack ?? err);
  process.exit(1);
});
