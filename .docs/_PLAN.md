# 4-Milestone Multi-Agent Plan — BigBasket Groceries AI App

**Orchestrator:** `lead` (Primary Agent)  
**Sub-Agents:** `@db-agent` (M1) -> `@backend-agent` (M2) -> `@ui-agent` (M3) -> `@cicd-agent` (M4)

---

## Milestone 1: Database Layer (`@db-agent`)
- [x] Initialize `backend/package.json` with TypeScript, `drizzle-orm`, `@libsql/client`, `drizzle-kit`, `dotenv`, `zod`, `express`, `cors`, `vitest`, `supertest`.
- [x] Create `backend/src/db/schema.ts` & `backend/src/db/index.ts` (`categories`, `products`, `productVariants`, `coupons`, `orders`, `orderItems`) reading `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` from root `.env` (falling back to `file:./test.db` when `NODE_ENV=test`).
- [x] Push Drizzle schema to Turso and run idempotent `backend/src/db/seed.ts` (6 categories, 25 Indian products, 45+ pack variants, 3 out-of-stock SKUs, coupons `BBFIRST100` & `FRESH15`).

## Milestone 2: Backend API & AI Layer (`@backend-agent`)
- [x] Implement `GET /api/products`, `POST /api/coupons/validate`, `POST /api/orders` (atomic `db.transaction()` + ₹499 free-delivery rule), and `GET /api/orders/:orderNumber`.
- [x] Implement `POST /api/ai/recipe-to-cart` and `POST /api/ai/substitutes` with structured JSON output + offline fallback when `LLM_API_KEY` is unset.
- [x] Write and pass Vitest + Supertest integration tests (`npm test` in `backend/`).

## Milestone 3: Angular UI Layer (`@ui-agent`)
- [x] Scaffold Angular 18+ standalone app in `frontend/` (`apiBaseUrl: 'http://localhost:8000/api'`).
- [x] Build Signal-based `CartStore`, Category/Search header, Product Cards with pack-size `<select>` & `% OFF` badges, Slide-over Cart Drawer with ₹499 free-delivery bar, AI Recipe Modal, AI Out-of-Stock Substitutes, Checkout with delivery slots, and Order Tracker.
- [x] Verify production build passes (`npm run build` in `frontend/`).
- [x] Refine UI with frosted-glass effect (`backdrop-filter` on header, hero/filter bar, product cards, cart drawer, AI modals, checkout/tracker, footer) while retaining BigBasket green/white/yellow theme, with `@supports`/`prefers-reduced-transparency` fallbacks. Strengthened (24px blur/1.8 saturate + saturated backdrop) so blur is visible; app relaunched fresh on :4200/:8000.

## Milestone 4: Node.js Deploy Engine & CI/CD Layer (`@cicd-agent`)
- [x] Create `deploy/package.json` and ESM scripts: `deploy/scripts/migrate-turso.mjs`, `deploy/scripts/verify.mjs` (`--dry-run`), and `deploy/scripts/deploy.mjs`.
- [x] Create `.github/workflows/cicd.yml` running `verify.mjs --dry-run` on PRs and `deploy.mjs --env=production` on push to `main`.
- [x] Run `node deploy/scripts/verify.mjs --dry-run` end-to-end to confirm all 4 milestones pass.
- [x] Deploy frontend to GitHub Pages (`.github/workflows/pages.yml`, base-href subpath + SPA 404 fallback, deploy-configurable `API_BASE_URL` repo variable) — live at https://mester2023.github.io/grocery-ai-app-opencode-2026/; backend hosted on Render (https://grocery-ai-app-backend.onrender.com, `render.yaml` Blueprint) and `API_BASE_URL` repo variable set to `https://grocery-ai-app-backend.onrender.com/api` with Pages redeployed/verified calling it.