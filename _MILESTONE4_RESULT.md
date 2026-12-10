# _MILESTONE4_RESULT

## Scope of this follow-up

Make hosting the backend a one-click / few-minutes action for the user and
prepare the `API_BASE_URL` handoff. No backend URL was fabricated and
`API_BASE_URL` was **not** set to any placeholder/fake value.

Re-checked the environment: no Render/Railway/Fly/Vercel/Netlify CLI is
installed or authenticated (`render`, `railway`, `flyctl`, `vercel`,
`netlify` all absent), `gh variable list` and `gh secret list` are empty,
and no hosting tokens are available. There is therefore no authenticated
deploy path in this environment that could create the service — account
creation / GitHub OAuth must be done by the user. Everything else is done.

## Files changed (this follow-up)

- `render.yaml` (new, repo root) — Render Blueprint, single web service
  `grocery-ai-app-backend` for `backend/`:
  - `runtime: node`, `plan: free`, `region: singapore` (all valid per the
    current Render Blueprint spec, https://render.com/docs/blueprint-spec;
    `region` defaults to `oregon` if omitted, `singapore` chosen for
    latency to India users)
  - `rootDir: backend`
  - `buildCommand: npm ci --include=dev` — installs devDependencies too,
    because `npm start` = `tsx src/server.ts` and `tsx` is a devDependency;
    `npm ci` uses `backend/package-lock.json` deterministically
  - `startCommand: npm start`
  - `healthCheckPath: /health`
  - Env vars: `NODE_ENV=production`; `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`,
    `LLM_API_KEY` all `sync: false` (prompted in the Render Dashboard at
    Blueprint creation; no secret values in the file). `PORT` is
    intentionally **not** set — Render injects it and
    `backend/src/server.ts` listens on `process.env.PORT ?? 8000`.
- `deploy/README.md` — new section "Host the backend (get your
  `API_BASE_URL`) — Render Blueprint" with the deep link, secret-entry
  warnings (values from local root `.env`, paste only into the Render
  Dashboard, never into chat/commit), the health sanity check, and the
  GitHub variable + Pages re-run steps.
- `README.md` — Live-site section now points at the `render.yaml`
  one-click flow.
- `_MILESTONE4_RESULT.md` — this file.

Pre-existing Milestone 4 artifacts were already in place and untouched:
`deploy/scripts/migrate-turso.mjs`, `deploy/scripts/verify.mjs`,
`deploy/scripts/deploy.mjs`, `.github/workflows/cicd.yml`,
`.github/workflows/pages.yml` (Pages reads `vars.API_BASE_URL` at build
time — already implemented and verified previously).

## Validation

- `render.yaml` parses as valid YAML (checked with `npx js-yaml`) and
  matches the current Render Blueprint schema fields (`runtime`, `plan`,
  `region`, `rootDir`, `buildCommand`, `startCommand`, `healthCheckPath`,
  `envVars` with `sync: false`).
- Blueprint deep link format verified against Render's published guidance:
  `https://dashboard.render.com/blueprint/new?repo=<repo-url>`.
- Backend typecheck: PASS (`cd backend && npm run typecheck`, clean).
- Backend tests: PASS (`npm test` — 5 files, 33 tests passed).
- Local smoke test of the exact Render start command:
  `PORT=18000 npm start` in `backend/` →
  `GET /health` → `{"status":"ok"}`;
  `GET /api/products` → HTTP 200 (11,266 bytes, real Turso-backed catalog).
  The server was then stopped (tree-kill) and port 18000 verified to have
  no listener. No servers left running.
- `node deploy/scripts/verify.mjs --dry-run` → **PASS**
  (M1 4/4, M2 5/5, M3 3/3, M4 7/7; includes backend typecheck + tests,
  Angular production build, server smoke test, read-only Turso counts:
  categories=6 products=25 variants=47 coupons=[BBFIRST100, FRESH15]).

## User checklist (hand this to the user verbatim)

1. Open <https://dashboard.render.com/blueprint/new?repo=https://github.com/Mester2023/grocery-ai-app-opencode-2026>
   (sign in / connect GitHub if prompted).
2. Enter the prompted values — paste them **only into the Render
   Dashboard**, never into chat and never into a commit:
   - `TURSO_DATABASE_URL` — from the local root `.env`
   - `TURSO_AUTH_TOKEN` — from the local root `.env`
   - `LLM_API_KEY` — optional (leave empty for the offline AI fallback)
3. Click **Apply** and wait for the deploy to go live (free plan:
   first request after idle may take ~a minute to wake).
4. Copy the service URL from the Render dashboard. Expected pattern:
   `https://grocery-ai-app-backend.onrender.com` (if that name is taken,
   Render shows a suffixed variant — always copy the real URL).
   Check `<service URL>/health` returns `{"status":"ok"}`.
5. Send the lead the service URL (the URL itself is not a secret).

## Lead commands once the user returns a URL

```bash
# <url> = https://<service>.onrender.com  (append /api for the frontend)
gh variable set API_BASE_URL --body <url>/api
gh workflow run pages.yml
```

Then verify the live bundle: reload
<https://mester2023.github.io/grocery-ai-app-opencode-2026/>, confirm
product/AI/order calls hit the hosted backend (network tab: requests to
`<url>/api/...`), and/or fetch the deployed JS bundle and grep for the
`<url>/api` string. Expected `API_BASE_URL` value pattern:
`https://grocery-ai-app-backend.onrender.com/api`.

## Commit / push

Only `render.yaml`, `README.md`, `deploy/README.md`, and this result file
were committed and pushed to `origin main`. The pre-existing unrelated
modification to `.docs/_PLAN.md` was left unstaged, and `.env` was never
committed. Pushing may trigger `cicd.yml`, which needs Turso secrets that
are not set in GitHub (pre-existing, expected failure); `pages.yml` is
path-filtered to `frontend/**` and correctly does not trigger on these
backend/docs-only changes.

## Status

- Backend hosted: **NO** (awaiting user's one-click Render apply — no
  authenticated hosting path exists in this environment).
- `API_BASE_URL` GitHub variable: **NOT set** (deliberately — no real
  backend URL exists yet; a fake/placeholder value would break the live
  frontend worse than the current localhost fallback).
- Everything needed for the user to host in a few minutes: **DONE**
  (`render.yaml` + docs + verified start command).
