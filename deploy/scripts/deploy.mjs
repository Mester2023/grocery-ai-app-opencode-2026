#!/usr/bin/env node
/**
 * deploy.mjs — Milestone 4 production deploy orchestrator.
 *
 * Pipeline (real run):
 *   1. Verify    — `verify.mjs` (strict: typecheck, backend tests, frontend
 *                  build, Turso counts, server smoke). Aborts on failure.
 *   2. Migrate   — `migrate-turso.mjs` (idempotent DDL + seed-if-empty).
 *   3. Artifacts — assert the frontend build output exists and print the
 *                  release summary (backend start command + dist path).
 *
 * `--dry-run` prints this plan and exits 0 WITHOUT running verify/migrate —
 * `verify.mjs` uses it as its Milestone-4 check, so it must never recurse.
 *
 * There is no PaaS target configured in this repo (no Fly/Render/Vercel
 * config): a real run verifies, migrates Turso, and produces the release
 * artifact (`frontend/dist/grocery-ai-app` + the backend server entry point).
 * Serving is then: backend `npm start` (tsx src/server.ts on PORT ?? 8000)
 * and any static file server pointed at `frontend/dist/grocery-ai-app/browser`.
 * The CI deploy job uploads that dist directory as a build artifact.
 *
 * Usage:
 *   node deploy/scripts/deploy.mjs [--env=production] [--dry-run]
 *                                  [--skip-verify] [--skip-migrate] [--reseed]
 *
 * Exit code is non-zero when a step fails.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..', '..');

const argv = process.argv.slice(2);
function parseEnvLabel() {
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i].startsWith('--env=')) return argv[i].slice('--env='.length) || 'production';
    if (argv[i] === '--env' && argv[i + 1]) return argv[i + 1];
  }
  return 'production';
}
const envLabel = parseEnvLabel();
const dryRun = argv.includes('--dry-run');
const skipVerify = argv.includes('--skip-verify');
const skipMigrate = argv.includes('--skip-migrate');
const reseed = argv.includes('--reseed');

function runStep(label, script, args) {
  console.log(`\n[deploy] ${label}: node ${path.relative(REPO_ROOT, script)} ${args.join(' ')}`.trim());
  const result = spawnSync(process.execPath, [script, ...args], {
    cwd: REPO_ROOT,
    env: process.env,
    stdio: 'inherit',
    timeout: 900_000, // verify includes the Angular build; allow headroom
  });
  if (result.status !== 0) {
    console.error(`[deploy] step FAILED (${label}), exit=${result.status ?? result.error?.message}`);
    return false;
  }
  return true;
}

function main() {
  const verifyScript = path.join(SCRIPT_DIR, 'verify.mjs');
  const migrateScript = path.join(SCRIPT_DIR, 'migrate-turso.mjs');
  const distIndex = path.join(REPO_ROOT, 'frontend', 'dist', 'grocery-ai-app', 'browser', 'index.html');
  const distAlt = path.join(REPO_ROOT, 'frontend', 'dist', 'grocery-ai-app', 'index.html');

  console.log(`[deploy] env=${envLabel} dryRun=${dryRun}`);

  if (dryRun) {
    console.log('[deploy] --dry-run: plan only, no verify/migrate/deploy side effects.');
    console.log(`  1. verify   node deploy/scripts/verify.mjs            (full gate: typecheck, tests, build, Turso, smoke)`);
    console.log(`  2. migrate  node deploy/scripts/migrate-turso.mjs --env=${envLabel}${reseed ? ' --reseed' : ''}`);
    console.log('  3. assert   frontend/dist/grocery-ai-app/browser/index.html exists');
    console.log('  4. release  backend: cd backend && npm start   (tsx src/server.ts, PORT ?? 8000)');
    console.log('              frontend: serve frontend/dist/grocery-ai-app/browser statically');
    return;
  }

  if (envLabel === 'production') {
    console.log('[deploy] *** PRODUCTION deploy *** target Turso comes from TURSO_DATABASE_URL env.');
  }

  if (skipVerify) {
    console.warn('[deploy] --skip-verify: skipping the verification gate (not recommended for production).');
  } else if (!runStep('verify', verifyScript, [])) {
    process.exit(1);
  }

  if (skipMigrate) {
    console.warn('[deploy] --skip-migrate: skipping Turso migration.');
  } else {
    const migrateArgs = [`--env=${envLabel}`, ...(reseed ? ['--reseed'] : [])];
    if (!runStep('migrate', migrateScript, migrateArgs)) process.exit(1);
  }

  if (!fs.existsSync(distIndex) && !fs.existsSync(distAlt)) {
    console.error(
      '[deploy] frontend build output missing (frontend/dist/grocery-ai-app). ' +
        'Verify was skipped or failed to build — run `npm run build` in frontend/ first.',
    );
    process.exit(1);
  }

  console.log('\n[deploy] release ready:');
  console.log(`  frontend artifact : ${path.relative(REPO_ROOT, fs.existsSync(distIndex) ? distIndex : distAlt)}`);
  console.log('  backend service   : cd backend && npm start   (tsx src/server.ts, listens on PORT ?? 8000)');
  console.log('  database          : Turso via TURSO_DATABASE_URL / TURSO_AUTH_TOKEN');
  console.log('[deploy] done.');
}

main();
