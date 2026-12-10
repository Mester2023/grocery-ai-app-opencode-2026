# Milestone 4 Result — Node.js Deploy Engine & CI/CD Layer

**Status: Completed.** `node deploy/scripts/verify.mjs --dry-run` passes
end-to-end: **all 4 milestones PASS (19/19 checks, exit 0)**. The known M3
flag (no `listen()` entry point) is fixed minimally and regression-verified
(backend `tsc` clean, 33/33 tests). Pricing logic untouched
(₹1,499 → fee ₹10, else ₹130).

## Files created / modified

| File | Change |
|---|---|
| `deploy/package.json` | **New.** ESM package (`grocery-ai-deploy`), `@libsql/client ^0.18.0` (matches backend), scripts: `migrate`, `verify`, `verify:dry`, `deploy`, `deploy:production`, `deploy:dry`; `engines.node >=20`. |
| `deploy/package-lock.json` | **New.** Generated via `npm.cmd install` in `deploy/` (lockfile committed-ready; `node_modules/` gitignored via `deploy/.gitignore`). |
| `deploy/scripts/migrate-turso.mjs` | **New.** Turso migration engine (below). |
| `deploy/scripts/verify.mjs` | **New.** End-to-end gate for M1–M4, supports `--dry-run` (below). |
| `deploy/scripts/deploy.mjs` | **New.** Production orchestrator: verify → migrate → assert artifact → release summary; `--dry-run` prints plan only. |
| `deploy/README.md` | **New.** Commands, env vars, prerequisites, how to serve the release. |
| `deploy/.gitignore` | **New.** `node_modules/`. |
| `.github/workflows/cicd.yml` | **New.** PRs run `verify.mjs --dry-run`; pushes to `main` run `deploy.mjs --env=production` + upload frontend artifact (below). |
| `backend/src/server.ts` | **New (minimal M3-flag fix).** Imports the app and `listen()`s on `process.env.PORT ?? 8000` (NaN/invalid → 8000), graceful SIGTERM/SIGINT shutdown. `app.ts` unchanged. |
| `backend/package.json` | **Modified (scripts only).** `start` → `tsx src/server.ts`, `dev` → `tsx watch src/server.ts`, added `typecheck: tsc --noEmit`. No dependency changes. |
| `.docs/_MILESTONE4_RESULT.md` | This report. No frontend code touched; no pricing code touched. |

## Script behavior

### `migrate-turso.mjs [--env=production] [--seed|--reseed] [--dry-run]`
- Target from process env, else repo-root `.env`: `TURSO_DATABASE_URL` /
  `TURSO_AUTH_TOKEN` (token never printed; URL host only).
- Applies `backend/drizzle/*.sql` via `@libsql/client.executeMultiple` after
  rewriting DDL to `CREATE TABLE/INDEX IF NOT EXISTS` → idempotent re-runs.
  `@libsql/client` resolves from `deploy/node_modules`, falling back to
  `backend/node_modules`.
- Seeds via the backend's own `seed.ts` (single source of truth, run with
  backend tsx) **only when the catalog is empty** (0 categories & 0 products).
  `--reseed` forces it — explicitly warned, because the backend seed deletes
  orders/orderItems first.
- `--dry-run`: plan + read-only counts, zero writes.

### `verify.mjs [--dry-run]`
- **Dry-run semantics:** no Turso writes, no deployment — but typecheck,
  tests, frontend build, server smoke, and read-only Turso counts still run.
  Turso checks SKIP only when no credentials are configured *and* `--dry-run`
  is passed (fork PRs); without `--dry-run` they FAIL.
- Invokes local binaries via `node <bin>` (backend `tsc`/`vitest`, frontend
  `@angular/cli/bin/ng.js`) so Windows `npm.ps1` policy is irrelevant and
  Linux CI behaves identically. Falls back to `npm run build` for frontend.
- Exits non-zero if any check FAILs; prints a per-milestone summary.

### `deploy.mjs [--env=production] [--dry-run] [--skip-verify] [--skip-migrate] [--reseed]`
- Real run: full `verify.mjs` (strict) → `migrate-turso.mjs --env=<env>` →
  assert `frontend/dist/grocery-ai-app` output → release summary.
- `--dry-run`: plan only, exit 0, never spawns verify/migrate (so
  `verify.mjs` can safely use it as its M4 check without recursion).
- Honest scope note: this repo has no PaaS target configured, so a real run
  verifies + migrates + produces the artifact (CI uploads it). Serving =
  backend `npm start` (`server.ts`) + static host on
  `frontend/dist/grocery-ai-app/browser`. Documented in `deploy/README.md`
  and the workflow header.

### `.github/workflows/cicd.yml`
- `pull_request` → `verify` job (`if: github.event_name == 'pull_request'`):
  checkout, Node 22 (npm cache on backend+frontend locks), conditional
  `npm ci`/`npm install` in all three packages, then
  `node deploy/scripts/verify.mjs --dry-run` with Turso/LLM secrets passed
  through (empty on fork PRs → Turso counts SKIP by design, rest still gates).
- `push` to `main` → `deploy` job (`environment: production`): same installs,
  `node deploy/scripts/deploy.mjs --env=production`, then
  `actions/upload-artifact@v4` of `frontend/dist/grocery-ai-app`.
- Required repo secrets (documented in the workflow header):
  `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, optional `LLM_API_KEY`.

## Server-entry fix details (M3 flag)
- Before: `backend/src/app.ts` exported the Express app; nothing called
  `listen()`, so `npm start` (`tsx src/app.ts`) exited immediately.
- After: `backend/src/server.ts` imports `app`, binds
  `Number(process.env.PORT ?? 8000)` (fallback 8000), logs the URL, closes
  gracefully on SIGTERM/SIGINT. `start`/`dev` scripts point at it; a
  `typecheck` script was added. `app.ts` itself is untouched, so Supertest
  (`app` import) is unaffected.
- Regression check (run before building the deploy scripts): `tsc --noEmit`
  clean; `vitest run` → **5 files, 33/33 tests pass**. The verify gate also
  spawns the real `server.ts` via tsx on an ephemeral port (18231+, test DB)
  and asserts `GET /health → {"status":"ok"}` — the deployed service runs.
  Smoke server is terminated afterwards (port verified free).

## Verification results — `node deploy/scripts/verify.mjs --dry-run`

```
== Milestone 1: database layer (schema, Turso, seed) ==
  [PASS] Drizzle schema defines all 6 tables
  [PASS] Drizzle migration SQL present — 0000_perfect_radioactive_man.sql
  [PASS] Seed script present with coupons BBFIRST100 & FRESH15
  [PASS] Turso catalog row counts (read-only) — categories=6 products=25 variants=47 coupons=[BBFIRST100, FRESH15] outOfStock=3
== Milestone 2: backend API (typecheck, tests, server entry) ==
  [PASS] Server entry point (server.ts listens on PORT ?? 8000, start script uses it)
  [PASS] Free-delivery rule intact (₹1,499 → fee ₹10, else ₹130)
  [PASS] TypeScript typecheck (tsc --noEmit) — clean
  [PASS] Backend tests (vitest run) — Test Files 5 passed; Tests 33 passed
  [PASS] Server smoke test (real listen + /health, test DB) — GET /health on :18231 → {"status":"ok"}
== Milestone 3: frontend (Angular production build) ==
  [PASS] Frontend scaffold (build script + angular.json)
  [PASS] Frontend production build (ng build) — build succeeded
  [PASS] Build output present (frontend/dist/grocery-ai-app/browser/index.html)
== Milestone 4: deploy engine & CI/CD ==
  [PASS] deploy/package.json (ESM, migrate/verify/deploy scripts)
  [PASS] deploy/scripts/migrate-turso.mjs (node --check)
  [PASS] deploy/scripts/verify.mjs (node --check)
  [PASS] deploy/scripts/deploy.mjs (node --check)
  [PASS] CI workflow (PR dry-run verify, main production deploy)
  [PASS] deploy.mjs --dry-run plan
  [PASS] migrate-turso.mjs --dry-run (read-only)

== Summary ==
  M1: PASS (4 passed, 0 failed, 0 skipped)
  M2: PASS (5 passed, 0 failed, 0 skipped)
  M3: PASS (3 passed, 0 failed, 0 skipped)
  M4: PASS (7 passed, 0 failed, 0 skipped)
verify: PASS (dry-run: no Turso writes, no deployment)   — exit 0
```

Extra validations run outside the gate:
- `cicd.yml` parsed with js-yaml (via `npm exec`, temp cache only): jobs
  `verify`/`deploy`, triggers `pull_request`+`push` on `main`, exact commands
  `node deploy/scripts/verify.mjs --dry-run` /
  `node deploy/scripts/deploy.mjs --env=production` confirmed.
- Real (non-dry) `migrate-turso.mjs --env=production` against the live Turso
  DB: `IF NOT EXISTS` DDL applied as a no-op, seed skipped (catalog populated),
  counts unchanged before/after (6/25/47/2/0/0), exit 0.
- `deploy.mjs --env=staging --skip-verify --skip-migrate` tail: artifact
  asserted, release summary printed, exit 0. (Full real `deploy.mjs` not run
  end-to-end locally to avoid duplicating the ~minutes-long verify+build it
  already orchestrates; every step it calls was run individually above.)
- Plain `npm` is blocked by PowerShell policy in this workspace; all local
  runs used `npm.cmd` / direct `node <bin>` invocations. CI (Linux) is
  unaffected.

## Issues / notes for the lead
1. **GitHub secrets must be created** (`TURSO_DATABASE_URL`,
   `TURSO_AUTH_TOKEN`, optional `LLM_API_KEY`) or the production deploy job
   will fail at the strict verify step — intended behavior. PR jobs work
   without secrets (Turso checks SKIP in dry-run).
2. **No PaaS/hosting target exists in the repo.** The deploy job verifies,
   migrates, builds, and uploads `frontend/dist/grocery-ai-app` as an
   artifact; actually serving it (backend process + static host) is a manual
   / future step. Nothing in M4 pretends otherwise.
3. **Seed safety:** production migration never wipes data by default
   (seed-if-empty); `--reseed` is the only destructive path and is never used
   by CI.
4. **Pricing rule preserved and guarded:** `verify.mjs` asserts
   `FREE_DELIVERY_THRESHOLD_INR = 1499`, fee constants 10/130. No pricing
   code changed anywhere in M4.
5. Nothing committed (repo still untracked on
   `feat/milestone-1-backend-core`); pre-existing stray file
   `backend/console.log('smoke` was left untouched.
6. `.docs/_PLAN.md` Milestone 4 checkboxes left for the lead to mark
   (consistent with M1–M3 result-file convention).

## Resume re-check (2026-12-10)

- `node deploy/scripts/verify.mjs --dry-run`: **PASS, 19/19, exit 0** —
  M1 PASS (4), M2 PASS (5), M3 PASS (3), M4 PASS (7); no change from above.
- Stray file: `backend/console.log('smoke` **existed** (0 bytes, not
  gitignored — `git check-ignore` exit 1; root/`backend/.gitignore` have no
  matching rule). Clearly the flagged artifact, so **deleted** in this
  re-check (supersedes note 5 above). Verified absent afterwards.
- Git: still branch `feat/milestone-1-backend-core`, **no commits**;
  `git status --short` = 20 untracked top-level entries (`.docs/`,
  `.github/`, `backend/`, `deploy/`, `frontend/`, etc.). Nothing
  committed/pushed.

## Git handoff — initial commit (2026-12-10, follow-up)

- Pre-commit checks: `git remote -v` = (no remote configured); branch
  `feat/milestone-1-backend-core`, no prior commits. Ignore coverage verified
  via `git status --short --ignored` + `git check-ignore -v`: root `.env`,
  `backend/test.db` (`backend/.gitignore`), and `node_modules/` + `dist/`
  outputs (root/backend/frontend/deploy ignores) are all ignored — no
  secrets/large artifacts would be staged; no `.gitignore` change needed.
  `.env.example` is empty (no secrets).
- Re-ran `node deploy/scripts/verify.mjs --dry-run` before staging:
  **PASS 19/19, exit 0** (M1 4, M2 5, M3 3, M4 7).
- Staging/commit: all intended project files staged (`git add -A`) as the
  single initial commit
  `feat: BigBasket-style groceries AI app (M1-M4: Turso DB, API+AI, Angular UI, deploy/CI-CD)`.
  No app code changed in this handoff (this section is the only doc edit).
- Push/PR: **blocked — no `origin` remote configured** (`git remote -v`
  empty); no remote URL invented. To unblock: create the GitHub repo, then
  `git remote add origin <your-repo-url>`,
  `git push -u origin feat/milestone-1-backend-core`, then open a PR to
  `main` (requires `main` to exist on the remote).
- Commit SHA and staged-file count reported to the lead in session handoff.

## GitHub Pages go-live (follow-up, 2026-12-10)

- **Pages enabled** via `gh api --method POST repos/.../pages
  -f build_type=workflow` → `build_type=workflow`, `public=true`,
  `html_url=https://mester2023.github.io/grocery-ai-app-opencode-2026/`.
  Previously `GET /pages` returned 404.
- **New workflow `.github/workflows/pages.yml`** (independent of the
  Turso-gated `cicd.yml`, which is unchanged): push to `main` path-filtered
  to `frontend/**` + the workflow itself, plus `workflow_dispatch`;
  permissions `contents: read, pages: write, id-token: write`;
  concurrency group `pages` (no cancel, so deploys never race); checkout v4,
  setup-node 22 + npm cache on the frontend lockfile, `npm ci`, production
  build with `--base-href /grocery-ai-app-opencode-2026/`, SPA fallback
  (`index.html` → `404.html`) + `.nojekyll`, then
  `configure-pages@v5` → `upload-pages-artifact@v3` → `deploy-pages@v4`
  (build/deploy split jobs, `github-pages` environment).
- **API base is deploy-configurable:** new
  `frontend/src/environments/environment.ts` +
  `environment.prod.ts` wired through `angular.json` production
  `fileReplacements` into `src/app/core/api.config.ts` (the `API_BASE_URL`
  token factory now returns `environment.apiBaseUrl`). Local/dev and the
  committed prod fallback remain `http://localhost:8000/api`. In the Pages
  workflow, when repo variable `API_BASE_URL` (`${{ vars.API_BASE_URL }}`)
  is set, `environment.prod.ts` is rewritten in CI (never committed) before
  the build; when unset, the localhost placeholder ships. Tiny deploy-
  necessary UI touches: footer (`app.html`/`app.ts`) now displays the
  injected `API_BASE_URL` instead of a hardcoded localhost string, and the
  `api.service.ts` network-error text no longer hardcodes localhost.
- **Local verification before push:** production build with
  `--base-href /grocery-ai-app-opencode-2026/` PASS (output
  `frontend/dist/grocery-ai-app/browser/`, correct `<base href>`,
  `.nojekyll` copied from `frontend/public/`); frontend tests PASS
  (6/6, `ng test`); built CSS contains the frosted-glass token
  `blur(24px) saturate(1.8)`; `pages.yml` parses as valid YAML; the
  `API_BASE_URL` CI rewrite logic was exercised locally with a dummy URL
  (then the committed prod file restored).
- **`node deploy/scripts/verify.mjs --dry-run`: PASS 19/19, exit 0**
  (M1 4, M2 5, M3 3, M4 7) — re-run for this go-live after the environment
  wiring; no Turso writes, no deployment side effects from the gate itself.
- **Limitation:** GitHub Pages is STATIC ONLY — it cannot run the
  Express/Turso backend (`backend/`, :8000). The storefront UI is live on
  Pages, but product/AI/order data requires hosting the backend separately
  (Render/Railway/Fly/VM) and setting repo variable
  `API_BASE_URL=https://<hosted-backend>/api`, then re-running the Pages
  workflow. Documented in `pages.yml` header, `deploy/README.md`,
  `frontend/README.md`, and root `README.md`.
- Live URL / workflow run / commit SHAs: appended after push + Pages
  deployment below in this file's follow-up, and reported to the lead.
- **Commits pushed to `origin main`:**
  `36c7f846c91f1bccaa8190eac74c41ff9aabf333`
  (`feat(frontend): frosted-glass UI refinement (BigBasket theme retained)`,
  13 files) and
  `6e678fda18cefe88482dd9345afc10be5ecdcc16`
  (`feat(deploy): GitHub Pages workflow, deploy-configurable API base URL`,
  13 files). Push: `3585de7..6e678fd main -> main`, exit 0. No `.env`,
  secrets, `node_modules`, or `dist` staged (gitignore verified).
- **Pages workflow run:** `48574148616` — **success** (build 22s + deploy
  9s), auto-triggered by the push (path filter matched `frontend/**` +
  `pages.yml`). URL:
  <https://github.com/Mester2023/grocery-ai-app-opencode-2026/actions/runs/48574148616>.
  Only annotation: Node 20 deprecation notice for the v4/v5 actions
  (forced onto Node 24 by GitHub; non-blocking).
- **Live verification (curl/PowerShell, 2026-12-10):**
  `GET https://mester2023.github.io/grocery-ai-app-opencode-2026/` →
  **HTTP 200** on first attempt (4715 bytes), containing
  `<base href="/grocery-ai-app-opencode-2026/">`. Assets resolve:
  `main-4HTP3LHL.js` 200 (406035 B), `styles-2U3L2VUF.css` 200,
  `404.html` 200, `.nojekyll` 200, `favicon.ico` 200. Live `styles.css`
  contains `blur(24px) saturate(1.8)` (frosted-glass token served).
  Deep link `/checkout` returns HTTP 404 *with the SPA `index.html` body*
  (correct `<base href>` + `<app-root>`) — standard GitHub Pages custom-404
  behaviour; the Angular router boots from it.
- **Independent CI/CD note:** the same push triggered `cicd.yml` run
  `48574148825`, which **failed as pre-existing/designed**: the strict
  production verify FAILs with "no Turso URL configured" because repo
  secrets `TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN` are not set in GitHub
  (documented since M4 issue #1). The Pages workflow needed no secrets and
  succeeded regardless — the independence this go-live required. `cicd.yml`
  itself was not modified.
- **Remaining manual step for live data (not done here):** host `backend/`
  separately (Render/Railway/Fly/VM), set repo variable
  `API_BASE_URL=https://<hosted-backend>/api`, re-run the Pages workflow.
  Until then the Pages build ships the localhost API placeholder.
