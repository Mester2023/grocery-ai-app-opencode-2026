# BigBasket-Style AI Storefront — Frontend (Milestone 3)

Angular 22 (standalone components, “18+” per plan) + Signals storefront for the
TypeScript/Express/Turso backend. All backend calls use `API_BASE_URL`
(`src/app/core/api.config.ts`), resolved from
`src/environments/environment.ts` (dev) / `environment.prod.ts` (production,
via `fileReplacements` in `angular.json`). Default is
`http://localhost:8000/api`; on GitHub Pages the prod file is rewritten in CI
from the `API_BASE_URL` repository variable when set (see `deploy/README.md`
— Pages is static-only and cannot run the backend).

## Run / build

```powershell
cd frontend
npm.cmd install   # first time only (npm.cmd avoids the PowerShell npm.ps1 policy block)
npm.cmd run build # production build → dist/grocery-ai-app
npm.cmd start     # dev server (ng serve), then open http://localhost:4200
npm.cmd test      # unit tests (Vitest via @angular/build:unit-test)
```

The backend must be listening on port **8000** (`GET /api/products` etc.).
> Note: as of Milestone 2, `backend/src/app.ts` exports the Express app but
> never calls `listen()` — see `_MILESTONE3_RESULT.md` for the flag/workaround.

## What’s inside

| Area | Where |
|---|---|
| Signal cart store (localStorage, stock caps, coupon state) | `src/app/store/cart.store.ts` |
| Header: search + category chips + cart/AI buttons | `src/app/components/header/` |
| Shop page: filters (organic / in-stock), debounced reload on filter signals | `src/app/pages/shop/` |
| Product cards: pack-size `<select>`, % OFF badge, MRP strike, veg/organic/stock tags, ADD ⇄ stepper, OOS → substitutes | `src/app/components/product-card/` |
| Slide-over cart drawer: ₹1,499 delivery progress bar, coupon apply, bill | `src/app/components/cart-drawer/` |
| AI Recipe modal (`POST /api/ai/recipe-to-cart`) | `src/app/components/ai-recipe-modal/` |
| AI substitutes modal (`POST /api/ai/substitutes`) | `src/app/components/substitutes-modal/` |
| Checkout: reactive form, delivery-slot radios, live totals, `POST /api/orders` | `src/app/pages/checkout/` |
| Order tracker: `GET /api/orders/:orderNumber`, status timeline, receipt | `src/app/pages/order-tracker/` |
| API client (all endpoints, error mapping) | `src/app/services/api.service.ts` |
| Backend-mirroring types | `src/app/models/catalog.model.ts` |

Routes: `/` shop · `/checkout` · `/track` and `/track/:orderNumber`.

## Delivery-fee rule used by this UI (important)

The plan prose says “₹499 free delivery / ₹30 fee”, but the **verified
backend** (`backend/src/services/pricing.service.ts`, Milestones 1–2, 33/33
tests) implements:

- **₹10 delivery when `(subtotal − discount) ≥ ₹1,499`**
- **₹130 delivery otherwise**

This UI mirrors the backend exactly (₹1,499 progress bar, ₹10 unlocked fee,
₹130 standard fee) so displayed totals match `POST /api/orders`. Centralised
in `src/app/core/api.config.ts` — change there if the backend rule ever flips.
