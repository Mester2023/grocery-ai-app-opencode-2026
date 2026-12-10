# Milestone 4 — Deploy engine

Node.js (ESM) pipeline for the BigBasket-style grocery AI app. No build step of
its own: it orchestrates the backend (`backend/`), the Angular frontend
(`frontend/`), and Turso.

## Commands

| Command | What it does |
|---|---|
| `node deploy/scripts/verify.mjs --dry-run` | End-to-end gate for all 4 milestones. Runs backend `tsc --noEmit`, Vitest suite, Angular production build, a real server smoke test (`/health` on an ephemeral port against the test DB), and **read-only** Turso row counts. `--dry-run` = no Turso writes, no deployment. Without `--dry-run`, missing Turso credentials FAIL instead of SKIP. |
| `node deploy/scripts/migrate-turso.mjs [--env=production] [--seed\|--reseed] [--dry-run]` | Applies `backend/drizzle/*.sql` to Turso idempotently (`IF NOT EXISTS`), then seeds the catalog **only if empty**. `--reseed` forces the backend seed, which deletes existing orders first. `--dry-run` prints the plan + read-only counts. |
| `node deploy/scripts/deploy.mjs --env=production [--dry-run] [--skip-verify] [--skip-migrate]` | Production pipeline: full `verify.mjs` → `migrate-turso.mjs` → assert frontend artifact → print release summary. `--dry-run` prints the plan only (used by `verify.mjs` itself; it never recurses). |

`deploy/package.json` exposes the same as npm scripts (`npm run verify:dry`,
`npm run deploy:production`, …) after `npm ci` in `deploy/`.

## Environment variables

Read from the process environment first, otherwise the repo-root `.env`
(same convention as the backend):

- `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` — Turso/libSQL target (required for
  migrate/deploy; read-only checks in verify).
- `LLM_API_KEY` (+ optional `LLM_BASE_URL`, `LLM_MODEL`) — forwarded to the
  backend; empty means the offline AI fallback stays active.
- `PORT` — backend listen port (`backend/src/server.ts`, default `8000`).

In GitHub Actions, set `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, and
(optionally) `LLM_API_KEY` as repository secrets.

## Prerequisites

Install dependencies once per machine/CI job: `npm ci` in `backend/`,
`frontend/`, and `deploy/`. The scripts invoke local binaries via
`node <bin>` directly, so they behave identically on Windows
(`npm.ps1` policy) and Linux runners. `@libsql/client` resolves from
`deploy/node_modules`, falling back to `backend/node_modules`.

## Running the release

There is no PaaS target configured in this repo. A production deploy
verifies, migrates Turso, builds `frontend/dist/grocery-ai-app`, and (in CI)
uploads it as an artifact. To serve:

```bash
cd backend && npm start          # tsx src/server.ts → http://localhost:8000
# serve frontend/dist/grocery-ai-app/browser with any static file server;
# the UI calls http://localhost:8000/api (frontend/src/app/core/api.config.ts)
```

## Host the backend (get your `API_BASE_URL`) — Render Blueprint

No backend is hosted yet, and GitHub Pages cannot run one. The repo-root
`render.yaml` is a one-click [Render Blueprint](https://render.com/docs/infrastructure-as-code)
for the `backend/` service only (Node runtime, free plan, region
`singapore`, health check `/health`). It installs with
`npm ci --include=dev` because `npm start` runs `tsx` (a devDependency),
starts with `npm start`, and leaves `PORT` unset so Render's injected
`PORT` is used (`backend/src/server.ts` listens on `PORT ?? 8000`).

1. Open the Blueprint deep link (or use Dashboard → **New → Blueprint**
   and connect this repo):
   <https://dashboard.render.com/blueprint/new?repo=https://github.com/Mester2023/grocery-ai-app-opencode-2026>
   Sign in / complete GitHub OAuth if prompted.
2. When prompted for the `sync: false` variables, paste values **in the
   Render Dashboard only** — never commit them or paste them into chat:
   `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` from the repo-root `.env`;
   `LLM_API_KEY` is optional (empty = offline AI fallback).
3. Click **Apply** and wait for the deploy to go live. Copy the service
   URL from the dashboard, e.g.
   `https://grocery-ai-app-backend.onrender.com` (if that name was taken,
   Render shows a suffixed variant — always copy the real URL).
   Sanity-check it: `<service URL>/health` → `{"status":"ok"}`.
4. Point the live frontend at it: set the GitHub repository variable
   `API_BASE_URL=<service URL>/api` (Settings → Secrets and variables →
   Actions → Variables), then re-run the **Deploy GitHub Pages**
   workflow (Actions → Deploy GitHub Pages → Run workflow); the next
   Pages build rewrites `environment.prod.ts` from that variable.

Free-plan note: Render free web services spin down when idle and take
~a minute to wake on the first request after idle — expected, not an error.

## GitHub Pages (static frontend only)

`.github/workflows/pages.yml` deploys the Angular frontend to
<https://mester2023.github.io/grocery-ai-app-opencode-2026/> on pushes to
`main` that touch `frontend/**` (or manually via `workflow_dispatch`). It is
independent of `cicd.yml` and needs **no Turso/LLM secrets**. The build uses
`--base-href /grocery-ai-app-opencode-2026/` and copies `index.html` to
`404.html` for SPA routing.

**Limitation:** GitHub Pages is static-only — it cannot run the
Node/Express backend (`backend/`, :8000) or Turso. The live UI will render,
but product/AI/order calls need a separately hosted backend
(Render/Railway/Fly/VM). Host it, then set the repository variable
(Settings → Secrets and variables → Actions → Variables):

```
API_BASE_URL=https://<your-hosted-backend>/api
```

The Pages workflow rewrites `frontend/src/environments/environment.prod.ts`
in CI from `${{ vars.API_BASE_URL }}` when set (unset → localhost
placeholder) and the next Pages run ships that API origin. Local dev is
unchanged: `environment.ts` / the prod fallback both default to
`http://localhost:8000/api` (`src/app/core/api.config.ts`).

## Pricing rule (do not change here)

Free delivery is **₹10 fee when `(subtotal − discount) ≥ ₹1,499`, else ₹130**
(`backend/src/services/pricing.service.ts`). `verify.mjs` asserts these
constants so a deploy can never silently ship different pricing.
