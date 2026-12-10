# Milestone 1 Result — Turso Variant Schema, Coupons & TypeScript Backend Core

**Goal:** Set up Turso database with multi-pack product variants, promo codes, seeded Indian supermarket inventory, and transactional APIs.

**Status:** Completed.

## What was built

### Backend scaffold (`backend/`)
- `package.json` (deps: `@libsql/client`, `cors`, `dotenv`, `drizzle-orm`, `express`, `zod`; dev: `@types/express`, `@types/cors`, `@types/node`, `drizzle-kit`, `supertest`, `tsx`, `typescript`, `vitest`)
- `tsconfig.json` (module ESNext / moduleResolution bundler), `vitest.config.ts` (node env, `fileParallelism: false`), `drizzle.config.ts`, `.gitignore`
- `src/config/env.ts` — loads `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` from root `.env`; falls back to `file:./test.db` when `NODE_ENV=test`
- `src/db/client.ts`, `src/db/index.ts` (Drizzle instance over the libSQL client)
- `src/db/schema.ts` — Drizzle schema for `categories`, `products`, `productVariants`, `coupons`, `orders`, `orderItems`, plus exported TypeScript types (see "Created tables & exported types" below)
- `src/db/seed.ts` — idempotent seed (also runnable via `npm run seed`)

## Created tables & exported types

Tables (defined in `backend/src/db/schema.ts`, DDL in `backend/drizzle/0000_perfect_radioactive_man.sql`):
- `categories` — `id` (PK, autoincrement), `name`, `slug` (unique), `icon`
- `products` — `id`, `categoryId` (FK → `categories.id`), `name`, `brand`, `description?` (nullable), `dietaryType`, `isOrganic` (default 0), `imageUrl?` (nullable), `isActive` (default 1)
- `productVariants` — `id`, `productId` (FK → `products.id`), `packSize`, `sku` (unique), `mrpInr`, `sellingPriceInr`, `stockQuantity` (default 0)
- `coupons` — `id`, `code` (unique), `discountType`, `discountValue`, `minOrderInr`, `maxDiscountInr`, `isActive` (default 1)
- `orders` — `id`, `orderNumber` (unique), `customerName`, `customerPhone`, `customerEmail`, `addressLine`, `locality`, `pincode`, `deliverySlot`, `subtotalInr`, `discountInr` (default 0), `deliveryFeeInr` (default 0), `totalInr`, `couponCode?` (nullable), `status`, `createdAt`
- `orderItems` — `id`, `orderId` (FK → `orders.id`), `variantId` (FK → `productVariants.id`), `productNameSnapshot`, `packSizeSnapshot`, `quantity`, `unitPriceInr`

Exported types from `backend/src/db/schema.ts` (Drizzle `$inferSelect` / `$inferInsert`):
`Category`, `NewCategory`, `Product`, `NewProduct`, `ProductVariant`, `NewProductVariant`, `Coupon`, `NewCoupon`, `Order`, `NewOrder`, `OrderItem`, `NewOrderItem`

Domain union types: `DietaryType` = `'VEG' | 'NON_VEG'`; `DiscountType` = `'FLAT' | 'PERCENT'`; `OrderStatus` = `'Confirmed' | 'Packed' | 'Out for Delivery' | 'Delivered'`

### Migration & database
- Migration generated: `backend/drizzle/0000_perfect_radioactive_man.sql` (+ `meta/`)
- Schema pushed to Turso via `npm run db:push`; seed applied via `npm run seed`

### Seed data (verified in Turso)
- 6 categories, 25 products, 47 variants (45+ SKUs), 3 out-of-stock variants, 2 active coupons (`BBFIRST100`, `FRESH15`)

### REST API (Express, Zod validation, 3-layer rule: routes → services → db)
- `GET /health` — verifies DB connectivity
- `GET /api/products` — nested variants; filters: `category`, `search`, `organicOnly`, `inStockOnly`
- `POST /api/coupons/validate` — validates code against subtotal; returns computed discount
- `POST /api/orders` — atomic `db.transaction()`; per-`variantId` stock check (409 Conflict on shortage), stock decrement, coupon re-validation, free-delivery rule (fee ₹10 when `(subtotalInr - discountInr) >= 1499`, else ₹130), returns `201` with `orderNumber` (e.g., `BB-2026-1042`)
- `GET /api/orders/:orderNumber` — order status + itemized receipt

### Tests (Vitest + Supertest) — 18/18 passing
- products: nested variants, category filter, search, organicOnly, inStockOnly
- coupons: BBFIRST100 (valid/invalid), FRESH15 (15% capped at 1150), unknown code, missing fields
- orders: creation without coupon, coupon application + totals, free-delivery threshold (fee 10 vs 130), invalid coupon → 400, stock shortage → 409, order retrieval with items, 404 for unknown order, health endpoint

## Verification results
- `tsc --noEmit` (backend): clean (also after adding exported TypeScript types to `backend/src/db/schema.ts`)
- `vitest run` (backend): 4 files, 18 tests, all passing
- `ng build` (root Angular project): passes
- `drizzle-kit push` (backend): "No changes detected" (Turso schema in sync with `backend/src/db/schema.ts`)
- `drizzle-kit generate` (backend): "No schema changes, nothing to migrate"
- Seed idempotency: re-ran the seed; counts stable (6 categories, 25 products, 47 variants, 2 coupons, 0 orders, 0 orderItems); 3 out-of-stock SKUs (Banana 5 kg, Potato 5 kg, Cashews 500 g)

## Issues found & fixed during implementation
- tsconfig switched to `module: ESNext` / `moduleResolution: bundler` (NodeNext required `.js` extensions on relative imports)
- `search` filter needed OR semantics (name OR brand match) — restored via `or(...)`
- SQLite `SQLITE_BUSY` when test files ran in parallel → set `fileParallelism: false` in vitest config
- Invalid coupon on `POST /api/orders` now returns 400 (new `InvalidCouponError`)
- Test data reference typo (Butter product name/pack) corrected

## Notes
- Git repo initialized on branch `feat/milestone-1-backend-core`; nothing committed.
- Plan files (`.docs/_PLAN.md`, `.docs/_MILESTONE1.md`) were left unmodified (task constraint limited edits to `backend/src/db/` and `backend/drizzle/`, plus this result file).
- The BigBasket UI was **not** built (out of scope for Milestone 1; the UI is Milestone 3 in the plan).
- `backend/test.db` (local test database) is gitignored via `backend/.gitignore`.
