# Project Rules & OpenCode Guardrails — BigBasket Edition

## 1. Unified TypeScript Tech Stack & Layer Boundaries
- **Database (Turso — libSQL / SQLite):**
  - Read `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` from root `.env`.
  - Use **Drizzle ORM** (`drizzle-orm/libsql` + `@libsql/client`) and `drizzle-kit` migrations inside `backend/drizzle/`.
  - For unit/integration tests (`vitest`), automatically use a local SQLite database (`file:./test.db`) when `NODE_ENV=test`.
  - Store all INR amounts (`mrpInr`, `sellingPriceInr`, `subtotalInr`, `discountInr`, `deliveryFeeInr`, `totalInr`) consistently as integer paise or rounded `real` with 2-decimal precision—never allow unrounded floating-point drift.
  - All inventory checks and stock deductions must operate at the **`productVariants` (`variantId`)** level inside an atomic Drizzle transaction (`db.transaction(...)`).

- **Backend (`backend/` — Node.js 20+ + TypeScript + Express):**
  - Enforce strict 3-layer architecture:
    1. `backend/src/routes/` (Express routers + Zod request/response validation)
    2. `backend/src/services/` (Pricing/coupon engine, ₹499 free-delivery rule, atomic checkout, AI Recipe-to-Cart, and AI Out-of-Stock Substitutes)
    3. `backend/src/db/` (Drizzle schema, Turso client, and queries)
  - Never write raw SQL or Drizzle queries inside `routes/` handlers.
  - Business logic invariants to enforce on the server (never trust client totals):
    - Delivery fee is `₹0` when `(subtotalInr - discountInr) >= 499`, else `₹30`.
    - Coupons (`BBFIRST100`, `FRESH15`, etc.) must be re-validated server-side during `POST /api/orders`.
    - Generate human-readable unique order numbers (`BB-YYYY-XXXX`).

- **Frontend (`frontend/` — Angular 18+ & TypeScript):**
  - Use standalone components, Angular Signals (`CartStore`) for reactive variant-level cart state, and strict TypeScript (`"strict": true`).
  - Cart items must be keyed by `variantId` (so `1 kg` and `5 kg` packs of the same product coexist cleanly as separate cart lines).
  - Communicate exclusively with the TypeScript backend (`http://localhost:8000/api/...`).

- **Deploy Engine (`deploy/` — Node.js ESM `.mjs`):**
  - Place migration, verification, and release scripts inside `deploy/scripts/` (`migrate-turso.mjs`, `verify.mjs`, `deploy.mjs`) using `@libsql/client` and `execa` with non-zero exit codes on failure.

## 2. OpenCode Execution & Git Rules
- **Spec-Driven First:** Always read `AGENTS.md`, `docs/SPEC.md`, and `docs/PLAN.md` before writing code.
- **Plan Before Building:** Always outline exact file changes in **Plan mode (`Tab`)** first and wait for user approval before switching to **Build mode**.
- **One Milestone at a Time:** Complete strictly ONE milestone from `docs/PLAN.md` per session, run `vitest` and `ng build` checks, and mark completed checkboxes `[x]` in `docs/PLAN.md`.
- **Git Branch Safety:** NEVER commit or push directly to `main`. Always work on a feature branch (`feat/milestone-<number>-<name>`).
- **Secrets Protection:** Never hardcode Turso tokens or LLM keys; always load from `.env`.