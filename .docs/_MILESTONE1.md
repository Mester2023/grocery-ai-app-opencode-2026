# Milestone 1: Turso Variant Schema, Coupons & TypeScript Backend Core

**Goal:** Set up Turso database with multi-pack product variants, promo codes, seeded Indian supermarket inventory, and transactional APIs.

## Planned files

- `backend/package.json`
- `backend/tsconfig.json`
- `backend/src/app.ts` — Express app wiring (`GET /health`, mounts `/api` routes)
- `backend/src/config/env.ts` — loads `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` from root `.env`; falls back to `file:./test.db` when `NODE_ENV=test`
- `backend/src/db/client.ts` — Turso (libSQL) client
- `backend/src/db/schema.ts` — Drizzle schema
- `backend/drizzle/` — Drizzle migrations (pushed to Turso via `drizzle-kit`)
- `backend/src/db/seed.ts` — idempotent BigBasket seed
- `backend/src/routes/` — `productsRoutes.ts`, `couponsRoutes.ts`, `ordersRoutes.ts` (Express routers + Zod validation only)
- `backend/src/services/` — `couponService.ts`, `pricingService.ts` (coupon math + free-delivery rule), `checkoutService.ts` (atomic order checkout)
- `backend/tests/` — Vitest + Supertest tests

## 1.1 Backend Setup (`backend/`)

- [x] Initialize `backend/package.json` with TypeScript (`tsx`, `typescript`), `express`, `cors`, `dotenv`, `zod`, `drizzle-orm`, `@libsql/client`, `drizzle-kit`, and `vitest` + `supertest`.
- [x] Configure `backend/src/config/env.ts` loading `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` from root `.env` (falling back to `file:./test.db` when `NODE_ENV=test`).
- [x] Expose `GET /health` verifying Turso connectivity.

## 1.2 Drizzle Schema & Migrations (`backend/src/db/schema.ts`)

- [x] `categories`: `id`, `name`, `slug`, `icon`
- [x] `products`: `id`, `categoryId`, `name`, `brand` (e.g., *Fresho*, *Aashirvaad*, *Nandini*, *Tata Sampann*), `description`, `dietaryType` (`"VEG"` | `"NON_VEG"`), `isOrganic`, `imageUrl`, `isActive`
- [x] `productVariants`: `id`, `productId`, `packSize` (e.g., `"500 g"`, `"1 kg"`, `"5 kg"`), `sku` (unique), `mrpInr`, `sellingPriceInr`, `stockQuantity`
- [x] `coupons`: `id`, `code` (unique), `discountType` (`"FLAT"` | `"PERCENT"`), `discountValue`, `minOrderInr`, `maxDiscountInr`, `isActive`
- [x] `orders`: `id`, `orderNumber` (unique), `customerName`, `customerPhone`, `customerEmail`, `addressLine`, `locality`, `pincode`, `deliverySlot`, `subtotalInr`, `discountInr`, `deliveryFeeInr`, `totalInr`, `couponCode`, `status`, `createdAt`
- [x] `orderItems`: `id`, `orderId`, `variantId`, `productNameSnapshot`, `packSizeSnapshot`, `quantity`, `unitPriceInr`
- [x] Generate and push schema to Turso via `drizzle-kit` (migrations under `backend/drizzle/`).

## 1.3 Idempotent BigBasket Seed Script (`backend/src/db/seed.ts`)

- [x] Upsert 6 categories, 25 Indian grocery products with multiple pack variants (45+ total SKUs across brands like *Fresho*, *Nandini*, *Aashirvaad*, *MTR*, *Tata*), 3 out-of-stock variants for substitution testing, and 2 active promo codes (`BBFIRST100`, `FRESH15`).

## 1.4 REST APIs & Vitest Suite (`backend/src/routes/` & `backend/tests/`)

- [x] `GET /api/products`: Return products with nested `variants`, supporting `category`, `search`, `organicOnly`, and `inStockOnly` filters.
- [x] `POST /api/coupons/validate`: Validate coupon code against cart subtotal and return computed discount.
- [x] `POST /api/orders`: Atomic `db.transaction()` validating stock per `variantId`, applying coupon + free-delivery rule (delivery fee `₹10` when `(subtotalInr - discountInr) >= 1499`, else `₹130`), decrementing stock, and returning `201 Created` with `orderNumber` (or `409 Conflict` on stock shortage).
- [x] `GET /api/orders/:orderNumber`: Fetch order status and itemized receipt.
- [x] Write Vitest + Supertest tests covering variant filtering, coupon math, free-delivery threshold, and stock rollback.

## Architecture rules (from `.docs/_AGENT.md`)

- Backend follows a strict 3-layer architecture: `backend/src/routes/` (Express routers + Zod request/response validation), `backend/src/services/` (pricing/coupon engine, free-delivery rule, atomic checkout), `backend/src/db/` (Drizzle schema, Turso client, queries).
- Never write raw SQL or Drizzle queries inside `routes/` handlers.
- All inventory checks and stock deductions must operate at the `productVariants` (`variantId`) level inside an atomic Drizzle transaction.
- All INR amounts are stored consistently as integer paise or rounded `real` with 2-decimal precision.
